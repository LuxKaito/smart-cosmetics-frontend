import { Check, Clock3, UserX, X, type LucideIcon } from "lucide-react";
import { vnTimeOf } from "../../../lib/bookingTime";
import {
    APPOINTMENT_SOURCE_LABEL,
    APPOINTMENT_SOURCE_TAG,
    APPOINTMENT_STATUS_LABEL,
    type AppointmentStatus,
    type StaffAppointment,
} from "../../../types/booking";
import { shortName } from "./scheduleModel";

// Phần hiển thị trong một ô lịch (thẻ lịch, ô "đang tư vấn", thẻ mini của chế độ Tuần). Không phải nút: ô cha là nút.
// Màu theo bản mẫu đã duyệt; chữ luôn màu đậm để đạt tương phản AA, trạng thái còn có biểu tượng / gạch ngang.

export const STATUS_STYLE: Record<AppointmentStatus, { card: string; stripe: string; icon: LucideIcon }> = {
    confirmed: { card: "border-[#F2A6BF] bg-[#FFF0F5]", stripe: "border-[#F2A6BF]", icon: Clock3 },
    completed: { card: "border-[#9BD3AE] bg-[#EEF8F1]", stripe: "border-[#9BD3AE]", icon: Check },
    no_show: { card: "border-[#F3C08A] bg-[#FFF6EC]", stripe: "border-[#F3C08A]", icon: UserX },
    cancelled: { card: "border-[#D5CDD1] bg-[#F6F4F5] text-[#6F6369]", stripe: "border-[#D5CDD1]", icon: X },
};

/** Câu đọc cho trình đọc màn hình: "14:30, Phòng tư vấn 1, Soi da 1:1, Lê H. Vy, Đã đặt, nguồn Trợ lý AI". */
export const appointmentLabel = (item: StaffAppointment, roomName: string) =>
    [
        `${vnTimeOf(item.startsAt)}–${vnTimeOf(item.endsAt)}`,
        roomName,
        item.serviceName,
        item.customerName || "Khách",
        APPOINTMENT_STATUS_LABEL[item.status],
        `nguồn ${APPOINTMENT_SOURCE_LABEL[item.source]}`,
    ].join(", ");

export function SourceTag({ item, compact = false }: { item: StaffAppointment; compact?: boolean }) {
    return (
        <span
            className={`shrink-0 rounded-md border border-[#F3DCE4] bg-white/90 font-semibold text-[#4A3A42] ${
                compact ? "px-1 text-[10px]" : "px-1.5 text-[10.5px]"
            }`}>
            {compact ? APPOINTMENT_SOURCE_TAG[item.source].split(" ")[0] : APPOINTMENT_SOURCE_TAG[item.source]}
        </span>
    );
}

/** Thẻ lịch nằm trọn trong ô bắt đầu: dòng 1 giờ + nguồn, dòng 2 dịch vụ · thời lượng · khách. */
export function AppointmentCard({ item, selected }: { item: StaffAppointment; selected: boolean }) {
    const style = STATUS_STYLE[item.status];
    const Icon = style.icon;
    return (
        <span
            className={`flex h-full w-full flex-col justify-center gap-0.5 overflow-hidden rounded-lg border-[1.5px] px-2.5 py-1 text-left text-[#2B1B24] motion-safe:transition-shadow ${style.card} ${
                selected ? "shadow-[0_0_0_2px_#fff,0_0_0_4px_#B14063]" : "group-hover:shadow-[0_4px_12px_rgba(177,64,99,0.15)]"
            }`}>
            <span className="flex min-w-0 items-center justify-between gap-1.5">
                <span className="flex min-w-0 items-center gap-1 truncate text-[13px] font-extrabold tabular-nums">
                    {item.status !== "confirmed" ? <Icon size={13} strokeWidth={2.4} className="shrink-0" aria-hidden="true" /> : null}
                    {vnTimeOf(item.startsAt)} – {vnTimeOf(item.endsAt)}
                </span>
                <SourceTag item={item} />
            </span>
            <span className="truncate text-[12.5px] font-semibold">
                {item.serviceName}
                {item.durationMinutes ? ` · ${item.durationMinutes}′` : ""}
                <span className="font-normal text-[#6E5D65]"> · {item.customerName || "Khách"}</span>
            </span>
        </span>
    );
}

/** Ô kế tiếp của lịch dài hơn một khung: sọc nhạt cùng màu, ghi "đang tư vấn". */
export function ContinuationStripe({ item }: { item: StaffAppointment }) {
    return (
        <span
            className={`grid h-full w-full place-items-center overflow-hidden rounded-lg border-[1.5px] border-dashed px-2 text-center text-[11.5px] text-[#6E5D65] ${STATUS_STYLE[item.status].stripe}`}
            style={{
                backgroundImage: "repeating-linear-gradient(135deg, transparent 0 6px, rgba(242,166,191,0.2) 6px 12px)",
            }}>
            <span className="w-full truncate">đang tư vấn · {item.customerName || "Khách"}</span>
        </span>
    );
}

/** Thẻ mini của chế độ Tuần (mỗi thẻ = một phòng, cùng kích thước). */
export function MiniCard({ item, selected }: { item: StaffAppointment; selected: boolean }) {
    const style = STATUS_STYLE[item.status];
    const Icon = style.icon;
    return (
        <span
            data-code={item.code}
            className={`flex h-full min-w-0 flex-1 flex-col justify-center overflow-hidden rounded-md border-[1.5px] px-1.5 text-left leading-tight text-[#2B1B24] ${style.card} ${
                selected ? "shadow-[0_0_0_2px_#fff,0_0_0_3px_#B14063]" : ""
            }`}>
            <span className="flex min-w-0 items-center gap-0.5 truncate text-[11px] font-extrabold tabular-nums">
                {item.status !== "confirmed" ? <Icon size={11} strokeWidth={2.6} className="shrink-0" aria-hidden="true" /> : null}
                {vnTimeOf(item.startsAt)}
            </span>
            <span className="truncate text-[10.5px]">{shortName(item.customerName)}</span>
        </span>
    );
}
