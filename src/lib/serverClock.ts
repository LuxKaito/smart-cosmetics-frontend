// Đồng hồ đã chỉnh lệch theo máy chủ, dùng cho bộ đếm flash sale. Máy khách có thể chạy nhanh / chậm vài phút; mọi
// mốc giờ (`starts_at`, `ends_at`) là giờ máy chủ, nên phải so với `Date.now() + offset` chứ không so với giờ máy.
// Độ lệch đo từ `server_time` của `GET /flash-sales/current` (services/flashSaleService.ts) và dùng chung cho cả trang.

let offsetMs = 0;
const listeners = new Set<() => void>();

/** Lệch dưới ngưỡng này thì bỏ qua: tránh dựng lại mọi bộ đếm chỉ vì sai số mạng vài trăm ms. */
const OFFSET_CHANGE_THRESHOLD_MS = 500;

/** setTimeout chỉ nhận tối đa ~24,8 ngày; chờ lâu hơn thì hẹn nhiều chặng. */
const MAX_TIMEOUT_MS = 2_147_000_000;

export const getServerOffset = () => offsetMs;

/** Giờ hiện tại theo máy chủ (ms). */
export const serverNow = () => Date.now() + offsetMs;

export function setServerOffset(next: number) {
    if (!Number.isFinite(next) || Math.abs(next - offsetMs) < OFFSET_CHANGE_THRESHOLD_MS) return;
    offsetMs = next;
    listeners.forEach((listener) => listener());
}

export function subscribeServerOffset(listener: () => void) {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

/**
 * Gọi `callback` khi đồng hồ máy chủ chạm `targetMs` (đã qua thì gọi ngay ở lượt sau). Trả hàm huỷ. Hẹn nhiều chặng
 * nếu quá giới hạn của setTimeout; mỗi chặng đọc lại độ lệch mới nhất.
 */
export function scheduleAtServerTime(targetMs: number, callback: () => void): () => void {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;
    const arm = () => {
        if (cancelled) return;
        const delay = targetMs - serverNow();
        if (delay <= 0) {
            callback();
            return;
        }
        timer = setTimeout(arm, Math.min(delay, MAX_TIMEOUT_MS));
    };
    timer = setTimeout(arm, 0);
    return () => {
        cancelled = true;
        if (timer !== undefined) clearTimeout(timer);
    };
}
