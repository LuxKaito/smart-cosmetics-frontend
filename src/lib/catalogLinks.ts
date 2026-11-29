// Đường dẫn trang sản phẩm và trang danh mục (kế hoạch "url-san-pham-danh-muc" của backend):
// - sản phẩm: `/products/{slug}`; nơi chỉ có mã SP thì `/products/SP…`, trang sản phẩm chuyển hướng 308 sang slug;
// - danh mục: `/collections/{slug}`, tất cả sản phẩm và tìm kiếm: `/collections/all` (`?q=`).
// Không tự bỏ dấu tên danh mục để đoán slug: hai tên khác nhau có thể ra cùng slug (backend thêm -2), nên slug luôn
// lấy từ `collections` của `GET /products/categories` hoặc `category_slugs` của sản phẩm.

/** Slug của trang tất cả sản phẩm (và trang kết quả tìm kiếm). */
export const ALL_COLLECTION_SLUG = "all";
export const ALL_PRODUCTS_HREF = "/collections/all";

/** Một trang danh mục cấp 2–4 trong `collections` của `GET /products/categories`. */
export interface CollectionSummary {
    slug: string;
    name: string;
    level: number;
    /** Slug danh mục cha; null với danh mục cấp 2. */
    parent_slug: string | null;
}

type ProductLinkSource = {
    slug?: string | null;
    _id?: string | null;
    id?: string | null;
    code?: string | null;
};

/** Link trang sản phẩm: slug nếu có, không thì mã SP (trang chi tiết tự chuyển hướng 308 sang slug). */
export function productHref(product: ProductLinkSource | string | null | undefined): string {
    const key =
        typeof product === "string"
            ? product
            : product?.slug || product?._id || product?.id || product?.code || "";
    return key ? `/products/${encodeURIComponent(key)}` : ALL_PRODUCTS_HREF;
}

/**
 * Link trang sản phẩm từ `product_url` của chatbot (ai-bridge ghi `${FRONTEND_URL}/products/{slug}`): chỉ nhận địa chỉ
 * của chính cửa hàng (cùng host với trang đang mở hoặc NEXT_PUBLIC_SITE_URL) có dạng `/products/{một đoạn}`, và chỉ
 * lấy phần đường dẫn. Địa chỉ khác (sản phẩm chưa đồng bộ lại còn trỏ website nguồn dữ liệu cũ) thì dựng từ mã SP.
 */
export function shopProductHref(productUrl: string | null | undefined, code: string | null | undefined): string {
    if (productUrl) {
        try {
            const url = new URL(productUrl);
            const shopHosts = [
                typeof window === "undefined" ? "" : window.location.host,
                process.env.NEXT_PUBLIC_SITE_URL ? new URL(process.env.NEXT_PUBLIC_SITE_URL).host : "",
            ].filter(Boolean);
            if (shopHosts.includes(url.host) && /^\/products\/[^/]+$/.test(url.pathname)) return url.pathname;
        } catch {
            // Không phải URL tuyệt đối hợp lệ: dùng mã SP bên dưới.
        }
    }
    return productHref(code);
}

/** Link trang danh mục kèm query (bộ lọc thương hiệu, giá, sắp xếp…); slug rỗng là tất cả sản phẩm. */
export function collectionHref(slug?: string | null, query?: URLSearchParams | Record<string, string | undefined>): string {
    const params =
        query instanceof URLSearchParams
            ? query
            : new URLSearchParams(
                  Object.entries(query ?? {}).filter((entry): entry is [string, string] => Boolean(entry[1])),
              );
    const search = params.toString();
    return `/collections/${encodeURIComponent(slug || ALL_COLLECTION_SLUG)}${search ? `?${search}` : ""}`;
}

const sameName = (a: string, b: string) =>
    a.normalize("NFC").trim().toLocaleLowerCase("vi") === b.normalize("NFC").trim().toLocaleLowerCase("vi");

/**
 * Slug của danh mục tên `name` (tên danh mục là duy nhất). `within` (slug danh mục cha) giới hạn trong nhánh đó, dùng
 * khi đổi link cũ `?category=&subcategory=`. Không tìm thấy thì `undefined`.
 */
export function collectionSlugOf(
    collections: CollectionSummary[] | undefined,
    name: string | undefined,
    within?: string,
): string | undefined {
    if (!collections?.length || !name?.trim()) return undefined;
    const bySlug = new Map(collections.map((item) => [item.slug, item]));
    const isUnder = (item: CollectionSummary) => {
        if (!within) return true;
        const seen = new Set<string>();
        let current: CollectionSummary | undefined = item;
        while (current && !seen.has(current.slug)) {
            if (current.slug === within) return true;
            seen.add(current.slug);
            current = current.parent_slug ? bySlug.get(current.parent_slug) : undefined;
        }
        return false;
    };
    return collections.find((item) => sameName(item.name, name) && isUnder(item))?.slug;
}

/** Link trang danh mục theo tên; không có trong cây thì về trang tất cả sản phẩm (kèm cùng query). */
export function collectionHrefByName(
    collections: CollectionSummary[] | undefined,
    name: string | undefined,
    query?: Record<string, string | undefined>,
): string {
    return collectionHref(collectionSlugOf(collections, name), query);
}

/**
 * Link cũ `/products?category=…&subcategory=…` -> slug trang danh mục: ưu tiên `subcategory` (cấp 3 hoặc 4) nằm dưới
 * `category`, rồi `category`. `null` khi không có tham số danh mục nào; `undefined` khi có mà không khớp danh mục nào.
 */
export function legacyCollectionSlug(
    collections: CollectionSummary[] | undefined,
    category: string | undefined,
    subcategory: string | undefined,
): string | null | undefined {
    if (!category?.trim() && !subcategory?.trim()) return null;
    const categorySlug = collectionSlugOf(collections, category);
    return (
        (subcategory ? collectionSlugOf(collections, subcategory, categorySlug) : undefined) ??
        (subcategory && !categorySlug ? collectionSlugOf(collections, subcategory) : undefined) ??
        categorySlug
    );
}
