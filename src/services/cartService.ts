import { apiRequest } from "../lib/apiClient";
import { isFlashSaleLine } from "../lib/flashSale";
import { getOriginalPrice, getSalePrice } from "../lib/pricing";
import { readLineVariant } from "../lib/variants";
import type { CartItem } from "../types/cart";
import { setCartItems } from "../utils/cart";

type CartApiItem = {
    productId?:
        | string
        | {
              _id?: string;
              slug?: string | null;
              name?: string;
              brand?: string;
              price?: number;
              sale_price?: number;
              original_price?: number;
              images?: string[];
              image_url?: string;
              stock?: number;
          };
    quantity?: number;
    priceSnapshot?: number;
    productNameSnapshot?: string;
    imageSnapshot?: string;
    flash_sale?: boolean;
    flash_sale_limit?: number | null;
    /** Biến thể của dòng (`{ variant_id, variant_title, variant_label }`); null ở giỏ cũ. */
    selectedVariant?: {
        variant_id?: string | number | null;
        variant_title?: string | null;
        variant_label?: string | null;
    } | null;
};

interface CartResponse {
    cart?: {
        items?: CartApiItem[];
    };
}

const normalizeCart = (response: CartResponse | null): CartItem[] => {
    const items = response?.cart?.items || [];
    const normalized = items.map((item) => {
        const product =
            typeof item.productId === "string" ? null : item.productId || null;
        const productId =
            typeof item.productId === "string"
                ? item.productId
                : product?._id || "";
        const salePrice = getSalePrice(
            {
                sale_price:
                    item.priceSnapshot ?? product?.sale_price ?? product?.price,
                price: product?.price,
            },
            0,
        );
        const originalPrice = getOriginalPrice(
            {
                original_price: product?.original_price,
                price: product?.price,
                sale_price: product?.sale_price ?? item.priceSnapshot,
            },
            salePrice,
        );
        const quantity = Math.max(1, Number(item.quantity || 1));
        const lineTotal = salePrice * quantity;
        const lineOriginalTotal = (originalPrice ?? salePrice) * quantity;
        const lineDiscount = Math.max(0, lineOriginalTotal - lineTotal);
        const { variantId, variantTitle, variantLabel } = readLineVariant(item);
        return {
            productId,
            variantId,
            variantTitle,
            variantLabel,
            slug: product?.slug || undefined,
            name: item.productNameSnapshot || product?.name || "",
            image:
                item.imageSnapshot ||
                (Array.isArray(product?.images)
                    ? product?.images?.[0]
                    : undefined) ||
                product?.image_url ||
                "",
            price: salePrice,
            originalPrice,
            quantity,
            brand: product?.brand || "",
            lineTotal,
            lineOriginalTotal,
            lineDiscount,
            stock: Number(product?.stock || 0),
            // Cờ flash của dòng (ở dòng hoặc ở object sản phẩm); xem isFlashSaleLine về các tên trường được nhận.
            isFlashSale: isFlashSaleLine(item),
            flashSaleLimit:
                Number.isFinite(Number(item.flash_sale_limit)) && Number(item.flash_sale_limit) > 0
                    ? Number(item.flash_sale_limit)
                    : null,
        };
    });

    setCartItems(normalized);
    return normalized;
};

export async function fetchCart(): Promise<CartItem[]> {
    const data = await apiRequest<CartResponse>({ url: "/cart" });
    return normalizeCart(data);
}

/** `?variantId=` chỉ khi dòng có biến thể; bỏ trống thì máy chủ hiểu là biến thể mặc định (giỏ cũ). */
const variantParams = (variantId?: string | null) => (variantId ? { variantId } : undefined);

/**
 * Thêm vào giỏ. Sản phẩm nhiều biến thể phải gửi `variantId` (thiếu: 400 VARIANT_REQUIRED; không thuộc sản phẩm:
 * 400 VARIANT_INVALID); sản phẩm một biến thể bỏ trống được.
 */
export async function addCartItem(
    productId: string,
    quantity = 1,
    variantId?: string | null,
): Promise<CartItem[]> {
    const data = await apiRequest<CartResponse>({
        url: "/cart/items",
        method: "POST",
        data: { productId, quantity, ...(variantId ? { variantId } : {}) },
    });
    return normalizeCart(data);
}

export async function updateCartItemApi(
    productId: string,
    quantity: number,
    variantId?: string | null,
): Promise<CartItem[]> {
    const data = await apiRequest<CartResponse>({
        url: `/cart/items/${encodeURIComponent(productId)}`,
        method: "PATCH",
        params: variantParams(variantId),
        data: { quantity },
    });
    return normalizeCart(data);
}

export async function removeCartItemApi(productId: string, variantId?: string | null): Promise<CartItem[]> {
    const data = await apiRequest<CartResponse>({
        url: `/cart/items/${encodeURIComponent(productId)}`,
        method: "DELETE",
        params: variantParams(variantId),
    });
    return normalizeCart(data);
}

export async function clearCartApi(): Promise<CartItem[]> {
    const data = await apiRequest<CartResponse>({
        url: "/cart/clear",
        method: "DELETE",
    });
    return normalizeCart(data);
}

export async function mergeGuestCartApi(): Promise<CartItem[]> {
    const data = await apiRequest<CartResponse>({
        url: "/cart/merge",
        method: "POST",
        data: {},
    });
    return normalizeCart(data);
}
