// Phần "tài khoản" của trợ lý LuxBerry qua BFF: chatbot đang nhận ai, điều chatbot nhớ về khách, lịch hẹn tư vấn.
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

export type AppointmentStatus = "confirmed" | "cancelled" | "completed" | "no_show";

export const APPOINTMENT_STATUS_LABEL: Record<AppointmentStatus, string> = {
    confirmed: "Đã đặt",
    cancelled: "Đã huỷ",
    completed: "Đã đến",
    no_show: "Không đến",
};

export const appointmentStatusLabel = (status: string) =>
    APPOINTMENT_STATUS_LABEL[status as AppointmentStatus] ?? status;

/** Lịch hẹn tư vấn (GET /ai/appointments). Ngày giờ đã được chatbot định dạng theo giờ Việt Nam. */
export interface AppointmentSummary {
    id: string;
    status: string;
    service: string;
    start: string;
    dateLabel: string;
    timeLabel: string;
    minutes: number;
    location: string;
    note: string;
}

export interface AppointmentDetail extends AppointmentSummary {
    weekday: string;
    customerName: string;
    calendarUrl: string | null;
    mapsUrl: string | null;
}

const toSummary = (item: Record<string, unknown>): AppointmentSummary | null => {
    const id = readText(item.appointment_id);
    if (!id) return null;
    return {
        id,
        status: readText(item.status) || "confirmed",
        service: readText(item.service) || "Tư vấn",
        start: readText(item.start) || "",
        dateLabel: readText(item.date_label) || "",
        timeLabel: readText(item.time_label) || "",
        minutes: readNumber(item.minutes) ?? 0,
        location: readText(item.location) || "",
        note: readText(item.note) || "",
    };
};

/** includePast: kèm lịch sử (đã qua, đã huỷ, đã đến, không đến); mặc định chỉ lịch sắp tới như trợ lý thấy. */
export async function fetchAppointments(includePast = false): Promise<AppointmentSummary[]> {
    const body = await getJson(includePast ? "/appointments?include_past=true" : "/appointments");
    if (!Array.isArray(body)) return [];
    return body
        .filter(isRecord)
        .map(toSummary)
        .filter((item): item is AppointmentSummary => Boolean(item));
}

export async function fetchAppointment(id: string): Promise<AppointmentDetail> {
    const body = await getJson(`/appointments/${encodeURIComponent(id)}`);
    const data = isRecord(body) ? body : {};
    const summary = toSummary(data);
    if (!summary) throw new Error("Không đọc được lịch hẹn.");
    return {
        ...summary,
        weekday: readText(data.weekday) || "",
        customerName: readText(data.customer_name) || "",
        calendarUrl: readText(data.gcal_url),
        mapsUrl: readText(data.maps_url),
    };
}
