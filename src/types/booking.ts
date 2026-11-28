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
    createdAt: string;
    /** Khách còn được đổi giờ (lịch confirmed, còn trước giờ hẹn ít nhất leadMinutes). */
    canReschedule: boolean;
    canCancel: boolean;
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

export const appointmentStatusLabel = (status: string) =>
    APPOINTMENT_STATUS_LABEL[status as AppointmentStatus] ?? status;
