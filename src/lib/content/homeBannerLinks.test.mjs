// Chạy: node --test src/lib/content/homeBannerLinks.test.mjs (Node 22.18+ tự bỏ kiểu của file .ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import {
    ALL_TAB_SLUG,
    BEST_SELLER_TABS,
    bestSellerBannersByTab,
    bestSellerTabHref,
    bestSellerTabOf,
    hotBrandHref,
    hotLinkTarget,
} from "./homeBannerLinks.ts";

test("hotLinkTarget: trang danh mục hoặc thương hiệu", () => {
    assert.deepEqual(hotLinkTarget("/collections/cham-soc-da-mat"), { kind: "collection", slug: "cham-soc-da-mat" });
    assert.deepEqual(hotLinkTarget("/collections/all?brands=Glorie"), { kind: "brand", brand: "Glorie" });
    assert.deepEqual(hotLinkTarget("/collections/all?brands=MD+CARE"), { kind: "brand", brand: "MD CARE" });
    assert.deepEqual(hotLinkTarget(" /collections/all?brands=Glamrr%20Q "), { kind: "brand", brand: "Glamrr Q" });
    assert.deepEqual(hotLinkTarget("/collections/all?brands=Make%20P%3Arem"), { kind: "brand", brand: "Make P:rem" });
});

test("hotLinkTarget: dạng khác thì null", () => {
    for (const link of [
        null,
        undefined,
        "",
        "/collections/all",
        "/collections/all?sort=-soldCount",
        "/collections/all?brands=",
        "/collections/all?brands=A&brands=B",
        "/collections/all?brands=A&sort=-soldCount",
        "/collections/mat-na?sort=-soldCount",
        "/collections/all?brands=A#top",
        "/products?brand=Glorie",
        "//evil.example/collections/all?brands=A",
        "https://luxberry.vn/collections/mat-na",
    ]) {
        assert.equal(hotLinkTarget(link), null, String(link));
    }
});

test("hotBrandHref: mã hoá tên như URLSearchParams, đọc lại ra đúng tên", () => {
    assert.equal(hotBrandHref("MD CARE"), "/collections/all?brands=MD+CARE");
    assert.equal(hotBrandHref(" Make P:rem "), "/collections/all?brands=Make+P%3Arem");
    assert.deepEqual(hotLinkTarget(hotBrandHref("Flower Knows")), { kind: "brand", brand: "Flower Knows" });
});

test("bestSellerTabOf: slug của tab, `all` là Toàn bộ", () => {
    assert.equal(bestSellerTabOf("/collections/mat-na?sort=-soldCount"), "mat-na");
    assert.equal(bestSellerTabOf("/collections/all?sort=-soldCount"), ALL_TAB_SLUG);
    assert.equal(bestSellerTabOf("/collections/trang-diem"), "trang-diem");
    for (const link of [
        null,
        "",
        "/collections/mat-na?sort=price",
        "/collections/mat-na?sort=-soldCount&brands=A",
        "/collections/all?brands=Glorie",
        "/products?sort=-soldCount",
        "https://luxberry.vn/collections/mat-na?sort=-soldCount",
    ]) {
        assert.equal(bestSellerTabOf(link), null, String(link));
    }
});

test("BEST_SELLER_TABS: 9 tab, Toàn bộ cuối, liên kết của tab đọc lại ra đúng slug", () => {
    assert.equal(BEST_SELLER_TABS.length, 9);
    assert.equal(BEST_SELLER_TABS.at(-1)?.slug, ALL_TAB_SLUG);
    assert.equal(new Set(BEST_SELLER_TABS.map((tab) => tab.slug)).size, 9);
    for (const tab of BEST_SELLER_TABS) assert.equal(bestSellerTabOf(bestSellerTabHref(tab.slug)), tab.slug);
});

test("bestSellerBannersByTab: ảnh đầu tiên của mỗi tab, bỏ ảnh không đọc được tab", () => {
    const byTab = bestSellerBannersByTab([
        { id: "1", linkUrl: "/collections/mat-na?sort=-soldCount" },
        { id: "2", linkUrl: "/collections/mat-na?sort=-soldCount" },
        { id: "3", linkUrl: "" },
        { id: "4", linkUrl: "/collections/all?sort=-soldCount" },
    ]);
    assert.deepEqual([...byTab].map(([tab, banner]) => [tab, banner.id]), [
        ["mat-na", "1"],
        ["all", "4"],
    ]);
});
