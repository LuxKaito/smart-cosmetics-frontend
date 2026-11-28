/**
 * Đường dẫn quay lại sau khi đăng nhập (`?next=` hoặc `?redirect=`): chỉ nhận đường dẫn nội bộ bắt đầu bằng "/"
 * (không nhận "//host" hay "/\host" để không bị chuyển sang trang ngoài).
 */
export function safeRedirectPath(value: string | null | undefined, fallback = "/"): string {
    const path = (value || "").trim();
    if (!path.startsWith("/") || path.startsWith("//") || path.startsWith("/\\")) return fallback;
    return path;
}

/** Đọc `next` (ưu tiên) hoặc `redirect` từ query string hiện tại. */
export function readRedirectParam(search: string, fallback = "/"): string {
    const params = new URLSearchParams(search);
    return safeRedirectPath(params.get("next") || params.get("redirect"), fallback);
}
