"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
    Bot,
    Check,
    ChevronDown,
    Copy,
    Hand,
    MessageSquareText,
    PenLine,
    Scale,
    Send,
    ShieldCheck,
    TriangleAlert,
    UserRound,
    Wrench,
    type LucideIcon,
} from "lucide-react";
import type { ChatTurn } from "../../hooks/useChatbot";
import {
    checkLabel,
    evaluatorLabel,
    formatMs,
    guardNote,
    toolDetail,
    toolLabel,
} from "../../lib/chatbot/traceLabels";
import { checkSteps, isRunning, modelMs } from "../../lib/chatbot/traceStages";

type NodeState = "done" | "active" | "pending" | "skipped" | "stopped" | "failed";

interface FlowNode {
    key: string;
    icon: LucideIcon;
    title: string;
    note?: string;
    figure?: string;
    state: NodeState;
    /** Lần tra cứu nằm thụt dưới bước "Trợ lý AI" đã gọi nó. */
    child?: boolean;
    /** Tên hàm và tham số, chỉ mở khi bấm (cho nhân viên đối chiếu). */
    code?: { name: string; args: Record<string, unknown> };
}

/** Đường đi của câu hỏi gần nhất qua hệ thống, chỉ dựng từ những gì luồng sự kiện đã báo. */
function buildFlow(turn: ChatTurn | null, busy: boolean): FlowNode[] {
    const idle = !turn;
    const guard = turn?.guard ?? null;
    const tools = turn?.tools ?? [];
    const done = Boolean(turn?.final) || (Boolean(turn) && !busy);
    const toolRunning = tools.some((tool) => tool.status === "running");
    const writing = Boolean(turn?.writing);
    const step = (active: boolean, finished: boolean): NodeState =>
        finished ? "done" : active ? "active" : "pending";
    // Máy chủ có gửi `stage`: sáng đúng bước đang chạy; không có thì đoán theo tool / chữ trả lời như trước.
    const stages = turn?.stages ?? [];
    const staged = stages.length > 0;
    const rewriting = isRunning(stages, "regenerate") || isRunning(stages, "guard_rewrite");
    const thinking = isRunning(stages, "model") && !rewriting;
    const checks = checkSteps(stages, turn?.evaluators ?? []);
    const checking = checks.some((check) => check.running);
    const advisorMs = modelMs(stages);

    const nodes: FlowNode[] = [
        {
            key: "ask",
            icon: UserRound,
            title: "Câu hỏi của bạn",
            state: idle ? "pending" : "done",
        },
        {
            key: "tier1",
            icon: ShieldCheck,
            title: "Kiểm tra an toàn",
            note: idle
                ? "Chặn câu hỏi về dữ liệu của người khác hoặc dữ liệu nội bộ"
                : guard?.tier === 1
                  ? guardNote(1, guard.group)
                  : "An toàn, xử lý tiếp",
            state: idle ? "pending" : guard?.tier === 1 ? "stopped" : "done",
        },
        {
            key: "tier2",
            icon: MessageSquareText,
            title: "Câu trả lời có sẵn",
            note: idle
                ? "Chào hỏi, phí giao hàng, đổi trả… trả lời ngay"
                : guard?.tier === 2
                  ? guardNote(2, guard.group)
                  : guard?.tier === 1
                    ? "Không tới bước này"
                    : "Không có sẵn, chuyển cho trợ lý AI",
            state: idle
                ? "pending"
                : guard?.tier === 1
                  ? "skipped"
                  : guard?.tier === 2
                    ? "stopped"
                    : "done",
        },
    ];

    if (guard) {
        nodes.push({
            key: "answer",
            icon: Send,
            title: "Trả lời bạn",
            note: "Không gọi AI",
            state: step(busy, done),
        });
        return nodes;
    }

    nodes.push({
        key: "advisor",
        icon: Bot,
        title: "Trợ lý tư vấn AI",
        note: idle
            ? "Đọc câu hỏi, chọn cách tra cứu, viết câu trả lời"
            : done
              ? "Đã xong"
              : toolRunning
                ? "Đang chờ kết quả tra cứu"
                : staged && !thinking
                  ? checking || rewriting
                      ? "Đã viết bản nháp, đang kiểm tra"
                      : "Đang xử lý"
                  : tools.length === 0 && !writing
                    ? "Đang đọc câu hỏi"
                    : "Đang viết câu trả lời",
        figure: advisorMs === undefined ? undefined : formatMs(advisorMs),
        state: idle
            ? "pending"
            : staged && !done
              ? thinking || toolRunning
                  ? "active"
                  : "done"
              : step(busy, done),
    });

    for (const tool of tools) {
        nodes.push({
            key: tool.id,
            icon: tool.status === "failed" ? TriangleAlert : Wrench,
            title: toolLabel(tool.name),
            note: toolDetail(tool.args) || undefined,
            figure: tool.ms === undefined ? undefined : formatMs(tool.ms),
            state:
                tool.status === "running"
                    ? "active"
                    : tool.status === "failed"
                      ? "failed"
                      : "done",
            child: true,
            code: { name: tool.name, args: tool.args },
        });
    }
    if (idle) {
        nodes.push({
            key: "tools",
            icon: Wrench,
            title: "Tra cứu",
            note: "Sản phẩm, đơn hàng, lịch hẹn, điều trợ lý nhớ về bạn",
            state: "pending",
            child: true,
        });
    }

    const evaluators = turn?.evaluators ?? [];
    if (checks.length) {
        for (const check of checks) {
            const label = checkLabel(check.kind, check.running, check.verdict);
            nodes.push({
                key: check.key,
                icon: check.kind === "regenerate" || check.kind === "guard_rewrite" ? PenLine : Scale,
                title: label.title,
                note: label.note,
                figure: check.ms === undefined ? undefined : formatMs(check.ms),
                state: check.running ? "active" : "done",
            });
        }
    } else if (evaluators.length) {
        evaluators.forEach((evaluator, index) =>
            nodes.push({
                key: `eval-${index}`,
                icon: Scale,
                title: evaluatorLabel(evaluator.kind, evaluator.verdict),
                note: "Một mô hình khác kiểm tra lại",
                state: "done",
            }),
        );
    } else {
        nodes.push({
            key: "eval",
            icon: Scale,
            title: "Kiểm tra lại câu trả lời",
            note: idle
                ? "Một mô hình khác đối chiếu với dữ liệu"
                : done
                  ? "Lượt này không cần kiểm tra thêm"
                  : "Chờ câu trả lời",
            state: idle ? "pending" : done ? "skipped" : "pending",
        });
    }

    if (turn?.interrupted) {
        nodes.push({
            key: "confirm",
            icon: Hand,
            title: "Chờ bạn xác nhận",
            note: "Chưa thay đổi gì cho tới khi bạn đồng ý",
            state: "active",
        });
        return nodes;
    }

    nodes.push({
        key: "answer",
        icon: Send,
        title: "Trả lời bạn",
        note: turn?.failed
            ? "Có lỗi, chưa trả lời xong"
            : turn?.final?.ms
              ? `Cả lượt mất ${formatMs(turn.final.ms)}`
              : writing
                ? "Đang gửi câu trả lời"
                : undefined,
        state: idle ? "pending" : turn?.failed ? "failed" : step(writing, done),
    });
    return nodes;
}

