// Lịch hẹn tư vấn tại cửa hàng (dịch vụ booking của backend). Kiểu khớp
// `libs/interfaces/src/lib/gateway/booking/booking.dto.ts`; mọi giờ là ISO 8601, ngày tính theo giờ Việt Nam.

export const APPOINTMENT_STATUSES = ["confirmed", "cancelled", "completed", "no_show"] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export type AppointmentSource = "web" | "chatbot" | "staff";
export type AppointmentCancelledBy = "customer" | "staff";
export type StaffAppointmentAction = "complete" | "no_show" | "cancel" | "reschedule";

/** Giới hạn của backend (APPOINTMENT_NOTE_MAX, APPOINTMENT_REASON_MIN/MAX). */
export const APPOINTMENT_NOTE_MAX = 500;
export const APPOINTMENT_REASON_MIN = 3;
export const APPOINTMENT_REASON_MAX = 300;

/** Một dịch vụ đang nhận đặt (`GET /appointments/services`). */
export interface BookingService {
    code: string;
    name: string;
    /** Thời lượng (phút). */
    minutes: number;
    description: string;
    /** Dặn khách chuẩn bị trước buổi hẹn. */
    prepare: string[];
}

export interface BookingSlot {
    /** ISO có múi giờ, ví dụ 2026-12-01T09:00:00+07:00; gửi lại nguyên chuỗi này khi đặt. */
    startsAt: string;
    endsAt: string;
    /** false: hết chỗ hoặc đã quá hạn đặt trước. */
    available: boolean;
}

/** `GET /appointments/slots?service=&date=`. */
export interface BookingSlotsResult {
    date: string;
    service: BookingService | null;
    slots: BookingSlot[];
}

export interface Appointment {
    /** Mã lịch LH-YYYYMMDD-NNN (lịch cũ từ chatbot có thể là LB-…). */
    code: string;
    serviceCode: string;
    serviceName: string;
    durationMinutes: number;
    startsAt: string;
    endsAt: string;
    status: AppointmentStatus;
    note: string | null;
    cancelReason: string | null;
    cancelledBy: AppointmentCancelledBy | null;
    source: AppointmentSource;
    customerName: string;
    customerEmail: string | null;
    customerPhone: string | null;
    /** Phòng tư vấn của lịch (tính từ Cài đặt `booking.rooms`); BFF cũ chưa trả thì chuỗi rỗng. */
    roomName: string;
    createdAt: string;
    /**
     * Khách còn được TỰ đổi giờ / huỷ (lịch confirmed, còn trước giờ hẹn ít nhất leadMinutes).
     * Nhân viên không dựa vào hai cờ này: nhân viên đổi / huỷ được mọi lịch `confirmed`.
     */
    canReschedule: boolean;
    canCancel: boolean;
}

/**
 * `POST /appointments`. Khách gửi lại đúng dịch vụ + giờ của một lịch đang có: BFF không tạo lịch mới,
 * không gửi email nữa mà trả lại lịch cũ với `alreadyBooked: true`.
 */
export interface CreatedAppointment extends Appointment {
    alreadyBooked: boolean;
}

/** Lịch hẹn ở route nhân viên: thêm ghế (= phòng tư vấn thứ mấy, từ 1; lịch huỷ vẫn giữ ghế) và mã khách. */
export interface StaffAppointment extends Appointment {
    seat: number;
    customerCode: string;
}

/** Lưới lịch lấy từ Cài đặt (`schedule` của `GET /staff/appointments`). */
export interface StaffSchedule {
    /** HH:mm giờ Việt Nam. */
    open: string;
    close: string;
    slotMinutes: number;
    /** Số phòng tư vấn (= rooms.length). */
    consultants: number;
    /** Ghế i = rooms[i - 1]. */
    rooms: string[];
    timezone: string;
}

/** `GET /staff/appointments?from=&to=` (khoảng tối đa 7 ngày, tính cả hai đầu). */
export interface StaffScheduleResult {
    from: string;
    to: string;
    schedule: StaffSchedule;
    items: StaffAppointment[];
}

/** Thân `POST /staff/appointments`: nhân viên đặt hộ khách đã có tài khoản. */
export interface StaffCreateAppointmentPayload {
    /** Mã khách dạng KH0001. */
    customerCode: string;
    serviceCode: string;
    /** ISO có múi giờ, ví dụ 2026-12-01T09:00:00+07:00. */
    startsAt: string;
    /** Phòng (ghế) cụ thể, từ 1; bỏ trống thì backend chọn phòng trống. */
    seat?: number;
    note?: string;
}

export interface CreateAppointmentPayload {
    serviceCode: string;
    startsAt: string;
    note?: string;
}

export interface StaffAppointmentUpdatePayload {
    action: StaffAppointmentAction;
    reason?: string;
    startsAt?: string;
}

export const APPOINTMENT_STATUS_LABEL: Record<AppointmentStatus, string> = {
    confirmed: "Đã đặt",
    completed: "Đã đến",
    cancelled: "Đã huỷ",
    no_show: "Không đến",
};

export const APPOINTMENT_SOURCE_LABEL: Record<AppointmentSource, string> = {
    web: "Website",
    chatbot: "Trợ lý AI",
    staff: "Nhân viên",
};

/** Nhãn nguồn kèm biểu tượng, dùng ở lịch nhân viên và chú thích (đúng như bản mẫu đã duyệt). */
export const APPOINTMENT_SOURCE_TAG: Record<AppointmentSource, string> = {
    web: "🌐 Web",
    chatbot: "🤖 Trợ lý AI",
    staff: "🧑‍💼 Nhân viên",
};

export const appointmentStatusLabel = (status: string) =>
    APPOINTMENT_STATUS_LABEL[status as AppointmentStatus] ?? status;
