// Phần "tài khoản" của trợ lý LuxBerry qua BFF: chatbot đang nhận ai, điều chatbot nhớ về khách.
// Lịch hẹn tư vấn không còn đọc ở đây: dùng bookingService (GET /appointments/my).
// Danh tính luôn là tài khoản cửa hàng: BFF đọc cookie phiên rồi xin token chatbot theo mã khách (KH…);
// khách chưa đăng nhập là khách vãng lai. Trình duyệt không bao giờ gửi token cho chatbot.
import { fetchWithSessionRefresh } from "../lib/apiClient";
import { AI_API_PREFIX } from "../lib/config";
import { isRecord, readNumber, readText, toError } from "./chatbotService";

async function getJson(path: string, init?: RequestInit): Promise<unknown> {
    const response = await fetchWithSessionRefresh(`${AI_API_PREFIX}${path}`, {
        ...init,
        cache: "no-store",
    });
    if (!response.ok) throw await toError(response);
    if (response.status === 204) return null;
    return response.json();
}

/** Người mà chatbot đang trò chuyện cùng (GET /ai/auth/me). */
export interface ChatIdentity {
    customerId: string | null;
    fullName: string | null;
    isGuest: boolean;
}

export async function fetchChatIdentity(): Promise<ChatIdentity> {
    const body = await getJson("/auth/me");
    const data = isRecord(body) ? body : {};
    return {
        customerId: readText(data.customer_id),
        fullName: readText(data.full_name),
        isGuest: data.is_guest !== false,
    };
}

/** Một điều chatbot nhớ về khách (GET /ai/memory). */
export interface MemoryFact {
    id: string;
    kind: string;
    text: string;
    since: string | null;
}

export async function fetchMemory(): Promise<MemoryFact[]> {
    const body = await getJson("/memory");
    if (!Array.isArray(body)) return [];
    return body.filter(isRecord).flatMap((item) => {
        const id = readText(item.id);
        const text = readText(item.text);
        if (!id || !text) return [];
        return [{ id, kind: readText(item.kind) || "", text, since: readText(item.since) }];
    });
}

export async function deleteMemoryFact(id: string): Promise<void> {
    await getJson(`/memory/${encodeURIComponent(id)}`, { method: "DELETE" });
}

/** Xoá mọi điều chatbot nhớ; trả số mục đã xoá. */
export async function forgetAllMemory(): Promise<number> {
    const body = await getJson("/memory", { method: "DELETE" });
    return isRecord(body) ? readNumber(body.deleted) ?? 0 : 0;
}
