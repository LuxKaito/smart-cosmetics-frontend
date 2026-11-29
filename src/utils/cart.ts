import type { CartItem } from "../types/cart";

let cartCache: CartItem[] = [];

const emitChange = () => {
    if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("cart-change"));
    }
};

export function getCartItems(): CartItem[] {
    return cartCache;
}

export function setCartItems(items: CartItem[]): void {
    cartCache = Array.isArray(items) ? items : [];
    emitChange();
}

/** Cùng sản phẩm, khác biến thể là hai dòng. */
const sameLine = (item: CartItem, productId: string, variantId?: string | null) =>
    item.productId === productId && (item.variantId ?? null) === (variantId ?? null);

export function addToCart(item: CartItem): CartItem[] {
    const found = cartCache.find((entry) => sameLine(entry, item.productId, item.variantId));
    if (found) {
        found.quantity += Math.max(1, item.quantity || 1);
    } else {
        cartCache = [...cartCache, { ...item, quantity: Math.max(1, item.quantity || 1) }];
    }
    emitChange();
    return cartCache;
}

export function updateCartItem(productId: string, quantity: number, variantId?: string | null): CartItem[] {
    cartCache = cartCache.map((item) =>
        sameLine(item, productId, variantId) ? { ...item, quantity: Math.max(1, quantity) } : item,
    );
    emitChange();
    return cartCache;
}

export function removeCartItem(productId: string, variantId?: string | null): CartItem[] {
    cartCache = cartCache.filter((item) => !sameLine(item, productId, variantId));
    emitChange();
    return cartCache;
}

export function clearCart(): void {
    cartCache = [];
    emitChange();
}
