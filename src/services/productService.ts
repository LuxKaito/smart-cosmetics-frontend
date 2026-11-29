import { apiRequest } from "../lib/apiClient";
import type { CollectionSummary } from "../lib/catalogLinks";
import { API_PREFIX, SERVER_API_PREFIX, serverApiHeaders } from "../lib/config";
import { normalizeFlashInfo } from "../lib/flashSale";
import { getOriginalPrice, getSalePrice } from "../lib/pricing";
import type {
    Product,
    ProductFilterOption,
    ProductFilters,
    ProductListResult,
    ProductPriceRange,
    ProductQuery,
    ProductVariant,
} from "../types/product";

/** Số sản phẩm mỗi trang người dùng chọn được ở trang danh sách; backend cho tối đa 100. */
export const PRODUCT_PAGE_SIZES = [20, 40, 60] as const;
const PRODUCT_PAGE_SIZE_MAX = 60;
/** Backend nhận tối đa 50 thương hiệu một lần lọc (`PRODUCT_BRANDS_MAX`). */
const PRODUCT_BRANDS_MAX = 50;

const normalizeSearchText = (value: unknown) =>
    String(value ?? "")
        .trim()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();

const extractMetaFromDescription = (
    description: unknown,
    labels: string[],
): string => {
    const normalizedLabels = labels.map((label) => normalizeSearchText(label));
    const lines = String(description ?? "")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);

    for (const line of lines) {
        const separator = line.indexOf(":");
        if (separator < 0) continue;

        const key = normalizeSearchText(line.slice(0, separator));
        const value = line.slice(separator + 1).trim();

        if (value && normalizedLabels.includes(key)) {
            return value;
        }
    }

    return "";
};

const toOptionalMoney = (value: unknown): number | undefined => {
    if (value === undefined || value === null || value === "") return undefined;
    const numeric = Number(value);
    return Number.isFinite(numeric) ? numeric : undefined;
};

/** Mã biến thể luôn là chuỗi (so sánh với `?variant=`), `flash_sale` của biến thể qua cùng bộ chuẩn hoá. */
const normalizeVariant = (variant: ProductVariant): ProductVariant => ({
    ...variant,
    variant_id:
        variant?.variant_id === undefined || variant?.variant_id === null ? undefined : String(variant.variant_id),
    flash_sale: normalizeFlashInfo(variant?.flash_sale),
});

export const normalizeProduct = (item: Product | null): Product | null => {
    if (!item || typeof item !== "object") return item;
    const source = item as Product & {
        sale_price?: number | null;
        salePrice?: number | null;
        original_price?: number | null;
        image_url?: string;
        product_name_vn?: string;
        product_name_en?: string;
    };
    const salePrice = getSalePrice(source);
    const originalPrice = getOriginalPrice(source, salePrice);
    const normalizedName =
        item.name || source.product_name_vn || source.product_name_en || "";
    const resolvedOrigin =
        String(item.origin || source.origin || "").trim() ||
        extractMetaFromDescription(item.description, ["origin", "xuat xu"]);
    const resolvedVolume =
        String(item.volume || source.volume || "").trim() ||
        extractMetaFromDescription(item.description, ["volume", "dung tich"]);

    return {
        ...item,
        name: normalizedName,
        price: salePrice,
        sale_price: salePrice,
        original_price: originalPrice,
        originalPrice,
        oldPrice: originalPrice,
        imageUrl: item.imageUrl || source.image_url || item.image,
        image_url: source.image_url || item.image_url || item.image || "",
        brand: item.brand || source.brand || "",
        origin: resolvedOrigin,
        volume: resolvedVolume,
        skin_type: item.skin_type || source.skin_type || "",
        category:
            item.category ||
            item.category_level_2 ||
            item.category_level_1 ||
            "",
        subcategory:
            item.subcategory ||
            item.product_type ||
            item.benefits ||
            "",
        usageInstructions:
            item.usageInstructions || item.usage_instructions || "",
        image:
            item.image ||
            source.image_url ||
            (Array.isArray(item.images) ? item.images[0] : "/placeholder.png"),
        // Số trong `flash_sale` có thể là chuỗi; thiếu mốc giờ / giá thì bỏ hẳn để giao diện không hiện giá flash sai.
        flash_sale: normalizeFlashInfo(item.flash_sale),
        default_variant_id:
            item.default_variant_id === undefined || item.default_variant_id === null || item.default_variant_id === ""
                ? null
                : String(item.default_variant_id),
        price_min: toOptionalMoney(item.price_min),
        price_max: toOptionalMoney(item.price_max),
        variants: Array.isArray(item.variants) ? item.variants.map(normalizeVariant) : item.variants,
    };
};

