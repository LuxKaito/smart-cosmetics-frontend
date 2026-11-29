export interface CartItem {
    productId: string;
    /**
     * Biến thể của dòng (`selectedVariant.variant_id`); null / thiếu ở giỏ cũ hoặc sản phẩm một biến thể. Một dòng giỏ
     * xác định bằng `productId` + `variantId` (cùng sản phẩm, hai biến thể = hai dòng).
     */
    variantId?: string | null;
    /** Tên biến thể để hiện "{nhãn}: …" ("Dung tích: 50ml"). */
    variantTitle?: string | null;
    /** Nhãn phân loại của sản phẩm (`selectedVariant.variant_label`); null = "Phân loại". */
    variantLabel?: string | null;
    /** Slug trang sản phẩm (`/products/{slug}`); thiếu thì link dùng mã SP và trang tự chuyển hướng. */
    slug?: string;
    name: string;
    price: number;
    originalPrice?: number | null;
    image?: string;
    quantity: number;
    brand?: string;
    lineTotal?: number;
    lineOriginalTotal?: number;
    lineDiscount?: number;
    stock?: number;
    /** Dòng đang hưởng giá flash sale (máy chủ quyết; chỉ dùng để hiện nhãn). */
    isFlashSale?: boolean;
    /** Giới hạn mua giá flash mỗi đơn khi sản phẩm đang có flash sale còn suất (`flash_sale_limit`); null nếu không. */
    flashSaleLimit?: number | null;
}

export interface CartResponse {
    items: CartItem[];
}
