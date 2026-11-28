/** Gốc giả chỉ dùng để phân tích đường dẫn tương đối; mọi kết quả khác gốc này đều là trang ngoài. */
const PARSE_ORIGIN = "https://luxberry.invalid";

/**
 * Đường dẫn quay lại sau khi đăng nhập (`?next=` hoặc `?redirect=`): chỉ nhận đường dẫn NỘI BỘ.
 * - Từ chối ký tự điều khiển và dấu "\": trình duyệt bỏ tab/xuống dòng và coi "\" như "/", nên "/\t/evil.com"
 *   hay "/\evil.com" sẽ thành "//evil.com" (trang ngoài) dù chuỗi gốc bắt đầu bằng "/".
 * - Phân tích bằng URL với một gốc cố định rồi chỉ nhận khi gốc không đổi; trả về pathname + search + hash.
 */
export function safeRedirectPath(value: string | null | undefined, fallback = "/"): string {
    const path = (value || "").trim();
    // eslint-disable-next-line no-control-regex
    if (!path.startsWith("/") || /[\u0000-\u001F\u007F\\]/.test(path)) return fallback;
    try {
        const url = new URL(path, PARSE_ORIGIN);
        if (url.origin !== PARSE_ORIGIN) return fallback;
        // Kiểm tra chính chuỗi trả về: URL chuẩn hoá "/.//evil.com" thành pathname "//evil.com" (protocol-relative).
        const out = `${url.pathname}${url.search}${url.hash}`;
        if (!out.startsWith("/") || out.startsWith("//")) return fallback;
        return out;
    } catch {
        return fallback;
    }
}

/** Đọc `next` (ưu tiên) hoặc `redirect` từ query string hiện tại. */
export function readRedirectParam(search: string, fallback = "/"): string {
    const params = new URLSearchParams(search);
    return safeRedirectPath(params.get("next") || params.get("redirect"), fallback);
}