const normalizeList = (
    data: { items?: Product[] } | Product[] | null,
): Product[] => {
    const items = Array.isArray((data as { items?: Product[] })?.items)
        ? (data as { items?: Product[] }).items
        : Array.isArray(data)
          ? data
          : [];
    return (items || []).map((item) => normalizeProduct(item) as Product);
};

export async function fetchHomeProducts(
    limit = 18,
    sort?: string,
): Promise<Product[]> {
    const data = await apiRequest<{ items?: Product[] } | Product[]>({
        url: "/products",
        params: { limit, inStock: true, sort },
    });
    return normalizeList(data).filter(isAvailableProduct);
}

export async function fetchProducts(
    query: ProductQuery = {},
): Promise<ProductListResult> {
    const safeQuery: ProductQuery = {
        page:
            Number.isFinite(query.page) && (query.page as number) > 0
                ? query.page
                : 1,
        limit:
            Number.isFinite(query.limit) && (query.limit as number) > 0
                ? Math.min(query.limit as number, PRODUCT_PAGE_SIZE_MAX)
                : 20,
        sort: query.sort || undefined,
        search: query.search?.trim() || undefined,
        collection: query.collection?.trim() || undefined,
        category: query.category?.trim() || undefined,
        subcategory: query.subcategory?.trim() || undefined,
        brand: query.brand?.trim() || undefined,
        brands: Array.from(
            new Set((query.brands || []).map((brand) => brand.trim()).filter(Boolean)),
        ).slice(0, PRODUCT_BRANDS_MAX),
        skin_type: query.skin_type?.trim() || undefined,
        minPrice:
            Number.isFinite(query.minPrice) && (query.minPrice as number) >= 0
                ? query.minPrice
                : undefined,
        maxPrice:
            Number.isFinite(query.maxPrice) && (query.maxPrice as number) > 0
                ? query.maxPrice
                : undefined,
        inStock: query.inStock === true ? true : undefined,
    };

    if (
        typeof safeQuery.minPrice === "number" &&
        typeof safeQuery.maxPrice === "number" &&
        safeQuery.minPrice > safeQuery.maxPrice
    ) {
        const temp = safeQuery.minPrice;
        safeQuery.minPrice = safeQuery.maxPrice;
        safeQuery.maxPrice = temp;
    }

    // URLSearchParams để mảng thành `brands=A&brands=B` (axios mặc định viết `brands[]=`, backend không nhận).
    const params = new URLSearchParams();
    Object.entries(safeQuery).forEach(([key, value]) => {
        if (Array.isArray(value)) {
            value.forEach((item) => params.append(key, String(item)));
        } else if (value !== undefined && value !== null && value !== "") {
            params.set(key, String(value));
        }
    });

    const data = await apiRequest<ProductListResult>({
        url: "/products",
        params,
    });

    return {
        items: normalizeList(data).filter((product) =>
            safeQuery.inStock ? isAvailableProduct(product) : true,
        ),
        pagination: data.pagination || {
            page: 1,
            limit: safeQuery?.limit || 20,
            total: 0,
            pages: 1,
        },
    };
}

function isAvailableProduct(product: Product) {
    if (product.stock === undefined || product.stock === null) return true;
    const stock = Number(product.stock);
    return !Number.isFinite(stock) || stock > 0;
}

export async function fetchProductById(id: string): Promise<Product> {
    const data = await apiRequest<{ product: Product }>({
        url: `/products/${id}`,
    });
    const product = data?.product || (data as unknown as Product);
    return (normalizeProduct(product) || product) as Product;
}

/** Cây danh mục cho menu và bộ lọc: cấp 2 → cấp 3 → loại sản phẩm (cấp 4). */
export interface ProductCategoryTree {
    categories: string[];
    subcategoriesByCategory: Record<string, string[]>;
    /** Danh mục cấp 2 → danh mục cấp 3 → các loại cấp 4. Lọc theo loại: gửi tên loại ở tham số `subcategory`. */
    typesBySubcategory: Record<string, Record<string, string[]>>;
    /** Mọi trang danh mục cấp 2–4 kèm slug: đổi tên danh mục trong menu, bộ lọc thành link `/collections/{slug}`. */
    collections: CollectionSummary[];
}

const toCollections = (value: unknown): CollectionSummary[] =>
    Array.isArray(value)
        ? value
              .map((item) => ({
                  slug: String(item?.slug ?? "").trim(),
                  name: String(item?.name ?? "").trim(),
                  level: Number(item?.level ?? 0),
                  parent_slug: item?.parent_slug ? String(item.parent_slug) : null,
              }))
              .filter((item) => item.slug && item.name)
        : [];

