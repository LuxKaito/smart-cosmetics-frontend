// Chạy: node --test src/lib/flashProgress.test.mjs (Node 22.18+ tự bỏ kiểu của file .ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import { flashStockOf, getFlashProgress } from "./flashProgress.ts";

const info = (overrides = {}) => ({
    item_id: "13",
    sale_code: "FS-20261129-01",
    flash_price: 50000,
    regular_price: 61000,
    quota: 50,
    sold: 0,
    remaining: 50,
    per_order_limit: 2,
    starts_at: "2026-11-29T05:00:00.000Z",
    ends_at: "2026-11-30T05:59:00.000Z",
    status: "ACTIVE",
    ...overrides,
});

test("flashStockOf: tồn kho của BIẾN THỂ được gắn suất (variant_stock), không phải tổng sản phẩm", () => {
    // SP002134: sản phẩm còn 1 (biến thể khác), biến thể "Brick Red" được gắn suất còn 0.
    assert.equal(flashStockOf(info({ variant_stock: 0, remaining: 0 }), 1), 0);
    assert.equal(flashStockOf(info({ variant_stock: 4 }), 72), 4);
    // Backend cũ không gửi variant_stock: dùng tồn kho sản phẩm.
    assert.equal(flashStockOf(info(), 12), 12);
    assert.equal(flashStockOf(info(), null), null);
    assert.equal(flashStockOf(null, 5), 5);
});

test("getFlashProgress: biến thể được gắn suất hết hàng → Hết hàng (không phải Hết suất), không còn suất", () => {
    const progress = getFlashProgress(info({ variant_stock: 0, remaining: 0 }), 0);
    assert.equal(progress.outOfStock, true);
    assert.equal(progress.quotaGone, false);
    assert.equal(progress.remaining, 0);
});

test("getFlashProgress: suất còn lại không vượt tồn kho của biến thể", () => {
    const progress = getFlashProgress(info({ variant_stock: 4, remaining: 4 }), 4);
    assert.deepEqual([progress.remaining, progress.quota, progress.outOfStock, progress.soldOut], [4, 4, false, false]);
    assert.equal(progress.almostGone, true);
});

test("getFlashProgress: hết suất mà còn hàng → Hết suất", () => {
    const progress = getFlashProgress(info({ sold: 50, remaining: 0, variant_stock: 30 }), 30);
    assert.deepEqual([progress.quotaGone, progress.outOfStock, progress.percent], [true, false, 100]);
});
