import { apiRequest } from "../lib/apiClient";
import { ApiError } from "../lib/errors";
import {
    APPOINTMENT_STATUSES,
    type Appointment,
    type AppointmentStatus,
    type BookingService,
    type BookingSlot,
    type BookingSlotsResult,
    type CreateAppointmentPayload,
    type StaffAppointmentUpdatePayload,
} from "../types/booking";

// Lịch hẹn tư vấn qua BFF (dịch vụ booking).
// Khách: /appointments/* (services, slots công khai; còn lại cần đăng nhập tài khoản khách hàng).
// Nhân viên: /staff/appointments (quyền appointment.manage).

type RawRecord = Record<string, unknown>;

const isRecord = (value: unknown): value is RawRecord =>
    Boolean(value) && typeof value === "object" && !Array.isArray(value);
const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const nullableText = (value: unknown) => text(value) || null;
const count = (value: unknown) => {
    const numeric = Number(value);
    return Number.isFinite(numeric) && numeric > 0 ? numeric : 0;
};

const normalizeService = (raw: unknown): BookingService | null => {
    if (!isRecord(raw)) return null;
    const code = text(raw.code);
    if (!code) return null;
    return {
        code,
        name: text(raw.name) || code,
        minutes: count(raw.minutes),
        description: text(raw.description),
        prepare: Array.isArray(raw.prepare) ? raw.prepare.map(text).filter(Boolean) : [],
    };
};

const normalizeSlot = (raw: unknown): BookingSlot | null => {
    if (!isRecord(raw)) return null;
    const startsAt = text(raw.startsAt);
    if (!startsAt || Number.isNaN(new Date(startsAt).getTime())) return null;
    return { startsAt, endsAt: text(raw.endsAt), available: raw.available === true };
};

export const normalizeAppointment = (raw: unknown): Appointment | null => {
    if (!isRecord(raw)) return null;
    const code = text(raw.code);
    if (!code) return null;
    const status = text(raw.status) as AppointmentStatus;
    const cancelledBy = text(raw.cancelledBy);
    const source = text(raw.source);
    return {
        code,
        serviceCode: text(raw.serviceCode),
        serviceName: text(raw.serviceName) || "Tư vấn",
        durationMinutes: count(raw.durationMinutes),
        startsAt: text(raw.startsAt),
        endsAt: text(raw.endsAt),
        status: (APPOINTMENT_STATUSES as readonly string[]).includes(status) ? status : "confirmed",
        note: nullableText(raw.note),
        cancelReason: nullableText(raw.cancelReason),
        cancelledBy: cancelledBy === "customer" || cancelledBy === "staff" ? cancelledBy : null,
        source: source === "chatbot" || source === "staff" ? source : "web",
        customerName: text(raw.customerName),
        customerEmail: nullableText(raw.customerEmail),
        customerPhone: nullableText(raw.customerPhone),
        createdAt: text(raw.createdAt),
        canReschedule: raw.canReschedule === true,
        canCancel: raw.canCancel === true,
    };
};

const normalizeList = (raw: unknown): Appointment[] => {
    const items = isRecord(raw) && Array.isArray(raw.items) ? raw.items : Array.isArray(raw) ? raw : [];
    return items.map(normalizeAppointment).filter((item): item is Appointment => Boolean(item));
};

const requireAppointment = (raw: unknown) => {
    const appointment = normalizeAppointment(raw);
    if (!appointment) throw new Error("Phản hồi lịch hẹn không hợp lệ.");
    return appointment;
};

const codePath = (code: string) => encodeURIComponent(code);

export const bookingService = {
    /** `GET /appointments/services` (công khai): BFF trả thẳng mảng dịch vụ đang nhận đặt. */
    async services(): Promise<BookingService[]> {
        const data = await apiRequest<unknown>({ url: "/appointments/services" });
        const list = Array.isArray(data) ? data : isRecord(data) && Array.isArray(data.items) ? data.items : [];
        return list.map(normalizeService).filter((item): item is BookingService => Boolean(item));
    },
    /** `GET /appointments/slots?service=&date=` (công khai). */
    async slots(service: string, date: string): Promise<BookingSlotsResult> {
        const data = await apiRequest<unknown>({ url: "/appointments/slots", params: { service, date } });
        const value = isRecord(data) ? data : {};
        return {
            date: text(value.date) || date,
            service: normalizeService(value.service),
            slots: (Array.isArray(value.slots) ? value.slots : [])
                .map(normalizeSlot)
                .filter((item): item is BookingSlot => Boolean(item)),
        };
    },
    async create(payload: CreateAppointmentPayload): Promise<Appointment> {
        return requireAppointment(await apiRequest<unknown>({ url: "/appointments", method: "POST", data: payload }));
    },
    /** `GET /appointments/my` → `{ items }`, giờ hẹn mới nhất trước. */
    async my(): Promise<Appointment[]> {
        return normalizeList(await apiRequest<unknown>({ url: "/appointments/my" }));
    },
    async get(code: string): Promise<Appointment> {
        return requireAppointment(await apiRequest<unknown>({ url: `/appointments/${codePath(code)}` }));
    },
    async reschedule(code: string, startsAt: string): Promise<Appointment> {
        return requireAppointment(
            await apiRequest<unknown>({
                url: `/appointments/${codePath(code)}/reschedule`,
                method: "PATCH",
                data: { startsAt },
            }),
        );
    },
    async cancel(code: string, reason: string): Promise<Appointment> {
        return requireAppointment(
            await apiRequest<unknown>({ url: `/appointments/${codePath(code)}/cancel`, method: "PATCH", data: { reason } }),
        );
    },
};