const toCategoryTree = (data: Partial<ProductCategoryTree> | null | undefined): ProductCategoryTree => ({
    categories: data?.categories || [],
    subcategoriesByCategory: data?.subcategoriesByCategory || {},
    typesBySubcategory: data?.typesBySubcategory || {},
    collections: toCollections(data?.collections),
});

/**
 * Danh mục cấp 3 chứa giá trị `subcategory` đang lọc (cấp 3 thì chính nó, cấp 4 thì danh mục cha của loại đó) và
 * loại cấp 4 đang chọn nếu có. Dùng cho breadcrumb và để mở đúng nhánh của bộ lọc.
 */
export function locateSubcategory(
    tree: Pick<ProductCategoryTree, "subcategoriesByCategory" | "typesBySubcategory">,
    category: string,
    subcategory: string,
): { subcategory: string; type: string } {
    if (!category || !subcategory) return { subcategory, type: "" };
    if ((tree.subcategoriesByCategory[category] || []).includes(subcategory)) {
        return { subcategory, type: "" };
    }
    const parent = Object.entries(tree.typesBySubcategory[category] || {}).find(([, types]) =>
        types.includes(subcategory),
    );
    return parent ? { subcategory: parent[0], type: subcategory } : { subcategory, type: "" };
}

export async function fetchProductCategories(): Promise<ProductCategoryTree> {
    try {
        const data = await apiRequest<Partial<ProductCategoryTree>>({
            url: "/products/categories",
        });
        return toCategoryTree(data);
    } catch {
        const { items } = await fetchProducts({ page: 1, limit: 20 });
        const categorySet = new Set<string>();
        items.forEach((item) => {
            if (Array.isArray(item.categories)) {
                item.categories.forEach(
                    (category) => category && categorySet.add(category),
                );
            } else if (item.category) {
                categorySet.add(item.category);
            }
        });
        return {
            categories: Array.from(categorySet),
            subcategoriesByCategory: {},
            typesBySubcategory: {},
            collections: [],
        };
    }
}

const toFilterOptions = (value: unknown): ProductFilterOption[] =>
    Array.isArray(value)
        ? value
              .map((item) => ({
                  name: String(item?.name ?? "").trim(),
                  count: Number(item?.count ?? 0),
              }))
              .filter((item) => item.name && item.count > 0)
        : [];

const toPriceRange = (value: unknown): ProductPriceRange | null => {
    const raw = value as Partial<ProductPriceRange> | null | undefined;
    const min = Number(raw?.min);
    const max = Number(raw?.max);
    if (!Number.isFinite(min) || !Number.isFinite(max) || min < 0 || max <= 0 || max < min) {
        return null;
    }
    return { min, max };
};

/**
 * Thương hiệu, loại da kèm số sản phẩm đang bán và khoảng giá thật cho bộ lọc trang sản phẩm. Lỗi thì ném ra để
 * TanStack Query thử lại và không lưu kết quả rỗng vào cache; trang dùng `?? []` nên khối lọc tự ẩn khi chưa có dữ liệu.
 */
export async function fetchProductFilters(): Promise<ProductFilters> {
    const data = await apiRequest<Partial<ProductFilters>>({
        url: "/products/filters",
    });
    return {
        brands: toFilterOptions(data?.brands),
        skinTypes: toFilterOptions(data?.skinTypes),
        priceRange: toPriceRange(data?.priceRange),
    };
}

// ---------- Gọi bằng fetch: dùng được ở server component (trang chi tiết sản phẩm) ----------

const REQUEST_TIMEOUT_MS = 8000;

// Server component gọi BFF qua địa chỉ nội bộ (Docker: http://bff:3300), trình duyệt gọi địa chỉ công khai.
const fetchPrefix = () =>
    typeof window === "undefined" ? SERVER_API_PREFIX : API_PREFIX;

/** Lỗi khi gọi API sản phẩm bằng fetch; `status` là mã HTTP (không có khi mất kết nối, hết thời gian chờ). */
export class ProductRequestError extends Error {
    status?: number;

    constructor(message: string, status?: number) {
        super(message);
        this.name = "ProductRequestError";
        this.status = status;
    }
}

/**
 * `revalidate` (giây): cho phép server giữ kết quả trong Data Cache của Next (trang chủ, danh mục). Không truyền thì
 * gọi thẳng mỗi lần (trang chi tiết: giá, tồn kho phải mới).
 */
