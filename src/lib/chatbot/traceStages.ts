// Giai đoạn xử lý của một lượt chat, dựng từ sự kiện `stage` của chatbot (docs/api.md): model, grade, critique,
// regenerate, guard_rewrite; mỗi giai đoạn có start rồi end (kèm ms). Giai đoạn lồng nhau được (viết lại chứa một lượt model).

export interface ChatStage {
    name: string;
    status: "running" | "done";
    ms?: number;
}

export interface StageEvent {
    name?: string;
    status?: string;
    ms?: number;
}

/** Áp một sự kiện stage: start thêm giai đoạn đang chạy; end đóng giai đoạn cùng tên mở gần nhất. */
export function applyStage(stages: ChatStage[], event: StageEvent): ChatStage[] {
    const name = event.name || "";
    if (!name) return stages;
    if (event.status === "start") return [...stages, { name, status: "running" }];
    const ms = typeof event.ms === "number" ? event.ms : undefined;
    for (let i = stages.length - 1; i >= 0; i--) {
        if (stages[i].name === name && stages[i].status === "running") {
            return stages.map((stage, index) => (index === i ? { name, status: "done", ms } : stage));
        }
    }
    return [...stages, { name, status: "done", ms }];
}

export const isRunning = (stages: ChatStage[], name: string) =>
    stages.some((stage) => stage.name === name && stage.status === "running");

/** Tổng thời gian các lượt gọi mô hình đã xong, mili giây; chưa có lượt nào xong thì undefined. */
export function modelMs(stages: ChatStage[]): number | undefined {
    const done = stages.filter((stage) => stage.name === "model" && stage.ms !== undefined);
    return done.length ? done.reduce((sum, stage) => sum + (stage.ms ?? 0), 0) : undefined;
}

export type CheckKind = "grade" | "critique" | "regenerate" | "guard_rewrite";

export interface CheckStep {
    key: string;
    kind: CheckKind;
    running: boolean;
    ms?: number;
    /** Phán quyết của bước chấm (sự kiện `evaluator` cùng loại, theo thứ tự). */
    verdict?: string;
}

const CHECKS = new Set<string>(["grade", "critique", "regenerate", "guard_rewrite"]);

/** Các bước kiểm tra / viết lại theo đúng thứ tự đã chạy, ghép phán quyết của Evaluator vào bước chấm tương ứng. */
export function checkSteps(
    stages: ChatStage[],
    evaluators: { kind: string; verdict: string }[],
): CheckStep[] {
    const seen: Record<string, number> = {};
    return stages
        .filter((stage) => CHECKS.has(stage.name))
        .map((stage, index) => {
            const kind = stage.name as CheckKind;
            const nth = seen[kind] ?? 0;
            seen[kind] = nth + 1;
            const verdict =
                kind === "grade" || kind === "critique"
                    ? evaluators.filter((item) => item.kind === kind)[nth]?.verdict
                    : undefined;
            return { key: `${kind}-${index}`, kind, running: stage.status === "running", ms: stage.ms, verdict };
        });
}
