import type { Pagination } from "./api";
import type { FlashInfo } from "./flashSale";

export interface Product {
    _id?: string;
    id?: string;
    name: string;
    slug?: string;
    sku?: string;
    product_name_vn?: string;
    product_name_en?: string;
    brand?: string;
    price?: number;
    sale_price?: number;
    original_price?: number | null;
    discount_percent?: number;
    image?: string;
    image_url?: string;
    imageUrl?: string;
    thumbnail?: string;
    thumb?: string;
    images?: string[];
    variants?: ProductVariant[];
    category?: string;
    categories?: string[];
    subcategory?: string;
    category_level_1?: string;
    category_level_2?: string;
    category_level_3?: string;
    category_level_4?: string;
    benefits?: string;
    product_type?: string;
    description?: string;
    shortDescription?: string;
    detailDescription?: string;
    specs?: string;
    ingredients?: string;
    directions?: string;
    usage_instructions?: string;
    usageInstructions?: string;
    skin_type?: string;
    volume?: string;
    origin?: string;
    rating?: number;
    review_count?: number;
    qa_count?: number;
    stock?: number;
    soldCount?: number;
    isActive?: boolean;
    discount?: number;
    originalPrice?: number | null;
    oldPrice?: number | null;
    visualKicker?: string;
    visualHeadline?: string;
    visualVolume?: string;
    /**
     * Thông tin flash sale khi sản phẩm thuộc đợt đang chạy (null nếu không). Khi dòng còn suất, backend đã đặt
     * `sale_price` = giá flash; hết giờ theo đồng hồ đã chỉnh lệch thì giao diện tự về giá thường (lib/flashSale.ts).
     */
    flash_sale?: FlashInfo | null;
}

export interface ProductVariant {
    product_id?: string;
    variant_id?: string;
    variant_title?: string;
    option1?: string;
    option2?: string;
    option3?: string;
    sale_price?: number;
    original_price?: number;
    available?: boolean;
    inventory_quantity?: number;
    sku?: string;
    image_url?: string;
    product_url?: string;
}

export interface ProductListResult {
    items: Product[];
    pagination: Pagination;
}

export interface ProductQuery {
    page?: number;
    limit?: number;
    search?: string;
    category?: string;
    subcategory?: string;
    brand?: string;
    /** Nhiều thương hiệu (sản phẩm thuộc một trong các thương hiệu): gửi `?brands=A&brands=B`. */
    brands?: string[];
    skin_type?: string;
    minPrice?: number;
    maxPrice?: number;
    sort?: string;
    includeInactive?: boolean;
    inStock?: boolean;
}

/** Một lựa chọn của bộ lọc công khai kèm số sản phẩm đang bán (`GET /products/filters`). */
export interface ProductFilterOption {
    name: string;
    count: number;
}

/** Giá bán thấp nhất, cao nhất của sản phẩm đang bán (đồng). */
export interface ProductPriceRange {
    min: number;
    max: number;
}

export interface ProductFilters {
    brands: ProductFilterOption[];
    skinTypes: ProductFilterOption[];
    /** null khi API chưa trả khoảng giá (BFF cũ) hoặc chưa có sản phẩm nào. */
    priceRange: ProductPriceRange | null;
}
