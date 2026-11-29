// Chạy: node --test src/lib/variantLabel.test.mjs (Node 22.18+ tự bỏ kiểu của file .ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import {
    DEFAULT_VARIANT_LABEL,
    VARIANT_LABEL_OPTIONS,
    isShownVariantTitle,
    variantLabelInSentence,
    variantLabelOf,
    variantLabelSelectOptions,
    variantLine,
} from "./variantLabel.ts";

test("variantLabelOf: nhãn của sản phẩm / dòng đã bỏ khoảng trắng; trống, null, thiếu thì \"Phân loại\"", () => {
    assert.equal(variantLabelOf({ variant_label: "Dung tích" }), "Dung tích");
    assert.equal(variantLabelOf({ variant_label: "  Màu sắc " }), "Màu sắc");
    assert.equal(variantLabelOf({ variant_label: "Màu sắc / Dung tích" }), "Màu sắc / Dung tích");
    assert.equal(variantLabelOf({ variant_label: null }), "Phân loại");
    assert.equal(variantLabelOf({ variant_label: "   " }), "Phân loại");
    assert.equal(variantLabelOf({}), "Phân loại");
    assert.equal(variantLabelOf(null), "Phân loại");
    assert.equal(variantLabelOf(undefined), DEFAULT_VARIANT_LABEL);
});

test("variantLine: \"{nhãn}: {tên}\"; tên trống hoặc giữ chỗ thì null", () => {
    assert.equal(variantLine("15ml", "Dung tích"), "Dung tích: 15ml");
    assert.equal(variantLine(" Brick Red (Đỏ Gạch) ", "Màu sắc"), "Màu sắc: Brick Red (Đỏ Gạch)");
    // Sản phẩm chưa chọn nhãn, đơn cũ: như trước.
    assert.equal(variantLine("Vitalizing"), "Phân loại: Vitalizing");
    assert.equal(variantLine("Vitalizing", null), "Phân loại: Vitalizing");
    assert.equal(variantLine("Mặc định", "Dung tích"), null);
    assert.equal(variantLine("Default Title"), null);
    assert.equal(variantLine("", "Dung tích"), null);
    assert.equal(variantLine(null), null);
});

test("isShownVariantTitle: bỏ tên trống và tên giữ chỗ (không phân biệt hoa thường)", () => {
    assert.equal(isShownVariantTitle("50ml"), true);
    assert.equal(isShownVariantTitle("MẶC ĐỊNH"), false);
    assert.equal(isShownVariantTitle("default"), false);
    assert.equal(isShownVariantTitle("  "), false);
});

test("variantLabelInSentence: viết thường giữa câu; màu sắc -> \"màu\"; nhãn ghép hoặc trống -> \"phân loại\"", () => {
    assert.equal(`Đang flash sale ở ${variantLabelInSentence("Dung tích")} 15ml`, "Đang flash sale ở dung tích 15ml");
    assert.equal(`Đang flash sale ở ${variantLabelInSentence("Màu sắc")} Brick Red`, "Đang flash sale ở màu Brick Red");
    assert.equal(variantLabelInSentence("Mùi hương"), "mùi hương");
    assert.equal(variantLabelInSentence("Khối lượng"), "khối lượng");
    assert.equal(variantLabelInSentence("Màu sắc / Dung tích"), "phân loại");
    assert.equal(variantLabelInSentence(null), "phân loại");
    assert.equal(variantLabelInSentence(""), "phân loại");
});

test("variantLabelSelectOptions: nhãn đơn trước, nhãn ghép hay gặp, thêm nhãn đang lưu nếu lạ", () => {
    const options = variantLabelSelectOptions();
    assert.deepEqual(options.slice(0, VARIANT_LABEL_OPTIONS.length), [...VARIANT_LABEL_OPTIONS]);
    assert.ok(options.includes("Màu sắc / Dung tích"));
    assert.equal(variantLabelSelectOptions("Dung tích").length, options.length);
    assert.equal(variantLabelSelectOptions("Màu sắc / Dung tích").length, options.length);
    assert.equal(variantLabelSelectOptions("Dung tích / Mùi hương").at(-1), "Dung tích / Mùi hương");
    assert.equal(variantLabelSelectOptions(null).length, options.length);
});
