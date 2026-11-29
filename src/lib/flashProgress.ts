// Thanh "Đã bán x/y", số suất còn lại và tồn kho của suất flash sale. Chỉ `import type` để chạy được bằng `node --test`.
import type { FlashInfo } from "../types/flashSale";

/** Còn ≤ 20% số suất thì hiện "Sắp hết". */
export const FLASH_ALMOST_GONE_RATIO = 0.2;

/**
 * Tồn kho đọc từ `product.stock`; thiếu hoặc sai kiểu trả null = "không biết" (KHÔNG coi là hết hàng, để dữ liệu
 * thiếu trường không làm thẻ tối đi).
 */
export function readStock(value: unknown): number | null {
    if (value === undefined || value === null || value === "") return null;
    const numeric = Number(value);
    return Number.isFinite(numeric) ? Math.max(0, Math.floor(numeric)) : null;
}

/**
 * Thanh "Đã bán x/y" và số suất còn lại. `stock`: tồn kho còn bán được của biến thể được gắn suất (`flashStockOf`;
 * null = không biết, không giới hạn).
 * - Hết hàng (stock 0) → `outOfStock`, hiện "Hết hàng"; ưu tiên hơn "Hết suất" vì khách không mua được dù còn suất.
 * - Suất còn lại > tồn kho → chỉ hiện min(còn lại, tồn kho): không quảng cáo số suất không giao được. Tổng của thanh
 *   cũng thu về `sold + còn lại` để phần trăm khớp với số đang hiện.
 * - `quotaGone`: hết suất thật (remaining = 0) trong khi còn hàng → "Hết suất".
 */
export function getFlashProgress(info: FlashInfo | null | undefined, stock: number | null = null) {
    const rawQuota = info?.quota ?? 0;
    const sold = Math.min(info?.sold ?? 0, rawQuota || Number.MAX_SAFE_INTEGER);
    const rawRemaining = info ? Math.max(0, Math.min(info.remaining, rawQuota || info.remaining)) : 0;
    const remaining = stock !== null ? Math.min(rawRemaining, stock) : rawRemaining;
    // Suất còn lại bị tồn kho giới hạn (ở đây, hoặc backend đã tính min(quota − sold, variant_stock)): tổng của thanh
    // thu về `sold + còn lại` để không hiện "Đã bán 0/50" khi chỉ còn 4 cái.
    const capped = stock !== null && rawQuota > 0 && remaining < rawQuota - sold;
    const quota = capped ? sold + remaining : rawQuota;
    const outOfStock = Boolean(info) && stock !== null && stock <= 0;
    const soldOut = Boolean(info) && remaining <= 0;
    const percent = quota > 0 ? Math.min(100, Math.round((sold / quota) * 100)) : soldOut ? 100 : 0;
    return {
        quota,
        sold,
        remaining,
        percent,
        soldOut,
        outOfStock,
        quotaGone: soldOut && !outOfStock,
        // "Sắp hết" so với số suất gốc của đợt: tồn kho ít hơn số suất cũng là sắp hết thật.
        almostGone: rawQuota > 0 && remaining > 0 && remaining <= rawQuota * FLASH_ALMOST_GONE_RATIO,
    };
}

/**
 * Tồn kho giới hạn suất flash: số còn bán được của BIẾN THỂ được gắn suất (`variant_stock`; 0 khi biến thể không bán),
 * không phải tổng sản phẩm (sản phẩm còn hàng ở biến thể khác thì suất vẫn hết hàng). Backend cũ chưa gửi
 * `variant_stock` thì dùng `productStock` (null = không biết, không giới hạn).
 */
export function flashStockOf(info: FlashInfo | null | undefined, productStock: number | null): number | null {
    const raw = info?.variant_stock;
    if (raw === undefined || raw === null) return productStock;
    const numeric = Number(raw);
    return Number.isFinite(numeric) ? Math.max(0, Math.floor(numeric)) : productStock;
}
