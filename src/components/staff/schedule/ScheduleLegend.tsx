import { APPOINTMENT_SOURCE_TAG, APPOINTMENT_STATUS_LABEL, type AppointmentStatus } from "../../../types/booking";
import { STATUS_STYLE } from "./AppointmentCell";

const STATUSES: AppointmentStatus[] = ["confirmed", "completed", "no_show", "cancelled"];

/** Chú thích ngay trên lưới: ô màu 4 trạng thái (kèm biểu tượng, đã huỷ gạch ngang) rồi 3 nguồn đặt. */
export default function ScheduleLegend() {
    return (
        <ul
            aria-label="Chú thích lịch"
            className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-1 text-xs text-[#6E5D65]">
            {STATUSES.map((status) => {
                const Icon = STATUS_STYLE[status].icon;
                return (
                    <li key={status} className="flex items-center gap-1.5">
                        <span
                            aria-hidden="true"
                            className={`grid h-4 w-4 place-items-center rounded border-[1.5px] ${STATUS_STYLE[status].card}`}>
                            <Icon size={10} strokeWidth={2.6} />
                        </span>
                        <span className={status === "cancelled" ? "line-through" : ""}>{APPOINTMENT_STATUS_LABEL[status]}</span>
                    </li>
                );
            })}
            <li aria-hidden="true" className="hidden h-3 w-px bg-[#EADDE2] sm:block" />
            <li className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-semibold">Nguồn:</span>
                <span>{APPOINTMENT_SOURCE_TAG.web}</span>
                <span aria-hidden="true">·</span>
                <span>{APPOINTMENT_SOURCE_TAG.chatbot}</span>
                <span aria-hidden="true">·</span>
                <span>{APPOINTMENT_SOURCE_TAG.staff}</span>
            </li>
        </ul>
    );
}
