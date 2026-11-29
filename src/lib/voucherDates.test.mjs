// Chạy: node --test src/lib/voucherDates.test.mjs (Node 22.18+ tự bỏ kiểu của file .ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import { formatVoucherDate, voucherDateInputValue } from "./voucherDates.ts";

test("voucherDateInputValue: ngày theo giờ Việt Nam, không theo UTC", () => {
    // 00:00 giờ Việt Nam ngày 01/12 = 17:00 UTC ngày 30/11 (toISOString().slice(0, 10) ra nhầm 30/11).
    assert.equal(voucherDateInputValue("2026-11-30T17:00:00.000Z"), "2026-12-01");
    // 23:59:59.999 giờ Việt Nam ngày 31/12.
    assert.equal(voucherDateInputValue("2026-12-31T16:59:59.999Z"), "2026-12-31");
    assert.equal(voucherDateInputValue("2026-12-31T17:00:00.000Z"), "2027-01-01");
    assert.equal(voucherDateInputValue(""), "");
    assert.equal(voucherDateInputValue(undefined), "");
    assert.equal(voucherDateInputValue("không phải ngày"), "");
});

test("formatVoucherDate: dd/mm/yyyy theo giờ Việt Nam", () => {
    assert.equal(formatVoucherDate("2026-11-30T17:00:00.000Z"), "01/12/2026");
    assert.equal(formatVoucherDate("2026-12-31T16:59:59.999Z"), "31/12/2026");
    assert.equal(formatVoucherDate(undefined), "--");
    assert.equal(formatVoucherDate("sai"), "--");
});