export const staffBookingService = {
    /** `GET /staff/appointments?date=` → `{ date, items }`, theo giờ bắt đầu tăng dần. */
    async list(date: string): Promise<{ date: string; items: Appointment[] }> {
        const data = await apiRequest<unknown>({ url: "/staff/appointments", params: { date } });
        return { date: isRecord(data) ? text(data.date) || date : date, items: normalizeList(data) };
    },
    /** `PATCH /staff/appointments/:code` → AppointmentDto. */
    async update(code: string, payload: StaffAppointmentUpdatePayload): Promise<Appointment> {
        return requireAppointment(
            await apiRequest<unknown>({ url: `/staff/appointments/${codePath(code)}`, method: "PATCH", data: payload }),
        );
    },
};

// ---------- Lỗi ----------

/** Mã lỗi nghiệp vụ và lý do cụ thể: thân lỗi BFF `{ success: false, data: { code, details: { reason } } }`. */
export function bookingErrorOf(error: unknown): { code: string; reason: string; status?: number } {
    if (!(error instanceof ApiError)) return { code: "", reason: "" };
    const body = isRecord(error.data) ? error.data : {};
    const data = isRecord(body.data) ? body.data : {};
    const details = isRecord(data.details) ? data.details : {};
    return {
        code: text(data.code) || text(body.code),
        reason: text(details.reason),
        status: error.status,
    };
}

const SLOT_REASON_MESSAGE: Record<string, string> = {
    SLOT_TAKEN: "Khung giờ này vừa có người đặt. Bạn chọn giờ khác giúp LuxBerry nhé.",
    OVERLAP_SELF: "Bạn đã có một lịch hẹn khác trùng khung giờ này. Hãy chọn giờ khác.",
    TOO_FAR: "Ngày này nằm ngoài thời gian cửa hàng nhận đặt trước. Hãy chọn ngày gần hơn.",
    OUTSIDE_HOURS: "Giờ này nằm ngoài khung giờ cửa hàng nhận tư vấn. Hãy chọn giờ khác.",
};

const TOO_LATE_REASON_MESSAGE: Record<string, string> = {
    PAST: "Giờ hẹn này đã qua.",
    TOO_SOON: "Giờ hẹn quá sát, cửa hàng cần được báo trước nhiều hơn. Hãy chọn giờ muộn hơn hoặc gọi hotline.",
};

const CODE_MESSAGE: Record<string, string> = {
    SLOT_UNAVAILABLE: "Khung giờ này vừa hết chỗ. Lưới giờ đã được cập nhật, bạn chọn giờ khác nhé.",
    BOOKING_LIMIT_REACHED:
        "Bạn đã có đủ số lịch hẹn đang chờ. Hãy đổi hoặc huỷ một lịch cũ trong mục Lịch hẹn trước khi đặt thêm.",
    BOOKING_TOO_LATE: "Đã quá thời hạn để đặt, đổi hoặc huỷ lịch vào giờ này. Vui lòng gọi hotline để được hỗ trợ.",
    SERVICE_NOT_FOUND: "Dịch vụ này hiện đã tạm ngừng nhận lịch. Bạn chọn dịch vụ khác nhé.",
    APPOINTMENT_NOT_FOUND: "Không tìm thấy lịch hẹn này trong tài khoản của bạn.",
    INVALID_APPOINTMENT_STATUS: "Lịch hẹn đã thay đổi trạng thái (đã huỷ hoặc đã kết thúc) nên không thao tác được nữa.",
    SETTINGS_UNAVAILABLE: "Hệ thống đặt lịch đang bận, chưa đọc được cài đặt cửa hàng. Bạn thử lại sau ít phút nhé.",
    CUSTOMER_REQUIRED:
        "Chỉ tài khoản khách hàng mới đặt và quản lý được lịch hẹn. Nhân viên vui lòng dùng trang Lịch hẹn của khu nhân viên.",
};

/** Thông báo tiếng Việt dễ hiểu cho một lỗi đặt / đổi / huỷ lịch. */
export function bookingErrorMessage(error: unknown, fallback = "Không thực hiện được. Bạn thử lại nhé."): string {
    const { code, reason, status } = bookingErrorOf(error);
    if (code === "SLOT_UNAVAILABLE" && SLOT_REASON_MESSAGE[reason]) return SLOT_REASON_MESSAGE[reason];
    if (code === "BOOKING_TOO_LATE" && TOO_LATE_REASON_MESSAGE[reason]) return TOO_LATE_REASON_MESSAGE[reason];
    if (code === "INVALID_APPOINTMENT_STATUS" && reason === "TOO_EARLY") {
        return "Chưa tới giờ hẹn nên chưa chốt Hoàn thành / Không đến được.";
    }
    if (CODE_MESSAGE[code]) return CODE_MESSAGE[code];
    if (status === 401) return "Phiên đăng nhập đã hết. Bạn đăng nhập lại giúp LuxBerry nhé.";
    if (status === 403) return "Tài khoản của bạn không có quyền thực hiện thao tác này.";
    if (status === 503) return CODE_MESSAGE.SETTINGS_UNAVAILABLE;
    if (error instanceof ApiError && status === 400 && error.message) return error.message;
    return fallback;
}

/** Lỗi do khung giờ vừa hết chỗ / không còn hợp lệ: nơi gọi tải lại lưới giờ và bỏ giờ đang chọn. */
export const isSlotGoneError = (error: unknown) => {
    const { code } = bookingErrorOf(error);
    return code === "SLOT_UNAVAILABLE" || code === "BOOKING_TOO_LATE";
};
