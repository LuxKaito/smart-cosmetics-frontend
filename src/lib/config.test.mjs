// Chạy: node --test src/lib/config.test.mjs (Node 22.18+ tự bỏ kiểu của file .ts).
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { INTERNAL_API_KEY_HEADER, serverApiHeaders } from "./config.ts";

const original = process.env.INTERNAL_API_KEY;
afterEach(() => {
    if (original === undefined) delete process.env.INTERNAL_API_KEY;
    else process.env.INTERNAL_API_KEY = original;
    delete globalThis.window;
});

test("phía server có INTERNAL_API_KEY: gửi header khoá nội bộ", () => {
    process.env.INTERNAL_API_KEY = "khoa-noi-bo-dai";
    assert.deepEqual(serverApiHeaders(), { [INTERNAL_API_KEY_HEADER]: "khoa-noi-bo-dai" });
    assert.equal(INTERNAL_API_KEY_HEADER, "x-internal-api-key");
});

test("chưa đặt khoá (hoặc chỉ có khoảng trắng): không gửi header", () => {
    delete process.env.INTERNAL_API_KEY;
    assert.deepEqual(serverApiHeaders(), {});
    process.env.INTERNAL_API_KEY = "   ";
    assert.deepEqual(serverApiHeaders(), {});
});

test("trong trình duyệt: không bao giờ gửi khoá", () => {
    process.env.INTERNAL_API_KEY = "khoa-noi-bo-dai";
    globalThis.window = {};
    assert.deepEqual(serverApiHeaders(), {});
});
