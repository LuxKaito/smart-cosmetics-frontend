import { apiRequest } from "../lib/apiClient";
import { ApiError, getApiErrorInfo } from "../lib/errors";
import {
    APPOINTMENT_STATUSES,
    type Appointment,
    type AppointmentStatus,
    type BookingService,
    type BookingSlot,
    type BookingSlotsResult,
    type CreateAppointmentPayload,
    type CreatedAppointment,
    type StaffAppointment,
    type StaffAppointmentUpdatePayload,
    type StaffCreateAppointmentPayload,
    type StaffSchedule,
    type StaffScheduleResult,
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
        roomName: text(raw.roomName),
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
    async create(payload: CreateAppointmentPayload): Promise<CreatedAppointment> {
        const data = await apiRequest<unknown>({ url: "/appointments", method: "POST", data: payload });
        return { ...requireAppointment(data), alreadyBooked: isRecord(data) && data.alreadyBooked === true };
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

/** Lịch ở route nhân viên: thêm ghế (từ 1) và mã khách; ghế thiếu / sai thì coi là phòng 1. */
export const normalizeStaffAppointment = (raw: unknown): StaffAppointment | null => {
    const appointment = normalizeAppointment(raw);
    if (!appointment || !isRecord(raw)) return null;
    const seat = Math.floor(count(raw.seat));
    return { ...appointment, seat: seat >= 1 ? seat : 1, customerCode: text(raw.customerCode) };
};

const requireStaffAppointment = (raw: unknown) => {
    const appointment = normalizeStaffAppointment(raw);
    if (!appointment) throw new Error("Phản hồi lịch hẹn không hợp lệ.");
    return appointment;
};

const HM_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

const normalizeSchedule = (raw: unknown): StaffSchedule => {
    const value = isRecord(raw) ? raw : {};
    const rooms = Array.isArray(value.rooms) ? value.rooms.map(text).filter(Boolean) : [];
    const consultants = Math.floor(count(value.consultants));
    const open = text(value.open);
    const close = text(value.close);
    const slotMinutes = Math.floor(count(value.slotMinutes));
    if (!HM_PATTERN.test(open) || !HM_PATTERN.test(close) || !slotMinutes) {
        // Không có lưới giờ thì không dựng được lịch: coi như cài đặt chưa đọc được (nơi gọi hiện lỗi + "Thử lại").
        throw new ApiError("Chưa đọc được lưới giờ của cửa hàng.", 503, {
            success: false,
            data: { code: "SETTINGS_UNAVAILABLE" },
        });
    }
    return {
        open,
        close,
        slotMinutes,
        consultants: rooms.length || consultants || 1,
        // BFF cũ chưa trả `rooms`: sinh tên theo số phòng.
        rooms: rooms.length ? rooms : Array.from({ length: consultants || 1 }, (_, index) => `Phòng tư vấn ${index + 1}`),
        timezone: text(value.timezone) || "Asia/Ho_Chi_Minh",
    };
};

export const staffBookingService = {
    /** `GET /staff/appointments?from=&to=` (tối đa 7 ngày, tính cả hai đầu) → lưới giờ + mọi lịch trong khoảng. */
    async schedule(from: string, to: string): Promise<StaffScheduleResult> {
        const data = await apiRequest<unknown>({ url: "/staff/appointments", params: { from, to } });
        const value = isRecord(data) ? data : {};
        const items = Array.isArray(value.items) ? value.items : [];
        return {
            from: text(value.from) || from,
            to: text(value.to) || to,
            schedule: normalizeSchedule(value.schedule),
            items: items
                .map(normalizeStaffAppointment)
                .filter((item): item is StaffAppointment => Boolean(item)),
        };
    },
    /** `POST /staff/appointments`: nhân viên đặt hộ khách (source = staff). */
    async create(payload: StaffCreateAppointmentPayload): Promise<StaffAppointment> {
        return requireStaffAppointment(
            await apiRequest<unknown>({ url: "/staff/appointments", method: "POST", data: payload }),
        );
    },
    /** `PATCH /staff/appointments/:code` → StaffAppointmentDto. */
    async update(code: string, payload: StaffAppointmentUpdatePayload): Promise<StaffAppointment> {
        return requireStaffAppointment(
            await apiRequest<unknown>({ url: `/staff/appointments/${codePath(code)}`, method: "PATCH", data: payload }),
        );
    },
};

// ---------- Lỗi ----------

/** Mã lỗi nghiệp vụ và lý do cụ thể: thân lỗi BFF `{ success: false, data: { code, details: { reason } } }`. */
export function bookingErrorOf(error: unknown): { code: string; reason: string; status?: number } {
    const { code, details, status } = getApiErrorInfo(error);
    return { code, reason: text(details.reason), status };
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

// ---------- Lỗi khi nhân viên đặt hộ ----------
// Giọng của nhân viên (nói về "khách"), khác thông báo cho khách tự đặt ở trên.

const STAFF_SLOT_REASON_MESSAGE: Record<string, string> = {
    SEAT_TAKEN: "Phòng này vừa có lịch khác vào giờ đó. Lịch đã được tải lại, bạn chọn phòng hoặc giờ khác nhé.",
    SLOT_TAKEN: "Khung giờ này đã kín hết phòng. Lịch đã được tải lại, bạn chọn giờ khác nhé.",
    OVERLAP_SELF: "Khách đã có một lịch khác trùng khung giờ này. Chọn giờ khác hoặc đổi giờ lịch cũ của khách.",
    OUTSIDE_HOURS: "Giờ này nằm ngoài khung giờ nhận tư vấn (hoặc dịch vụ kết thúc sau giờ đóng). Chọn giờ khác nhé.",
};

const STAFF_CODE_MESSAGE: Record<string, string> = {
    CUSTOMER_NOT_FOUND: "Không tìm thấy khách hàng này. Tìm lại khách theo email, số điện thoại hoặc mã KH.",
    CUSTOMER_BLOCKED: "Tài khoản khách này đang bị khoá nên không đặt lịch được.",
    SERVICE_NOT_FOUND: "Dịch vụ này đã tạm ngừng nhận lịch. Chọn dịch vụ khác nhé.",
    BOOKING_LIMIT_REACHED:
        "Khách đã có đủ số lịch đang chờ theo Cài đặt. Hãy huỷ hoặc chốt bớt một lịch cũ của khách trước khi đặt thêm.",
    BOOKING_TOO_LATE: "Giờ hẹn này đã qua. Chọn một giờ trong tương lai.",
    SLOT_UNAVAILABLE: "Khung giờ này không còn trống. Lịch đã được tải lại, bạn chọn giờ khác nhé.",
    SETTINGS_UNAVAILABLE: "Hệ thống đặt lịch đang bận, chưa đọc được cài đặt cửa hàng. Thử lại sau ít phút.",
    SERVICE_UNAVAILABLE: "Hệ thống đặt lịch hoặc dữ liệu khách hàng đang bận. Thử lại sau ít phút.",
};

/** Thông báo tiếng Việt cho lỗi khi nhân viên đặt hộ (`POST /staff/appointments`), theo từng mã lỗi của backend. */
export function staffCreateErrorMessage(error: unknown): string {
    const { code, details, status } = getApiErrorInfo(error);
    const reason = text(details.reason);
    if (code === "SLOT_UNAVAILABLE" && STAFF_SLOT_REASON_MESSAGE[reason]) return STAFF_SLOT_REASON_MESSAGE[reason];
    if (code === "VALIDATION_ERROR" && text(details.field) === "seat") {
        const max = count(details.max);
        return max
            ? `Cửa hàng hiện chỉ có ${max} phòng tư vấn. Chọn một phòng từ 1 đến ${max}.`
            : "Phòng đã chọn không còn trong Cài đặt. Chọn phòng khác nhé.";
    }
    if (STAFF_CODE_MESSAGE[code]) return STAFF_CODE_MESSAGE[code];
    if (status === 403) return "Tài khoản của bạn không có quyền đặt lịch hộ khách.";
    if (status === 503) return STAFF_CODE_MESSAGE.SERVICE_UNAVAILABLE;
    return bookingErrorMessage(error, "Không đặt được lịch. Bạn thử lại nhé.");
}

/** Lỗi do chỗ vừa bị chiếm / giờ không còn hợp lệ: nơi gọi tải lại lịch, giữ hộp thoại mở. */
export const isStaffSlotError = (error: unknown) => {
    const { code } = getApiErrorInfo(error);
    return code === "SLOT_UNAVAILABLE" || code === "BOOKING_TOO_LATE" || code === "VALIDATION_ERROR";
};
