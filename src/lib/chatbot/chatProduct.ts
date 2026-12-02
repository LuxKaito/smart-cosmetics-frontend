// Thẻ sản phẩm của chatbot -> kiểu Product của cửa hàng, để khung chat dùng đúng thẻ ProductCard của trang chủ.
import type { Product } from "../../types/product";

export interface ChatbotVariant {
    title?: string | null;
    price?: number | null;
    original_price?: number | null;
    available?: boolean;
}

export interface ChatbotProduct {
    product_id?: string | null;
    name: string;
    brand?: string | null;
    volume?: string | null;
    price?: number | null;
    original_price?: number | null;
    rating?: number | null;
    sold_count?: number | null;
    in_stock?: boolean;
    image_url?: string | null;
    /** Đường dẫn trang sản phẩm của cửa hàng (`/products/{slug}`), đã kiểm ở chatbotService. */
    product_url?: string | null;
    /** Chỉ có khi sản phẩm có từ hai phân loại. */
    variants?: ChatbotVariant[];
}

const PRODUCT_PATH = /^\/products\/([^/?#]+)$/;

/** Khoảng giá của các phân loại đang bán (hết hàng cả thì xét tất cả); một giá thì không có khoảng. */
function priceRange(variants: ChatbotVariant[] = []): { price_min?: number; price_max?: number } {
    const open = variants.filter((variant) => variant.available !== false);
    const prices = (open.length ? open : variants)
        .map((variant) => Number(variant.price))
        .filter((price) => Number.isFinite(price) && price > 0);
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    return prices.length && min < max ? { price_min: min, price_max: max } : {};
}

export function toShopProduct(item: ChatbotProduct): Product {
    const slug = item.product_url?.match(PRODUCT_PATH)?.[1];
    return {
        _id: item.product_id ?? undefined,
        slug: slug ? decodeURIComponent(slug) : undefined,
        name: item.name,
        brand: item.brand ?? undefined,
        volume: item.volume ?? undefined,
        sale_price: item.price ?? undefined,
        original_price: item.original_price ?? null,
        rating: item.rating ?? undefined,
        soldCount: item.sold_count ?? undefined,
        stock: item.in_stock === false ? 0 : undefined,
        image_url: item.image_url ?? undefined,
        ...priceRange(item.variants),
    };
}
