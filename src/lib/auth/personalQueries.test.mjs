// Chạy: node --test src/lib/auth/personalQueries.test.mjs (Node 22.18+ tự bỏ kiểu của file .ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import { isPublicQueryKey } from "./personalQueries.ts";

test("isPublicQueryKey: dữ liệu công khai của trang chủ / danh mục được giữ khi đăng xuất", () => {
    for (const key of [
        ["product-categories"],
        ["home-best-sellers", 100],
        ["content-banners"],
        ["content-posts", "home-editorial"],
        ["public-vouchers"],
        ["shop-info"],
        ["flash-sale", "current"],
        ["products", "collection", "son-moi", {}],
        ["vouchers", "public", 6],
        ["booking", "services"],
        ["booking", "slots", "skin-consult", "2026-12-02"],
        ["booking", "next-free-day", "skin-consult", "2026-12-02", "2026-12-30"],
    ]) {
        assert.equal(isPublicQueryKey(key), true, JSON.stringify(key));
    }
});

test("isPublicQueryKey: dữ liệu riêng của người dùng và khoá lạ bị xoá", () => {
    for (const key of [
        ["booking", "my"],
        ["booking", "appointment", "LH-0001"],
        ["reviews", "p1"],
        ["vouchers", "my"],
        ["admin-orders", 1],
        ["admin-dashboard"],
        ["staff-schedule"],
        ["cart-recommendations", ["p1"]],
        ["unknown-new-key"],
        [],
        [42],
    ]) {
        assert.equal(isPublicQueryKey(key), false, JSON.stringify(key));
    }
});