async function getProductJson(
    path: string,
    params?: URLSearchParams,
    revalidate?: number,
): Promise<unknown> {
    const suffix = params && params.toString() ? `?${params.toString()}` : "";
    let response: Response;
    try {
        response = await fetch(`${fetchPrefix()}${path}${suffix}`, {
            headers: { Accept: "application/json", ...serverApiHeaders() },
            ...(revalidate !== undefined
                ? { next: { revalidate } }
                : // Giá, tồn kho đổi liên tục: không qua cache của Next.
                  { cache: "no-store" as const }),
            signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });
    } catch {
        throw new ProductRequestError("Không kết nối được máy chủ sản phẩm.");
    }
    if (!response.ok) {
        throw new ProductRequestError(`Không tải được sản phẩm (${response.status}).`, response.status);
    }
    const body = (await response.json().catch(() => null)) as { success?: boolean; data?: unknown } | null;
    if (!body || body.success === false) {
        throw new ProductRequestError("Phản hồi sản phẩm không hợp lệ.", response.status);
    }
    return body.data;
}

/** Chi tiết một sản phẩm; null khi không có (404). Lỗi khác ném `ProductRequestError`. */
export async function requestProductDetail(id: string): Promise<Product | null> {
    try {
        const data = (await getProductJson(`/products/${encodeURIComponent(id)}`)) as { product?: Product } | null;
        const product = data?.product;
        return product ? (normalizeProduct(product) as Product) : null;
    } catch (error) {
        if (error instanceof ProductRequestError && error.status === 404) return null;
        throw error;
    }
}

/** Danh sách sản phẩm còn hàng theo danh mục / thương hiệu (khối "Sản phẩm liên quan", trang chủ). */
export async function requestProductList(query: {
    category?: string;
    brand?: string;
    limit?: number;
    sort?: string;
    /** Giây giữ kết quả trong Data Cache của Next; không truyền thì không cache. */
    revalidate?: number;
}): Promise<Product[]> {
    const params = new URLSearchParams({ inStock: "true", limit: String(query.limit ?? 12) });
    if (query.category) params.set("category", query.category);
    if (query.brand) params.set("brand", query.brand);
    if (query.sort) params.set("sort", query.sort);
    const data = await getProductJson("/products", params, query.revalidate);
    return normalizeList(data as { items?: Product[] } | null).filter(isAvailableProduct);
}

/**
 * Cây danh mục (`GET /products/categories`) gọi bằng fetch cho server component; cùng dạng với
 * `fetchProductCategories` để dùng chung khoá React Query `["product-categories"]`. Lỗi thì ném `ProductRequestError`.
 */
export async function requestProductCategories(revalidate?: number): Promise<ProductCategoryTree> {
    const data = (await getProductJson("/products/categories", undefined, revalidate)) as Partial<ProductCategoryTree> | null;
    return toCategoryTree(data);
}

/** Một mục của breadcrumb / danh mục con trên trang danh mục. */
export interface CollectionLink {
    name: string;
    slug: string;
}

/** `GET /products/collections/{slug}`: tiêu đề, breadcrumb (cấp 2 → chính nó) và danh mục con của trang danh mục. */
export interface CollectionPage {
    slug: string;
    name: string;
    /** 0 với `all` (tất cả sản phẩm). */
    level: number;
    breadcrumb: CollectionLink[];
    children: CollectionLink[];
    /**
     * Tối đa 8 loại sản phẩm bán chạy nhất trong danh mục (loại cấp 4, hoặc danh mục cấp 3 không chia loại), chỉ tính
     * hàng còn bán, bỏ dụng cụ / phụ kiện. BFF cũ chưa có trường này thì rỗng.
     */
    popular_types: CollectionLink[];
}

const toCollectionLinks = (value: unknown): CollectionLink[] =>
    Array.isArray(value)
        ? value
              .map((item) => ({ name: String(item?.name ?? "").trim(), slug: String(item?.slug ?? "").trim() }))
              .filter((item) => item.name && item.slug)
        : [];

/**
 * Trang danh mục theo slug (server component); null khi không có danh mục đó (404). Lỗi khác ném `ProductRequestError`.
 * Không cache: sau khi đổi slug, trang mới phải mở được ngay.
 */
export async function requestCollection(slug: string): Promise<CollectionPage | null> {
    try {
        const data = (await getProductJson(`/products/collections/${encodeURIComponent(slug)}`)) as Partial<CollectionPage> | null;
        if (!data?.slug) return null;
        return {
            slug: String(data.slug),
            name: String(data.name ?? ""),
            level: Number(data.level ?? 0),
            breadcrumb: toCollectionLinks(data.breadcrumb),
            children: toCollectionLinks(data.children),
            popular_types: toCollectionLinks(data.popular_types),
        };
    } catch (error) {
        if (error instanceof ProductRequestError && error.status === 404) return null;
        throw error;
    }
}
