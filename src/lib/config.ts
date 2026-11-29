const DEFAULT_API_URL = "http://localhost:3300/api/v1";

// Biến môi trường có thể là gốc máy chủ (http://localhost:3300) hoặc đã kèm /api/v1;
// chuẩn hoá về gốc máy chủ để hai cách viết đều chạy đúng.
const toBaseUrl = (value: string) =>
    value
        .trim()
        .replace(/\/+$/, "")
        .replace(/\/api\/v1$/i, "");

export const API_BASE_URL = toBaseUrl(
    process.env.NEXT_PUBLIC_API_URL || DEFAULT_API_URL,
);
export const SERVER_API_BASE_URL = process.env.API_INTERNAL_URL
    ? toBaseUrl(process.env.API_INTERNAL_URL)
    : API_BASE_URL;
export const API_PREFIX = `${API_BASE_URL}/api/v1`;
export const SERVER_API_PREFIX = `${SERVER_API_BASE_URL}/api/v1`;
// Chatbot và phân tích da đi qua BFF; trình duyệt không giữ token của chatbot.
export const AI_API_PREFIX = `${API_PREFIX}/ai`;

/** Header mang khoá nội bộ (trùng `INTERNAL_API_KEY_HEADER` của BFF). */
export const INTERNAL_API_KEY_HEADER = "x-internal-api-key";

/**
 * Header cho lời gọi BFF từ PHÍA SERVER của Next (server component, route handler). Mọi lời gọi SSR đi ra từ một IP
 * (máy / container frontend), nên BFF miễn giới hạn tần suất `default` cho lời gọi mang đúng `INTERNAL_API_KEY`; giới
 * hạn đăng nhập và /ai vẫn áp dụng. Chọn khoá nội bộ thay vì chuyển tiếp IP của khách (X-Forwarded-For) vì muốn đọc IP
 * phải gọi `headers()`, làm trang thành render động và bỏ Data Cache (`next: { revalidate }`) của các trang công khai.
 * `INTERNAL_API_KEY` không có tiền tố NEXT_PUBLIC_ nên không bao giờ nằm trong mã gửi tới trình duyệt; ở trình duyệt
 * hàm trả object rỗng.
 */
export const serverApiHeaders = (): Record<string, string> => {
    if (typeof window !== "undefined") return {};
    const key = process.env.INTERNAL_API_KEY?.trim();
    return key ? { [INTERNAL_API_KEY_HEADER]: key } : {};
};
