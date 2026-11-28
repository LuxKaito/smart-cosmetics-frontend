import { apiRequest } from "../lib/apiClient";
import type {
    StaffAppointment,
    StaffAppointmentListResult,
    StaffAppointmentOutcome,
} from "../types/staff";
import { cleanStaffQuery } from "./staffShared";

/** Hôm nay theo giờ Việt Nam (YYYY-MM-DD), không phụ thuộc múi giờ của máy đang mở trang. */
export const vietnamToday = (now: Date = new Date()): string =>
    new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Ho_Chi_Minh",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(now);

export const staffAppointmentService = {
    /** Mọi lịch hẹn trong một ngày (bỏ trống = hôm nay theo giờ Việt Nam), xếp theo giờ bắt đầu. */
    async list(date?: string): Promise<StaffAppointmentListResult> {
        const data = await apiRequest<StaffAppointmentListResult>({
            url: "/staff/appointments",
            params: cleanStaffQuery({ date }),
        });
        return { date: data.date || date || "", items: data.items || [] };
    },
    /** Chốt kết quả buổi hẹn: completed = khách đã đến, no_show = khách không đến. */
    async updateStatus(id: string, status: StaffAppointmentOutcome): Promise<StaffAppointment> {
        const data = await apiRequest<{ appointment: StaffAppointment }>({
            url: `/staff/appointments/${encodeURIComponent(id)}`,
            method: "PATCH",
            data: { status },
        });
        return data.appointment;
    },
};
