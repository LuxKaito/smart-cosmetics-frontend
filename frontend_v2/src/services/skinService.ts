// Gọi tính năng "Phân tích da" qua BFF. Cookie phiên đi kèm mọi lời gọi (BFF tự gắn token cho chatbot),
// không có header Authorization; khách chưa đăng nhập vẫn dùng được.
// Phản hồi KHÔNG bọc khuôn {success, message, data}; lỗi có dạng {code, message}.
import { fetchWithSessionRefresh } from "../lib/apiClient";
import { AI_API_PREFIX } from "../lib/config";
import type {
    SkinAnalysis,
    SkinAnalyzePayload,
    SkinAnswers,
    SkinHistory,
} from "../types/skin";

const SKIN_API = `${AI_API_PREFIX}/skin`;

export class SkinApiError extends Error {
    code: string;
    status: number;
    /** Vị trí (đếm từ 0) của ảnh bị máy chủ từ chối trong danh sách đã gửi. */
    photo?: number;

    constructor(code: string, message: string, status: number, photo?: number) {
        super(message);
        this.name = "SkinApiError";
        this.code = code;
        this.status = status;
        this.photo = photo;
    }
}

const readText = (value: unknown): string | undefined =>
    typeof value === "string" && value.trim() ? value : undefined;

async function toError(response: Response): Promise<SkinApiError> {
    let body: unknown = null;
    try {
        body = await response.json();
    } catch {
        body = null;
    }
    const data =
        body && typeof body === "object"
            ? (body as Record<string, unknown>)
            : {};
    const photo =
        typeof data.photo === "number" && Number.isInteger(data.photo)
            ? data.photo
            : undefined;
    return new SkinApiError(
        readText(data.code) || "ERROR",
        readText(data.message) || "Có lỗi xảy ra, bạn thử lại nhé.",
        response.status,
        photo,
    );
}

async function send(path: string, init?: RequestInit): Promise<Response> {
    let response: Response;
    try {
        response = await fetchWithSessionRefresh(`${SKIN_API}${path}`, {
            ...init,
            cache: "no-store",
            headers: init?.body
                ? { "Content-Type": "application/json" }
                : undefined,
        });
    } catch {
        throw new SkinApiError(
            "NETWORK",
            "Mất kết nối tới máy chủ. Bạn kiểm tra mạng rồi thử lại nhé.",
            0,
        );
    }
    if (!response.ok) throw await toError(response);
    return response;
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
    const response = await send(path, init);
    try {
        return (await response.json()) as T;
    } catch {
        throw new SkinApiError(
            "BAD_RESPONSE",
            "Máy chủ trả về dữ liệu không đọc được. Bạn thử lại nhé.",
            response.status,
        );
    }
}

const analysisPath = (id: string) => `/analyses/${encodeURIComponent(id)}`;

/** Gửi 1–3 ảnh -> bản nháp kèm các câu hỏi cần hỏi thêm (`question_items`). */
export const analyzeSkin = (payload: SkinAnalyzePayload) =>
    requestJson<SkinAnalysis>("/analyses", {
        method: "POST",
        body: JSON.stringify(payload),
    });

/** Trả lời câu hỏi -> kết quả cuối. `keepPhotos` = false thì máy chủ xoá ảnh, chỉ giữ số liệu. */
export const answerSkinQuestions = (
    id: string,
    answers: SkinAnswers,
    keepPhotos: boolean,
) =>
    requestJson<SkinAnalysis>(`${analysisPath(id)}/answers`, {
        method: "POST",
        body: JSON.stringify({ answers, keep_photos: keepPhotos }),
    });

/** Xây dựng (hoặc dựng lại với ngân sách khác) routine cho một kết quả đã hoàn tất. */
export const buildSkinRoutine = (id: string, maxPrice: number | null) =>
    requestJson<SkinAnalysis>(`${analysisPath(id)}/routine`, {
        method: "POST",
        body: JSON.stringify({ max_price: maxPrice }),
    });

export const fetchSkinHistory = () => requestJson<SkinHistory>("/analyses");

export const fetchSkinAnalysis = (id: string) =>
    requestJson<SkinAnalysis>(analysisPath(id));

export async function deleteSkinAnalysis(id: string): Promise<void> {
    await send(analysisPath(id), { method: "DELETE" });
}

/** Ảnh đã lưu cần cookie nên không dùng thẳng làm `src`: tải về rồi tạo object URL ở nơi gọi. */
export async function fetchSkinPhoto(
    id: string,
    pose: string,
    signal?: AbortSignal,
): Promise<Blob> {
    const response = await send(
        `${analysisPath(id)}/photo?pose=${encodeURIComponent(pose)}`,
        { signal },
    );
    return response.blob();
}

// Sau khi đăng nhập: chuyển các bản phân tích làm lúc còn là khách vãng lai vào tài khoản.
// BFF tự lấy danh tính khách từ cookie nên không gửi thân; gọi lại nhiều lần cũng không sao (lần sau claimed = 0).
const CLAIM_FLAG_PREFIX = "lb:skin-claimed:";

export async function claimGuestSkinAnalyses(userId: string): Promise<void> {
    const key = `${CLAIM_FLAG_PREFIX}${userId}`;
    try {
        if (window.sessionStorage.getItem(key)) return;
    } catch {
        // sessionStorage bị chặn: vẫn gọi, chỉ mất phần tránh gọi lặp.
    }
    try {
        await send("/analyses/claim", { method: "POST", body: "{}" });
        window.sessionStorage.setItem(key, "1");
    } catch {
        // Không nhận được cũng không chặn khách; lần tải trang sau thử lại.
    }
}

/** Đăng xuất: quên dấu "đã nhận", để lần đăng nhập sau trong cùng tab vẫn nhận các bản phân tích làm lúc là khách. */
export function forgetSkinClaims(): void {
    try {
        const keys: string[] = [];
        for (let index = 0; index < window.sessionStorage.length; index += 1) {
            const key = window.sessionStorage.key(index);
            if (key?.startsWith(CLAIM_FLAG_PREFIX)) keys.push(key);
        }
        keys.forEach((key) => window.sessionStorage.removeItem(key));
    } catch {
        // sessionStorage bị chặn: không có gì để xoá.
    }
}
