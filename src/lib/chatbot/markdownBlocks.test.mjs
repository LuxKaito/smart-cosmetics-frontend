// Chạy: node --test src/lib/chatbot/markdownBlocks.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { toBlocks } from "./markdownBlocks.ts";

test("danh sách số bị ngắt giữa chừng vẫn giữ số thứ tự gốc", () => {
    const lists = toBlocks("1. Điều kiện\nCòn tem nhãn.\n2. Thời gian\nTrong 7 ngày.\n\n3. Quy trình").filter((b) => b.type === "list");
    assert.deepEqual(lists.map((b) => [b.start, b.items]), [[1, ["Điều kiện"]], [2, ["Thời gian"]], [3, ["Quy trình"]]]);
    const bullets = toBlocks("- Giá: 99.000đ\n- Đánh giá: 5/5");
    assert.deepEqual(bullets, [{ type: "list", ordered: false, start: 1, items: ["Giá: 99.000đ", "Đánh giá: 5/5"] }]);
});
