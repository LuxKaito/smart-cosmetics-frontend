export interface CartItem {
    productId: string;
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
