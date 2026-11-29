// Khoá React Query, hàm tải và hàm xử lý dữ liệu dùng chung cho trang chủ. Không có "use client": `app/page.tsx`
// (server) dùng cùng khoá để tải trước rồi chuyển sang trình duyệt bằng HydrationBoundary.
import { collectionHref, collectionSlugOf, type CollectionSummary } from "../../lib/catalogLinks";
import { getDiscountPercent } from "../../lib/pricing";
import { fetchHomeProducts } from "../../services/productService";
import type { Product } from "../../types/product";

/** Trình duyệt coi dữ liệu trang chủ là mới trong 5 phút (không gọi lại ngay sau khi nhận từ server). */
export const HOME_STALE_TIME_MS = 5 * 60_000;
/** Server giữ sản phẩm, banner, voucher trong Data Cache của Next tối đa 60 giây. */
export const HOME_REVALIDATE_SECONDS = 60;
/** Cây danh mục ít đổi: giữ 5 phút. */
export const CATEGORIES_REVALIDATE_SECONDS = 300;

/** Số sản phẩm bán chạy lấy một lần, dùng cho "Danh mục nổi bật", "LuxBerry có gì HOT?" và tab "Toàn bộ". */
export const BEST_SELLER_POOL = 100;
/** Số sản phẩm lấy để chọn "Deal hot". */
export const DEAL_POOL = 60;
export const DEAL_LIMIT = 20;

export const homeQueryKeys = {
    /** Trùng khoá ở trang /products và mega menu (CategorySidebar). */
    categories: ["product-categories"] as const,
    bestSellers: ["home-best-sellers", BEST_SELLER_POOL] as const,
    /** Mọi vị trí banner (HERO, PROMO, BRAND, BESTSELLER); trùng khoá ở HeroBanners. */
    banners: ["content-banners"] as const,
    vouchers: ["public-vouchers"] as const,
    /** Phải trùng `SHOP_INFO_QUERY_KEY` (hooks/useShopInfo.ts); file đó là "use client" nên không import vào server. */
    shopInfo: ["shop-info"] as const,
    deals: ["home-hot-deals", DEAL_POOL] as const,
    newArrivals: ["home-new-arrivals", 20] as const,
    reviews: ["content-posts", "REVIEW"] as const,
};

export type CategoryTree = {
    categories: string[];
    subcategoriesByCategory: Record<string, string[]>;
    /** Slug của từng danh mục (`GET /products/categories`), để link tới `/collections/{slug}`. */
    collections?: CollectionSummary[];
};

/**
 * Link trang danh mục theo danh mục gốc / danh mục con (tên): `/collections/{slug}`; không có danh mục (hoặc chưa biết
 * slug) thì `/collections/all`. `sort` đi theo query.
 */
export function productsHref(
    filters: { category?: string; subcategory?: string; sort?: string },
    collections?: CollectionSummary[],
) {
    const slug =
        (filters.subcategory && collectionSlugOf(collections, filters.subcategory)) ||
        (filters.category && collectionSlugOf(collections, filters.category)) ||
        undefined;
    return collectionHref(slug, { sort: filters.sort });
}

/** Ảnh đại diện của sản phẩm (cùng thứ tự ưu tiên với ProductCard). */
export function productImage(product: Product): string | undefined {
    return (
        product.image ||
        product.image_url ||
        product.imageUrl ||
        (Array.isArray(product.images) ? product.images[0] : undefined) ||
        undefined
    );
}

/**
 * Bỏ các trường dài (mô tả, thành phần, cách dùng…) trước khi đưa sang trình duyệt: thẻ sản phẩm trang chủ chỉ cần
 * tên, giá, ảnh, danh mục và số liệu. Giảm đáng kể dữ liệu nhúng trong HTML.
 */
