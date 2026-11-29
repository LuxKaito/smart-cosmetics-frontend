// Chạy: node --test src/components/admin/product/productVariantRows.test.mjs (Node 22.18+ tự bỏ kiểu của file .ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import {
    applyStockChanged,
    stockChangedMessage,
    toVariantPayload,
    toVariantRows,
    validateVariantRows,
    variantTitleKey,
} from "./productVariantRows.ts";

const product = {
    variants: [
        { variant_id: "15131", variant_title: "15ml", sale_price: 170000, original_price: 210000, stock_quantity: 4 },
        { variant_id: "15132", variant_title: "Tester", sale_price: 0, original_price: null, stock_quantity: 0, is_sellable: false },
    ],
};

test("toVariantRows: giữ tồn kho lúc tải (loadedStock) và trạng thái Đang bán", () => {
    const rows = toVariantRows(product);
    assert.deepEqual(
        rows.map((row) => [row.variantId, row.stockQuantity, row.loadedStock, row.isSellable, row.salePrice]),
        [
            ["15131", "4", 4, true, "170000"],
            ["15132", "0", 0, false, "0"],
        ],
    );
});

test("toVariantPayload: gửi expectedStockQuantity = số đã tải cho MỌI dòng đang có, kể cả ô không sửa; gửi isSellable", () => {
    const rows = toVariantRows(product);
    rows[0].stockQuantity = "9";
    const payload = toVariantPayload([...rows, { ...rows[0], key: "new-1", variantId: undefined, loadedStock: undefined, title: "50ml" }]);
    assert.deepEqual(
        payload.map((item) => [item.variantId, item.stockQuantity, item.expectedStockQuantity, item.isSellable]),
        [
            ["15131", 9, 4, true],
            ["15132", 0, 0, false],
            [undefined, 9, undefined, true],
        ],
    );
    assert.equal("expectedStockQuantity" in payload[2], false);
});

test("validateVariantRows: dòng Không bán được giá 0; dòng đang bán vẫn phải > 0", () => {
    const rows = toVariantRows(product);
    assert.deepEqual(validateVariantRows(rows).rows, {});
    const sellingZero = rows.map((row) => ({ ...row, isSellable: true }));
    assert.ok(validateVariantRows(sellingZero).rows["15132"]?.salePrice);
    const negative = rows.map((row) => (row.variantId === "15132" ? { ...row, salePrice: "-1" } : row));
    assert.ok(validateVariantRows(negative).rows["15132"]?.salePrice);
});

test("trùng tên: bỏ qua hoa thường và khoảng trắng thừa (như chỉ mục lower(btrim(title)) của database)", () => {
    assert.equal(variantTitleKey(" 1  Miếng (Random) "), variantTitleKey("1 miếng (random)"));
    const rows = toVariantRows(product).map((row, index) => ({ ...row, title: index ? " 15  ML " : "15 ml" }));
    assert.equal(validateVariantRows(rows).rows["15132"]?.title, "Trùng tên với phân loại khác.");
});

test("409 VARIANT_STOCK_CHANGED: nạp lại số hiện tại vào ô và số đã tải của đúng dòng, báo lỗi ở ô tồn kho", () => {
    const rows = toVariantRows(product);
    rows[0].stockQuantity = "10";
    const result = applyStockChanged(rows, "15131", 3);
    assert.equal(result.title, "15ml");
    assert.deepEqual([result.rows[0].stockQuantity, result.rows[0].loadedStock], ["3", 3]);
    assert.equal(result.rows[1], rows[1]);
    assert.match(result.errors["15131"].stockQuantity, /hiện còn 3/);
    assert.equal(stockChangedMessage("15ml", 3), "Tồn kho phân loại 15ml vừa thay đổi (hiện còn 3) — tải lại để sửa");
    assert.equal(applyStockChanged(rows, "999", 3).title, undefined);
});
