import { appointmentStatusLabel } from "../../types/booking";

const statusClass: Record<string, string> = {
    confirmed: "bg-[#FFF0F5] text-[#B8325F]",
    completed: "bg-emerald-50 text-emerald-700",
    cancelled: "bg-gray-100 text-gray-600",
    no_show: "bg-amber-50 text-amber-700",
};

/** Nhãn trạng thái lịch hẹn dùng chung cho trang của khách và của nhân viên (cùng chữ, cùng màu). */
export default function AppointmentStatusBadge({ status }: { status: string }) {
    return (
        <span
            className={`inline-flex shrink-0 items-center rounded-full px-3 py-1 text-xs font-semibold ${
                statusClass[status] ?? "bg-gray-100 text-gray-600"
            }`}>
            {appointmentStatusLabel(status)}
        </span>
    );
}