export function toHomeProduct(product: Product): Product {
    return {
        _id: product._id,
        id: product.id,
        slug: product.slug,
        name: product.name,
        brand: product.brand,
        price: product.price,
        sale_price: product.sale_price,
        original_price: product.original_price,
        originalPrice: product.originalPrice,
        image: product.image,
        image_url: product.image_url,
        images: Array.isArray(product.images) ? product.images.slice(0, 2) : undefined,
        category: product.category,
        subcategory: product.subcategory,
        volume: product.volume,
        rating: product.rating,
        review_count: product.review_count,
        soldCount: product.soldCount,
        stock: product.stock,
        // Giữ để thẻ hiện nhãn "Flash sale" và tự về giá thường khi đợt hết giờ (dữ liệu trang chủ được cache).
        flash_sale: product.flash_sale ?? null,
    };
}

export type SubcategoryGroup = {
    key: string;
    category: string;
    subcategory: string;
    href: string;
    /** Tổng lượt bán của các sản phẩm trong nhóm (trong số sản phẩm bán chạy đã lấy). */
    soldCount: number;
    /** Sản phẩm của nhóm, bán chạy nhất trước. */
    products: Product[];
    /** Ảnh sản phẩm bán chạy nhất của nhóm. */
    image?: string;
};

/**
 * Gom sản phẩm bán chạy theo danh mục con, xếp nhóm theo tổng lượt bán (bằng nhau thì nhóm nhiều sản phẩm hơn trước).
 * Có cây danh mục thì chỉ giữ cặp danh mục gốc / danh mục con có trong cây, để link không dẫn tới trang rỗng.
 */
export function rankSubcategories(products: Product[], tree?: CategoryTree | null): SubcategoryGroup[] {
    const allowed = tree?.categories.length ? tree.subcategoriesByCategory : null;
    const groups = new Map<string, SubcategoryGroup>();
    for (const product of products) {
        const category = product.category?.trim();
        const subcategory = product.subcategory?.trim();
        if (!category || !subcategory) continue;
        if (allowed && !allowed[category]?.includes(subcategory)) continue;
        const key = `${category}\u0000${subcategory}`;
        let group = groups.get(key);
        if (!group) {
            group = {
                key,
                category,
                subcategory,
                href: productsHref({ category, subcategory }, tree?.collections),
                soldCount: 0,
                products: [],
            };
            groups.set(key, group);
        }
        group.soldCount += Number(product.soldCount) || 0;
        group.products.push(product);
    }
    return Array.from(groups.values())
        .map((group) => {
            const sorted = group.products
                .map((product, index) => ({ product, index }))
                .sort(
                    (a, b) =>
                        (Number(b.product.soldCount) || 0) - (Number(a.product.soldCount) || 0) ||
                        a.index - b.index,
                )
                .map(({ product }) => product);
            return {
                ...group,
                products: sorted,
                image: sorted.map(productImage).find(Boolean),
            };
        })
        .sort((a, b) => b.soldCount - a.soldCount || b.products.length - a.products.length);
}

/**
 * Chọn "Deal hot": sản phẩm có giảm giá thật (giá gốc > giá bán), giảm nhiều nhất trước.
 *
 * PHƯƠNG ÁN TẠM: API được gọi với `sort=-discountPercent` theo hợp đồng, nhưng BFF/catalog bản cũ bỏ qua cách sắp
 * xếp này và trả theo thứ tự mặc định. Vì vậy trình duyệt luôn lọc lại sản phẩm `originalPrice > price` rồi sắp theo %
 * giảm. Khi BFF/catalog đã build lại, API trả đúng thứ tự nên bước sắp xếp này không đổi kết quả; khi đó có thể bỏ.
 */
export function pickHotDeals(products: Product[], limit = DEAL_LIMIT): Product[] {
    return products
        .map((product, index) => ({ product, index, percent: getDiscountPercent(product) }))
        .filter((entry) => entry.percent > 0)
        .sort((a, b) => b.percent - a.percent || a.index - b.index)
        .slice(0, limit)
        .map(({ product }) => product);
}

// ---------- Hàm tải phía trình duyệt (cùng dạng dữ liệu với bản server ở app/page.tsx) ----------

export async function fetchHomeBestSellers(): Promise<Product[]> {
    return (await fetchHomeProducts(BEST_SELLER_POOL, "-soldCount")).map(toHomeProduct);
}

export async function fetchHotDeals(): Promise<Product[]> {
    return pickHotDeals(await fetchHomeProducts(DEAL_POOL, "-discountPercent")).map(toHomeProduct);
}
