// Chạy: node --test src/lib/voucherDisplay.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { bestVoucherCode, sortVouchersForCheckout, voucherConditions, voucherDisabledMessage } from "./voucherDisplay.ts";

test("lý do chưa dùng được viết cho khách, không lộ mã nội bộ", () => {
    assert.equal(voucherDisabledMessage({ eligible: false, disabledReason: "MIN_ORDER_NOT_MET", missingAmount: 120000 }), "Mua thêm 120.000đ để dùng mã này");
    assert.equal(voucherDisabledMessage({ eligible: false, disabledReason: "EXPIRED" }), "Mã đã hết hạn");
    assert.equal(voucherDisabledMessage({ eligible: false, disabledReason: "OUT_OF_USES" }), "Mã đã hết lượt sử dụng");
    assert.equal(voucherDisabledMessage({ eligible: false, disabledReason: "USER_LIMIT_REACHED" }), "Bạn đã dùng hết lượt của mã này");
    assert.equal(voucherDisabledMessage({ eligible: false, disabledReason: "INACTIVE" }), "Mã đang tạm ngưng");
    assert.equal(voucherDisabledMessage({ eligible: false, disabledReason: "NOT_STARTED", startDate: "2026-12-05T00:00:00+07:00" }), "Mã có hiệu lực từ 05/12/2026");
    assert.equal(voucherDisabledMessage({ eligible: false, disabledReason: "SOMETHING_NEW" }), "Mã chưa đủ điều kiện áp dụng cho đơn này");
    assert.equal(voucherDisabledMessage({ eligible: true }), null);
});

test("điều kiện của mã trên một dòng", () => {
    assert.equal(
        voucherConditions({ discountType: "percent", minOrderValue: 300000, maxDiscount: 50000, endDate: "2026-12-31T16:59:59Z" }),
        "Đơn tối thiểu 300.000đ · Giảm tối đa 50.000đ · HSD 31/12/2026",
    );
    assert.equal(voucherConditions({ discountType: "fixed", minOrderValue: 0 }), "Không yêu cầu giá trị đơn tối thiểu");
});

test("dùng được trước (giảm nhiều trước), rồi thiếu ít tiền trước, rồi các mã còn lại; mã tiết kiệm nhất", () => {
    const list = [
        { code: "EXP", eligible: false, disabledReason: "EXPIRED" },
        { code: "MIN2", eligible: false, disabledReason: "MIN_ORDER_NOT_MET", missingAmount: 200000 },
        { code: "OK1", eligible: true, discountAmount: 10000 },
        { code: "MIN1", eligible: false, disabledReason: "MIN_ORDER_NOT_MET", missingAmount: 50000 },
        { code: "OK2", eligible: true, discountAmount: 30000 },
    ];
    assert.deepEqual(sortVouchersForCheckout(list).map((v) => v.code), ["OK2", "OK1", "MIN1", "MIN2", "EXP"]);
    assert.equal(bestVoucherCode(list), "OK2");
    assert.equal(bestVoucherCode([{ code: "X", eligible: false }]), null);
});
