// Chạy: node --test src/lib/chatbot/traceStages.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { applyStage, checkSteps, isRunning, modelMs } from "./traceStages.ts";

const run = (events) => events.reduce(applyStage, []);

test("start mở giai đoạn, end đóng đúng giai đoạn cùng tên mở gần nhất kể cả khi lồng nhau", () => {
    const stages = run([
        { name: "model", status: "start" },
        { name: "model", status: "end", ms: 1200 },
        { name: "regenerate", status: "start" },
        { name: "model", status: "start" },
    ]);
    assert.ok(isRunning(stages, "regenerate") && isRunning(stages, "model"));
    const closed = run([
        { name: "model", status: "start" },
        { name: "model", status: "end", ms: 1200 },
        { name: "regenerate", status: "start" },
        { name: "model", status: "start" },
        { name: "model", status: "end", ms: 800 },
        { name: "regenerate", status: "end", ms: 850 },
    ]);
    assert.equal(isRunning(closed, "model") || isRunning(closed, "regenerate"), false);
    assert.equal(modelMs(closed), 2000);
    assert.equal(modelMs([]), undefined);
});

test("bước kiểm tra giữ thứ tự đã chạy và nhận phán quyết cùng loại theo thứ tự", () => {
    const stages = run([
        { name: "model", status: "start" },
        { name: "model", status: "end", ms: 900 },
        { name: "grade", status: "start" },
        { name: "grade", status: "end", ms: 700 },
        { name: "critique", status: "start" },
        { name: "critique", status: "end", ms: 1500 },
        { name: "regenerate", status: "start" },
        { name: "regenerate", status: "end", ms: 4000 },
        { name: "critique", status: "start" },
    ]);
    const steps = checkSteps(stages, [
        { kind: "grade", verdict: "relevant" },
        { kind: "critique", verdict: "no" },
    ]);
    assert.deepEqual(
        steps.map((step) => [step.kind, step.running, step.verdict, step.ms]),
        [
            ["grade", false, "relevant", 700],
            ["critique", false, "no", 1500],
            ["regenerate", false, undefined, 4000],
            ["critique", true, undefined, undefined],
        ],
    );
});

test("sự kiện thiếu tên bị bỏ; end không có start vẫn ghi nhận là xong", () => {
    assert.deepEqual(run([{ status: "start" }]), []);
    assert.deepEqual(run([{ name: "critique", status: "end", ms: 5 }]), [{ name: "critique", status: "done", ms: 5 }]);
});
