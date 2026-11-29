import { PRODUCT_PAGE_SIZES } from "../../services/productService";

// Trạng thái bộ lọc trang /collections/{slug}: URL là nguồn duy nhất (chia sẻ link, nút Back của trình duyệt dùng được).
// Danh mục nằm ở đường dẫn (`/collections/ma-hong`); thương hiệu, giá, loại da, sắp xếp, trang và từ khoá (`?q=`) ở query.

export interface CatalogFilters {
    search: string;
    /** Tên danh mục cấp 2 đang xem; lấy từ breadcrumb của trang danh mục, không nằm trên query. */
    category: string;
    /** Tên danh mục cấp 3 hoặc loại cấp 4 đang xem; như `category`. */
    subcategory: string;
    /** `?brands=A&brands=B`; link cũ `?brand=A` vẫn đọc được. */
    brands: string[];
    skinType: string;
    sort: string;
    page: number;
    limit: number;
    minPrice?: number;
    maxPrice?: number;
}

export const DEFAULT_SORT = "-soldCount";

/** Bốn cách sắp xếp trên thanh công cụ. */
export const SORT_OPTIONS = [
    { value: "-soldCount", label: "Bán chạy" },
    { value: "-createdAt", label: "Mới nhất" },
    { value: "price", label: "Giá thấp → cao" },
    { value: "-price", label: "Giá cao → thấp" },
] as const;

// Nhận thêm các cách sắp xếp backend có (link "Deal hot" dùng -discountPercent) dù không có nút riêng.
const ALLOWED_SORTS = new Set<string>([
    ...SORT_OPTIONS.map((option) => option.value),
    "-discountPercent",
    "-rating",
]);

/** Khoảng giá chọn nhanh (đồng); `max` không có nghĩa là không giới hạn trên. */
export const PRICE_PRESETS: Array<{ label: string; min: number; max?: number }> = [
    { label: "0 – 500.000đ", min: 0, max: 500_000 },
    { label: "500.000đ – 1.000.000đ", min: 500_000, max: 1_000_000 },
    { label: "Trên 1.000.000đ", min: 1_000_000 },
];

const toPositiveInt = (value: string | null) => {
    if (value === null || value.trim() === "") return undefined;
    const numeric = Number(value);
    return Number.isFinite(numeric) && numeric >= 0 ? Math.floor(numeric) : undefined;
};

type ReadableParams = Pick<URLSearchParams, "get" | "getAll">;

export function parseCatalogParams(params: ReadableParams): CatalogFilters {
    const brands = [...params.getAll("brands"), ...params.getAll("brand")]
        .flatMap((value) => value.split(","))
        .map((value) => value.trim())
        .filter(Boolean);
    const sort = params.get("sort") || "";
    const limit = Number(params.get("limit"));
    const page = Number(params.get("page"));
    let minPrice = toPositiveInt(params.get("minPrice"));
    let maxPrice = toPositiveInt(params.get("maxPrice"));
    if (maxPrice === 0) maxPrice = undefined;
    if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
        [minPrice, maxPrice] = [maxPrice, minPrice];
    }

    return {
        search: (params.get("search") || params.get("q") || "").trim(),
        category: params.get("category") || "",
        subcategory: params.get("subcategory") || "",
        brands: Array.from(new Set(brands)),
        skinType: params.get("skin_type") || "",
        sort: ALLOWED_SORTS.has(sort) ? sort : DEFAULT_SORT,
        page: Number.isInteger(page) && page > 0 ? page : 1,
        limit: (PRODUCT_PAGE_SIZES as readonly number[]).includes(limit) ? limit : PRODUCT_PAGE_SIZES[0],
        minPrice: minPrice || undefined,
        maxPrice,
    };
}

/**
 * Dựng lại query string theo thứ tự cố định; bỏ giá trị mặc định cho URL gọn. Không ghi danh mục: danh mục là phần
 * `/collections/{slug}` của đường dẫn.
 */
export function buildCatalogSearch(filters: CatalogFilters): string {
    const params = new URLSearchParams();
    if (filters.search) params.set("q", filters.search);
    filters.brands.forEach((brand) => params.append("brands", brand));
    if (filters.skinType) params.set("skin_type", filters.skinType);
    if (filters.minPrice) params.set("minPrice", String(filters.minPrice));
    if (filters.maxPrice) params.set("maxPrice", String(filters.maxPrice));
    if (filters.sort && filters.sort !== DEFAULT_SORT) params.set("sort", filters.sort);
    if (filters.limit !== PRODUCT_PAGE_SIZES[0]) params.set("limit", String(filters.limit));
    if (filters.page > 1) params.set("page", String(filters.page));
    return params.toString();
}

/** Số nhóm lọc đang chọn (nút "Lọc (n)" trên mobile); không tính từ khoá tìm kiếm và sắp xếp. */
export function countActiveFilters(filters: CatalogFilters): number {
    return (
        (filters.category ? 1 : 0) +
        (filters.subcategory ? 1 : 0) +
        filters.brands.length +
        (filters.skinType ? 1 : 0) +
        (filters.minPrice || filters.maxPrice ? 1 : 0)
    );
}

/** Bỏ dấu tiếng Việt, viết thường để tìm "lo-real" ra "L'Oréal", "duong" ra "Dưỡng". */
export const foldVietnamese = (value: string) =>
    value
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .replace(/đ/g, "d")
        .replace(/Đ/g, "D")
        .toLowerCase()
        .trim();

/** Tiền đồng kiểu "500.000đ" (giống nhãn khoảng giá). */
export const formatVnd = (value: number) => `${value.toLocaleString("vi-VN")}đ`;

export function describePrice(minPrice?: number, maxPrice?: number): string {
    if (minPrice && maxPrice) return `${formatVnd(minPrice)} – ${formatVnd(maxPrice)}`;
    if (maxPrice) return `Dưới ${formatVnd(maxPrice)}`;
    if (minPrice) return `Trên ${formatVnd(minPrice)}`;
    return "";
}