const RING: Record<NodeState, string> = {
    done: "border-[#F999B7] bg-white text-[#F999B7]",
    active: "border-[#F999B7] bg-[#F999B7] text-white",
    pending: "border-[#FFD4E1] bg-white text-[#B7A8AE]",
    skipped: "border-dashed border-[#FFD4E1] bg-transparent text-[#B7A8AE]",
    stopped: "border-[#B14063] bg-[#B14063] text-white",
    failed: "border-[#e2557f] bg-[#FFF0F5] text-[#B14063]",
};

function FlowStep({ node, last, technical }: { node: FlowNode; last: boolean; technical: boolean }) {
    const [open, setOpen] = useState(false);
    const reduceMotion = useReducedMotion();
    const Icon = node.icon;
    const faded = node.state === "pending" || node.state === "skipped";
    return (
        <motion.li
            layout={reduceMotion ? false : "position"}
            initial={reduceMotion ? false : { opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.25 }}
            className={`relative flex gap-3 pb-4 ${node.child ? "pl-6" : ""}`}>
            {!last ? (
                <span
                    aria-hidden="true"
                    className={`absolute bottom-0 top-8 w-0.5 ${
                        node.child ? "left-[2.4375rem]" : "left-[0.9375rem]"
                    } ${
                        node.state === "active"
                            ? "animate-pulse bg-[#F999B7] motion-reduce:animate-none"
                            : node.state === "done" || node.state === "stopped"
                              ? "bg-[#F999B7]/40"
                              : "bg-[#FFE5ED]"
                    }`}
                />
            ) : null}
            <span className="relative mt-0.5 grid h-8 w-8 shrink-0 place-items-center">
                {node.state === "active" ? (
                    <span
                        className="absolute inset-0 animate-ping rounded-full bg-[#F999B7]/40 motion-reduce:animate-none"
                        aria-hidden="true"
                    />
                ) : null}
                <span
                    className={`relative grid h-8 w-8 place-items-center rounded-full border-[1.5px] transition-colors duration-300 ${RING[node.state]}`}>
                    {node.state === "done" && node.child ? (
                        <Check className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
                    ) : (
                        <Icon className="h-4 w-4" aria-hidden="true" />
                    )}
                </span>
            </span>
            <div className={`min-w-0 flex-1 pt-1 ${faded ? "opacity-60" : ""}`}>
                <div className="flex items-baseline justify-between gap-2">
                    <p className="text-sm font-semibold leading-5 text-[#2B1B24]">{node.title}</p>
                    {node.figure ? (
                        <span className="shrink-0 text-xs tabular-nums text-[#7A6A70]">{node.figure}</span>
                    ) : null}
                </div>
                {node.note ? <p className="text-[13px] leading-5 text-[#7A6A70]">{node.note}</p> : null}
                {technical && node.code ? (
                    <>
                        <button
                            type="button"
                            aria-expanded={open}
                            onClick={() => setOpen((value) => !value)}
                            className="mt-0.5 inline-flex items-center gap-1 rounded text-xs text-[#7A6A70] hover:text-[#B14063] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F999B7]">
                            <code className="font-mono">{node.code.name}</code>
                            <ChevronDown
                                className={`h-3 w-3 transition-transform ${open ? "rotate-180" : ""}`}
                                aria-hidden="true"
                            />
                        </button>
                        {open ? (
                            <pre className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-[#FFF7FA] p-2 font-mono text-[11px] leading-snug text-[#2B1B24]">
                                {JSON.stringify(node.code.args, null, 1)}
                            </pre>
                        ) : null}
                    </>
                ) : null}
            </div>
        </motion.li>
    );
}

function CopyButton({ value }: { value: string }) {
    const [copied, setCopied] = useState(false);
    return (
        <button
            type="button"
            aria-label="Chép mã theo dõi"
            onClick={async () => {
                try {
                    await navigator.clipboard.writeText(value);
                    setCopied(true);
                    window.setTimeout(() => setCopied(false), 1500);
                } catch {
                    /* trình duyệt không cho chép */
                }
            }}
            className="grid h-7 w-7 shrink-0 place-items-center rounded-md border border-[#FFD4E1] bg-white text-[#2B1B24] hover:border-[#F999B7] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F999B7]">
            {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
        </button>
    );
}

/**
 * Cột "Luồng xử lý": câu hỏi gần nhất đi qua kiểm tra an toàn, câu trả lời có sẵn, trợ lý AI, từng lần tra cứu, bước
 * kiểm tra lại và câu trả lời; các bước sáng dần theo luồng sự kiện. `technical` (quản trị viên, nhân viên) hiện thêm
 * tên hàm, token, chi phí và mã theo dõi; với khách, BFF đã bỏ các số liệu này khỏi luồng nên không có gì để hiện.
 */
export default function TracePanel({
    turn,
    busy,
    technical,
}: {
    turn: ChatTurn | null;
    busy: boolean;
    technical: boolean;
}) {
    const nodes = buildFlow(turn, busy);
    const final = turn?.final ?? null;
    const usage = final?.usage ? Object.entries(final.usage) : [];
    const showMetrics = technical && final && (usage.length > 0 || final.cost_usd != null || final.run_id);

    return (
        <div>
            {!turn ? (
                <p className="mb-4 text-sm leading-relaxed text-[#7A6A70]">
                    Gửi một câu hỏi để xem trợ lý xử lý qua từng bước.
                </p>
            ) : null}
            <ol aria-label="Các bước xử lý" className="m-0 list-none p-0">
                <AnimatePresence initial={false}>
                    {nodes.map((node, index) => (
                        <FlowStep
                            key={node.key}
                            node={node}
                            last={index === nodes.length - 1}
                            technical={technical}
                        />
                    ))}
                </AnimatePresence>
            </ol>

            {showMetrics && final ? (
                <dl className="mt-2 grid grid-cols-2 gap-2 border-t border-[#FFE5ED] pt-4 text-sm">
                    <p className="col-span-2 text-xs font-bold uppercase tracking-[0.08em] text-[#7A6A70]">
                        Số liệu nội bộ
                    </p>
                    <div className="rounded-xl bg-[#FFF7FA] p-2.5">
                        <dt className="text-xs text-[#7A6A70]">Thời gian</dt>
                        <dd className="font-semibold text-[#2B1B24]">{final.ms ? formatMs(final.ms) : "—"}</dd>
                    </div>
                    <div className="rounded-xl bg-[#FFF7FA] p-2.5">
                        <dt className="text-xs text-[#7A6A70]">Chi phí</dt>
                        <dd className="font-semibold text-[#2B1B24]">
                            {final.cost_usd == null ? "Chưa có giá" : `$${final.cost_usd.toFixed(5)}`}
                        </dd>
                    </div>
                    <div className="col-span-2 rounded-xl bg-[#FFF7FA] p-2.5">
                        <dt className="text-xs text-[#7A6A70]">Token</dt>
                        <dd className="text-[#2B1B24]">
                            {usage.length === 0
                                ? "Không gọi mô hình"
                                : usage.map(([model, item]) => (
                                      <span key={model} className="block text-[13px]">
                                          <span className="font-mono">{model}</span>: vào{" "}
                                          {item.input_tokens.toLocaleString("vi-VN")} (lưu sẵn{" "}
                                          {item.cached_tokens.toLocaleString("vi-VN")}), ra{" "}
                                          {item.output_tokens.toLocaleString("vi-VN")}
                                      </span>
                                  ))}
                        </dd>
                    </div>
                    {final.run_id ? (
                        <div className="col-span-2 rounded-xl bg-[#FFF7FA] p-2.5">
                            <dt className="text-xs text-[#7A6A70]">Mã theo dõi LangSmith</dt>
                            <dd className="mt-1 flex items-center gap-2">
                                <code className="min-w-0 flex-1 break-all font-mono text-[11px] text-[#2B1B24]">
                                    {final.run_id}
                                </code>
                                <CopyButton value={final.run_id} />
                            </dd>
                        </div>
                    ) : null}
                </dl>
            ) : null}
        </div>
    );
}
