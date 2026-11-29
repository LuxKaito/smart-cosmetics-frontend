import { API_PREFIX } from "../lib/config";
import { toFlashStatus, toTimeMs } from "../lib/flashSale";
import { setServerOffset } from "../lib/serverClock";
import type { CurrentFlashSale, CurrentFlashSaleResult } from "../types/flashSale";
import type { Product } from "../types/product";
import { normalizeProduct } from "./productService";

/** Khoá React Query dùng chung: khối trang chủ, nhãn thẻ, dải trang chi tiết (một request cho cả trang). */
export const FLASH_SALE_CURRENT_QUERY_KEY = ["flash-sale", "current"] as const;
/** Backend nạp lại cache flash sale mỗi 15 giây; dữ liệu cũ hơn thế không còn đáng tin về số suất. */
export const FLASH_SALE_STALE_TIME_MS = 15_000;

const REQUEST_TIMEOUT_MS = 8000;

export class FlashSaleRequestError extends Error {
    status?: number;

    constructor(message: string, status?: number) {
        super(message);
        this.name = "FlashSaleRequestError";
        this.status = status;
    }
}

const normalizeSale = (raw: unknown): CurrentFlashSale | null => {
    if (!raw || typeof raw !== "object") return null;
    const source = raw as Record<string, unknown>;
    const status = toFlashStatus(source.status);
    const startsAt = String(source.starts_at ?? "");
    const endsAt = String(source.ends_at ?? "");
    if ((status !== "ACTIVE" && status !== "UPCOMING") || !Number.isFinite(toTimeMs(endsAt))) return null;
    const items = (Array.isArray(source.items) ? (source.items as Product[]) : [])
        .map((item) => normalizeProduct(item) as Product)
        .filter((item) => Boolean(item && (item._id || item.id)));
    return {
        code: String(source.code ?? ""),
        name: String(source.name ?? "").trim() || "Flash Sale",
        status,
        starts_at: startsAt,
        ends_at: endsAt,
        // normalizeProduct đã chuẩn hoá `flash_sale` của từng dòng.
        items,
    };
};

/**
 * `GET /flash-sales/current` từ trình duyệt bằng fetch `cache: "no-store"` (axios không tắt được HTTP cache của
 * trình duyệt; số suất, giờ kết thúc phải luôn mới). Đo độ lệch đồng hồ = `server_time` − giữa lúc gửi và lúc nhận,
 * rồi đặt cho cả trang (lib/serverClock.ts).
 */
export async function fetchCurrentFlashSale(): Promise<CurrentFlashSaleResult> {
    const sentAt = Date.now();
    let response: Response;
    try {
        response = await fetch(`${API_PREFIX}/flash-sales/current`, {
            headers: { Accept: "application/json" },
            cache: "no-store",
            signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });
    } catch {
        throw new FlashSaleRequestError("Không kết nối được máy chủ flash sale.");
    }
    const receivedAt = Date.now();
    if (!response.ok) {
        throw new FlashSaleRequestError(`Không tải được flash sale (${response.status}).`, response.status);
    }
    const body = (await response.json().catch(() => null)) as {
        success?: boolean;
        data?: { server_time?: string; flash_sale?: unknown } | null;
    } | null;
    if (!body || body.success === false) {
        throw new FlashSaleRequestError("Phản hồi flash sale không hợp lệ.", response.status);
    }

    const serverTime = String(body.data?.server_time ?? "");
    const serverMs = toTimeMs(serverTime);
    // Thiếu server_time thì giữ độ lệch cũ (0 nếu chưa đo lần nào) thay vì đoán.
    const offsetMs = Number.isFinite(serverMs) ? Math.round(serverMs - (sentAt + receivedAt) / 2) : 0;
    if (Number.isFinite(serverMs)) setServerOffset(offsetMs);

    return { serverTime, offsetMs, sale: normalizeSale(body.data?.flash_sale) };
}
