// Chạy: node --test src/components/admin/ui/optionFilter.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { filterOptions, foldText, sameOptionText } from "./optionFilter.ts";

const same = (value) => value;

test("bỏ dấu tiếng Việt, cả đ/Đ, về chữ thường và gộp khoảng trắng", () => {
    assert.equal(foldText("  Dưỡng   Ẩm "), "duong am");
    assert.equal(foldText("Đồ Trang Điểm"), "do trang diem");
    assert.equal(foldText("3CE"), "3ce");
});

test("lọc không phân biệt hoa thường và dấu: 'duong am' khớp 'Dưỡng ẩm'", () => {
    const options = ["Dưỡng ẩm", "Sữa rửa mặt", "Kem dưỡng ẩm ban đêm", "Đồ trang điểm"];
    assert.deepEqual(filterOptions(options, "duong am", same), ["Dưỡng ẩm", "Kem dưỡng ẩm ban đêm"]);
    assert.deepEqual(filterOptions(options, "DO TRANG", same), ["Đồ trang điểm"]);
    assert.deepEqual(filterOptions(options, "đồ", same), ["Đồ trang điểm"]);
});

test("mọi từ phải có, không cần đúng thứ tự; nhãn bắt đầu bằng chữ gõ lên trước", () => {
    const options = ["Kem 3CE", "3CE", "Some By Mi", "3ce Mood Recipe"];
    assert.deepEqual(filterOptions(options, "3ce", same), ["3CE", "3ce Mood Recipe", "Kem 3CE"]);
    assert.deepEqual(filterOptions(["Kem dưỡng ẩm"], "am kem", same), ["Kem dưỡng ẩm"]);
    assert.deepEqual(filterOptions(options, "xyz", same), []);
});

test("chữ gõ rỗng / chỉ khoảng trắng: trả nguyên danh sách (bản sao)", () => {
    const options = ["B", "A"];
    const result = filterOptions(options, "   ", same);
    assert.deepEqual(result, ["B", "A"]);
    assert.notEqual(result, options);
});

test("lọc theo nhãn của option dạng đối tượng", () => {
    const options = [
        { value: "duong-am", label: "Dưỡng ẩm" },
        { value: "tay-trang", label: "Tẩy trang" },
    ];
    assert.deepEqual(
        filterOptions(options, "tay", (option) => option.label).map((option) => option.value),
        ["tay-trang"],
    );
});

test("so tên đã có: bỏ khoảng trắng hai đầu, không phân biệt hoa thường nhưng vẫn phân biệt dấu", () => {
    assert.equal(sameOptionText("  dưỡng ẩm ", "Dưỡng Ẩm"), true);
    assert.equal(sameOptionText("duong am", "Dưỡng ẩm"), false);
});
