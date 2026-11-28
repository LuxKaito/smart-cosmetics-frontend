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
