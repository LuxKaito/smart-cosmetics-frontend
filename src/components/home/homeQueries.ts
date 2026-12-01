// Khoá React Query, hàm tải và hàm xử lý dữ liệu dùng chung cho trang chủ. Không có "use client": `app/page.tsx`
// (server) dùng cùng khoá để tải trước rồi chuyển sang trình duyệt bằng HydrationBoundary.
import { collectionHref, collectionSlugOf, type CollectionSummary } from "../../lib/catalogLinks";
import { hotBrandHref, hotLinkTarget } from "../../lib/content/homeBannerLinks";
import { getDiscountPercent } from "../../lib/pricing";
import { fetchHomeProducts, fetchProducts } from "../../services/productService";
import type { Product } from "../../types/product";
import type { ShopFeaturedCategory } from "../../types/settings";

/** Trình duyệt coi dữ liệu trang chủ là mới trong 5 phút (không gọi lại ngay sau khi nhận từ server). */
export const HOME_STALE_TIME_MS = 5 * 60_000;
/** Server giữ sản phẩm, banner, voucher trong Data Cache của Next tối đa 60 giây. */
export const HOME_REVALIDATE_SECONDS = 60;
/** Cây danh mục ít đổi: giữ 5 phút. */
export const CATEGORIES_REVALIDATE_SECONDS = 300;

/** Số sản phẩm bán chạy lấy một lần, dùng cho "Danh mục nổi bật", "LuxBerry có gì HOT?" và tab "Toàn bộ". */
export const BEST_SELLER_POOL = 100;
const HOT_FALLBACK_PAGE_SIZE = 50;
/** Số sản phẩm lấy để chọn "Deal hot". */
export const DEAL_POOL = 60;
export const DEAL_LIMIT = 20;

export const homeQueryKeys = {
    /** Trùng khoá ở trang /products và mega menu (CategorySidebar). */
    categories: ["product-categories"] as const,
    bestSellers: ["home-best-sellers", BEST_SELLER_POOL] as const,
    /** Mọi vị trí banner (HERO, PROMO, HOT, BESTSELLER, BRAND); trùng khoá ở HeroBanners. */
    banners: ["content-banners"] as const,
    vouchers: ["public-vouchers"] as const,
    /** Phải trùng `SHOP_INFO_QUERY_KEY` (hooks/useShopInfo.ts); file đó là "use client" nên không import vào server. */
    shopInfo: ["shop-info"] as const,
    deals: ["home-hot-deals", DEAL_POOL] as const,
    newArrivals: ["home-new-arrivals", 20] as const,
    /** "Góc làm đẹp": bài ghim + bài review mới nhất. Nằm dưới tiền tố `content-posts` để `revalidateContent` làm mới. */
    editorial: ["content-posts", "home-editorial"] as const,
    /** 2 sản phẩm bán chạy nhất của danh mục `slug` / thương hiệu `brand` cho thẻ HOT do admin đặt. */
    hotCollectionProducts: (slug: string) => ["home-hot-collection", slug, PRODUCTS_PER_HOT_GROUP] as const,
    hotBrandProducts: (brand: string) => ["home-hot-brand", brand, PRODUCTS_PER_HOT_GROUP] as const,
    hotFallbackProducts: ["home-hot-fallback", BEST_SELLER_POOL, HOT_FALLBACK_PAGE_SIZE] as const,
};

/** Tối đa bảy trang, mỗi trang có hai nhóm. Ô HOT của catalog (banner-slots.ts) giữ tối đa HOT_MAX_GROUPS thẻ. */
export const HOT_GROUPS_PER_PAGE = 2;
export const HOT_MAX_GROUPS = 7 * HOT_GROUPS_PER_PAGE;
export const PRODUCTS_PER_HOT_GROUP = 2;

