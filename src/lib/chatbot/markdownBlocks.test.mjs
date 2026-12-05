// Chạy: node --test src/lib/chatbot/markdownBlocks.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { actionKind, actionLinks, isSafeHref, shortUrlLabel, toBlocks } from "./markdownBlocks.ts";

test("danh sách số bị ngắt giữa chừng vẫn giữ số thứ tự gốc", () => {
    const lists = toBlocks("1. Điều kiện\nCòn tem nhãn.\n2. Thời gian\nTrong 7 ngày.\n\n3. Quy trình").filter((b) => b.type === "list");
    assert.deepEqual(lists.map((b) => [b.start, b.items]), [[1, ["Điều kiện"]], [2, ["Thời gian"]], [3, ["Quy trình"]]]);
    const bullets = toBlocks("- Giá: 99.000đ\n- Đánh giá: 5/5");
    assert.deepEqual(bullets, [{ type: "list", ordered: false, start: 1, items: ["Giá: 99.000đ", "Đánh giá: 5/5"] }]);
});

test("đoạn chỉ gồm liên kết là dòng nút; có chữ xen giữa thì không", () => {
    assert.deepEqual(actionLinks(["[Chỉ đường](https://maps.google.com/?q=a) [Gọi 1900 6750](tel:19006750)"]), [
        { label: "Chỉ đường", href: "https://maps.google.com/?q=a" },
        { label: "Gọi 1900 6750", href: "tel:19006750" },
    ]);
    assert.equal(actionLinks(["Xem [trang này](/policies) nhé"]), null);
    assert.equal(actionLinks(["Chữ thường"]), null);
});

test("chỉ nhận liên kết an toàn và chọn biểu tượng theo kiểu liên kết", () => {
    for (const href of ["https://a.vn", "/appointments/new?service=soi_da", "tel:19006750", "tel:+84901234567", "mailto:a@b.vn"]) {
        assert.equal(isSafeHref(href), true, href);
    }
    for (const href of ["javascript:alert(1)", "//evil.com", "data:text/html,x", "tel:abc", "mailto:x"]) {
        assert.equal(isSafeHref(href), false, href);
    }
    assert.deepEqual(
        ["tel:1", "mailto:a@b.vn", "https://www.google.com/maps/search/?api=1&query=x", "/appointments/new", "/orders", "https://a.vn"].map(actionKind),
        ["tel", "mail", "map", "booking", "internal", "external"],
    );
});

test("URL trần rút gọn còn tên miền", () => {
    assert.equal(shortUrlLabel("https://www.google.com/maps/search/?api=1&query=LuxBerry"), "google.com ↗");
    assert.equal(shortUrlLabel("không phải url"), "không phải url");
});
