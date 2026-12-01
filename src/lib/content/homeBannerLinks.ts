// Liên kết của banner hai khu trang chủ, khớp `parseHotLink` / `bestSellerTabOf` trong banner-slots.ts của catalog:
// - thẻ "LuxBerry có gì HOT?" (ô HOT): `/collections/{slug}` (danh mục) hoặc `/collections/all?brands=<tên>` (thương hiệu);
// - ảnh "Top bán chạy" (ô BESTSELLER): `/collections/{slug}?sort=-soldCount`, slug là tab của ảnh (`all` = "Toàn bộ").
// Hàm thuần, không import gì lúc chạy để `node --test` đọc được.

/** Slug của tab "Toàn bộ" (`/collections/all`, không phải danh mục thật). */
export const ALL_TAB_SLUG = "all";

/**
 * Tab của "Top sản phẩm bán chạy" theo thứ tự hiện, "Toàn bộ" cuối cùng. Tab danh mục chỉ hiện khi danh mục còn trong
 * cây. Ô BESTSELLER của catalog giữ tối đa 9 ảnh = số tab này.
 */
export const BEST_SELLER_TABS: ReadonlyArray<{ slug: string; label: string }> = [
    { label: "Mặt nạ", slug: "mat-na" },
    { label: "Son môi", slug: "trang-diem-moi" },
    { label: "Trang điểm", slug: "trang-diem" },
    { label: "Tẩy trang", slug: "tay-trang-mat" },
    { label: "Chống nắng", slug: "chong-nang-da-mat" },
    { label: "Chăm sóc da mặt", slug: "cham-soc-da-mat" },
    { label: "Chăm sóc cơ thể", slug: "cham-soc-co-the" },
    { label: "Chăm sóc tóc", slug: "cham-soc-toc-va-da-dau" },
    { label: "Toàn bộ", slug: ALL_TAB_SLUG },
];

export type HotLinkTarget = { kind: "collection"; slug: string } | { kind: "brand"; brand: string };

const SITE = "http://site.invalid";
const SLUG = /^\/collections\/([a-z0-9-]+)$/;

/** Đường dẫn trong site (`/…`, không `//`, không khoảng trắng, không `#`) → pathname + query; dạng khác: null. */
function parseSitePath(link: string | null | undefined): { pathname: string; params: URLSearchParams } | null {
    const value = (link ?? "").trim();
    if (!/^\/(?!\/)\S*$/.test(value)) return null;
    try {
        const url = new URL(value, SITE);
        if (url.origin !== SITE || url.hash) return null;
        return { pathname: url.pathname, params: url.searchParams };
    } catch {
        return null;
    }
}

/** Đích của thẻ HOT: danh mục (slug khác `all`) hoặc thương hiệu (đúng một tham số `brands`); dạng khác: null. */
export function hotLinkTarget(link: string | null | undefined): HotLinkTarget | null {
    const parsed = parseSitePath(link);
    if (!parsed) return null;
    const slug = SLUG.exec(parsed.pathname)?.[1];
    if (!slug) return null;
    const keys = [...parsed.params.keys()];
    if (slug !== ALL_TAB_SLUG) return keys.length === 0 ? { kind: "collection", slug } : null;
    const brands = parsed.params.getAll("brands");
    if (keys.length !== 1 || brands.length !== 1) return null;
    const brand = brands[0].normalize("NFC").replace(/\s+/g, " ").trim();
    return brand ? { kind: "brand", brand } : null;
}

/** Liên kết thẻ HOT của một thương hiệu: `/collections/all?brands=MD+CARE`. */
export function hotBrandHref(brand: string): string {
    return `/collections/${ALL_TAB_SLUG}?${new URLSearchParams({ brands: brand.trim() })}`;
}

/** Tab của ảnh "Top bán chạy": slug trong `/collections/{slug}?sort=-soldCount` (được bỏ `?sort=…`); dạng khác: null. */
export function bestSellerTabOf(link: string | null | undefined): string | null {
    const parsed = parseSitePath(link);
    const slug = parsed ? SLUG.exec(parsed.pathname)?.[1] : undefined;
    if (!parsed || !slug) return null;
    const keys = [...parsed.params.keys()];
    if (keys.length > 1 || keys.some((key) => key !== "sort")) return null;
    return keys.length === 0 || parsed.params.get("sort") === "-soldCount" ? slug : null;
}

/** Liên kết của ảnh "Top bán chạy" cho tab `slug`. */
export function bestSellerTabHref(slug: string): string {
    return `/collections/${slug}?sort=-soldCount`;
}

/**
 * Ảnh của từng tab: ảnh đầu tiên (theo thứ tự đưa vào, tức thứ tự ô) có liên kết đọc được tab; ảnh sau cùng tab bị bỏ
 * (catalog không cho hai ảnh cùng tab hiện cùng lúc, đây chỉ là phòng hờ).
 */
export function bestSellerBannersByTab<T extends { linkUrl: string }>(banners: readonly T[]): Map<string, T> {
    const byTab = new Map<string, T>();
    for (const banner of banners) {
        const tab = bestSellerTabOf(banner.linkUrl);
        if (tab && !byTab.has(tab)) byTab.set(tab, banner);
    }
    return byTab;
}