/** Slug trong liên kết `/collections/{slug}` của thẻ HOT (bỏ query / hash); không đúng dạng thì null. */
export function collectionSlugFromHref(href: string | undefined | null): string | null {
    const match = /^\/collections\/([^/?#]+)/.exec(href?.trim() ?? "");
    if (!match) return null;
    try {
        return decodeURIComponent(match[1]);
    } catch {
        return null;
    }
}

/** Một nhóm của "LuxBerry có gì HOT?": nhóm tự động (danh mục con bán chạy) hoặc thẻ admin đặt (banner HOT). */
export type HotGroup = {
    key: string;
    /** Tiêu đề banner hoặc tên danh mục nếu nhóm được chọn tự động. */
    title: string;
    href: string;
    /** Ảnh banner do admin tải lên. */
    image?: string;
    /** Thẻ thương hiệu (liên kết `/collections/all?brands=…`): sản phẩm tải theo thương hiệu. */
    brand?: string;
    /** Slug danh mục của nhóm (để bỏ nhóm tự động trùng danh mục với thẻ admin). */
    slug: string | null;
    /** Thẻ admin: slug để tải sản phẩm; nhóm tự động: sản phẩm có sẵn. */
    products: Product[];
};

type HotBannerSource = { id: string; imageUrl: string; linkUrl: string; title: string };

/**
 * Thẻ HOT do quản trị đặt, theo thứ tự ô, dùng tiêu đề banner. Liên kết danh mục: chỉ dựng khi danh mục còn trong cây
 * (chưa có cây thì bỏ qua); liên kết thương hiệu (`/collections/all?brands=…`): nhóm thương hiệu, không cần cây.
 * Trùng danh mục / thương hiệu thì giữ thẻ đứng trước.
 */
export function bannerHotGroups(banners: HotBannerSource[], collections: CollectionSummary[] | undefined): HotGroup[] {
    const bySlug = new Map((collections ?? []).map((item) => [item.slug, item]));
    const seen = new Set<string>();
    const groups: HotGroup[] = [];
    for (const banner of banners) {
        const target = hotLinkTarget(banner.linkUrl);
        if (!target) continue;
        if (target.kind === "brand") {
            const key = `brand:${target.brand.toLocaleLowerCase("vi")}`;
            if (seen.has(key)) continue;
            seen.add(key);
            groups.push({
                key: `banner-${banner.id}`,
                title: banner.title.trim() || target.brand,
                href: hotBrandHref(target.brand),
                image: banner.imageUrl,
                brand: target.brand,
                slug: null,
                products: [],
            });
            continue;
        }
        const collection = bySlug.get(target.slug);
        const key = `collection:${target.slug}`;
        if (!collection || seen.has(key)) continue;
        seen.add(key);
        groups.push({
            key: `banner-${banner.id}`,
            title: banner.title.trim() || collection.name,
            href: collectionHref(target.slug),
            image: banner.imageUrl,
            slug: target.slug,
            products: [],
        });
    }
    return groups;
}

/** Nhóm tự động từ `rankSubcategories` (chỉ nhóm có đủ 2 sản phẩm để hai thẻ trong nhóm luôn cân nhau). */
export function autoHotGroups(groups: SubcategoryGroup[]): HotGroup[] {
    return groups
        .filter((group) => group.products.length >= PRODUCTS_PER_HOT_GROUP)
        .map((group) => ({
            key: group.key,
            title: group.subcategory,
            href: group.href,
            slug: collectionSlugFromHref(group.href),
            products: group.products.slice(0, PRODUCTS_PER_HOT_GROUP),
        }));
}

/** Thẻ admin đứng trước, nhóm tự động lấp phần còn lại (bỏ nhóm trùng danh mục với thẻ admin), tổng ≤ `limit`. */
export function mergeHotGroups(bannerGroups: HotGroup[], autoGroups: HotGroup[], limit = HOT_MAX_GROUPS): HotGroup[] {
    const taken = new Set(bannerGroups.map((group) => group.slug).filter(Boolean));
    const rest = autoGroups.filter((group) => !group.slug || !taken.has(group.slug));
    return [...bannerGroups, ...rest].slice(0, limit);
}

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

/** Danh mục do admin chọn, hoặc tối đa 8 danh mục tự chọn theo lượt bán. */
export function selectFeaturedCategories(
    curated: ShopFeaturedCategory[] | undefined,
    ranked: SubcategoryGroup[],
    tree?: CategoryTree,
) {
    if (curated?.length) {
        return curated.map(({ label, icon_url, collection }) => ({
            label,
            image: icon_url ?? undefined,
            href: collectionHref(collection),
        }));
    }

    if (ranked.length) {
        return ranked.slice(0, 8).map(({ subcategory, image, href }) => ({ label: subcategory, image, href }));
    }

    return (tree?.categories ?? []).slice(0, 8).map((category) => ({
        label: category,
        href: productsHref({ category }, tree?.collections),
    }));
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

/** Tải thêm sản phẩm khi các nhóm từ danh sách bán chạy ban đầu chưa đủ cho mục HOT. */
export async function fetchHotFallbackProducts(): Promise<Product[]> {
    const { items } = await fetchProducts({
        page: Math.floor(BEST_SELLER_POOL / HOT_FALLBACK_PAGE_SIZE) + 1,
        limit: HOT_FALLBACK_PAGE_SIZE,
        sort: "-soldCount",
        inStock: true,
    });
    return items.map(toHomeProduct);
}

export async function fetchHotDeals(): Promise<Product[]> {
    return pickHotDeals(await fetchHomeProducts(DEAL_POOL, "-discountPercent")).map(toHomeProduct);
}
