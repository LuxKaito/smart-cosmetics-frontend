"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarSearch, Moon, RefreshCw, Sun, Sunrise } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useBookingSlots } from "../../hooks/useBooking";
import {
    DAY_PART_LABEL,
    dayPartOf,
    daysBetween,
    longDateLabel,
    shiftDate,
    vnTimeOf,
    type DayPart,
} from "../../lib/bookingTime";
import { bookingErrorMessage, bookingService } from "../../services/bookingService";
import type { Appointment, BookingSlot } from "../../types/booking";

interface BookingSlotGridProps {
    service: string;
    date: string;
    today: string;
    maxDate: string;
    /** startsAt của khung đang chọn. */
    selected?: string;
    onSelect: (slot: BookingSlot) => void;
    /** Chuyển sang ngày khác (gợi ý ngày kế tiếp còn giờ trống). */
    onPickDate: (date: string) => void;
    /** Thông báo phía trên lưới, ví dụ "khung vừa hết chỗ". */
    notice?: string;
    /**
     * Lịch của chính khách (trang đặt lịch mới): khung chồng giờ một lịch `confirmed` hiện "Lịch của bạn" và không
     * bấm được. Màn đổi giờ không truyền: backend đã bỏ qua chính lịch đang đổi.
     */
    myAppointments?: Appointment[];
}

const PART_ICON: Record<DayPart, LucideIcon> = { morning: Sunrise, afternoon: Sun, evening: Moon };
const PARTS: DayPart[] = ["morning", "afternoon", "evening"];
/** Tìm tối đa 7 ngày tiếp theo khi ngày đang xem không còn giờ trống. */
const SUGGEST_LOOKAHEAD_DAYS = 7;

/** Lịch `confirmed` của khách chồng giờ với khung (dùng chung cho lưới giờ và bước xác nhận của trang đặt lịch). */
export const ownAppointmentAt = (slot: BookingSlot, appointments?: Appointment[]) => {
    if (!appointments?.length) return undefined;
    const start = Date.parse(slot.startsAt);
    const end = Date.parse(slot.endsAt);
    return appointments.find((appointment) => {
        if (appointment.status !== "confirmed") return false;
        const ownStart = Date.parse(appointment.startsAt);
        const ownEnd = Date.parse(appointment.endsAt);
        if (Number.isNaN(end) || Number.isNaN(ownEnd)) return ownStart === start;
        return start < ownEnd && ownStart < end;
    });
};

/**
 * Lưới giờ chia Sáng / Chiều / Tối. Ô hết chỗ (hoặc đã quá hạn đặt trước) mờ, gạch ngang và không bấm được;
 * ô trùng lịch của chính khách ghi "Lịch của bạn" và cũng không bấm được.
 * Đang tải: khung xương; không còn giờ trống: gợi ý ngày gần nhất còn chỗ.
 */
export default function BookingSlotGrid({
    service,
    date,
    today,
    maxDate,
    selected,
    onSelect,
    onPickDate,
    notice,
    myAppointments,
}: BookingSlotGridProps) {
    const slotsQuery = useBookingSlots(service, date);
    // keepPreviousData giữ lưới ngày cũ khi đổi ngày: chỉ dùng khi đúng ngày đang xem.
    const fresh = slotsQuery.data && slotsQuery.data.date === date && !slotsQuery.isPlaceholderData;
    const slots = useMemo(() => (fresh ? slotsQuery.data?.slots ?? [] : []), [fresh, slotsQuery.data]);
    const groups = useMemo(() => {
        const map: Record<DayPart, BookingSlot[]> = { morning: [], afternoon: [], evening: [] };
        slots.forEach((slot) => map[dayPartOf(vnTimeOf(slot.startsAt))].push(slot));
        return PARTS.filter((part) => map[part].length).map((part) => ({ part, slots: map[part] }));
    }, [slots]);
    // Khung còn chỗ nhưng trùng lịch của chính khách thì không tính là giờ trống.
    const isOpen = (slot: BookingSlot) => slot.available && !ownAppointmentAt(slot, myAppointments);
    const freeCount = slots.filter(isOpen).length;
    const noFree = Boolean(fresh) && freeCount === 0;
    const ownKey = (myAppointments ?? []).map((appointment) => `${appointment.code}:${appointment.status}`).join(",");

    // Gợi ý ngày kế tiếp còn chỗ: hỏi lần lượt các ngày sau (tối đa 7 ngày, không vượt maxDate).
    const suggestion = useQuery({
        queryKey: ["booking", "next-free-day", service, date, maxDate, ownKey],
        enabled: noFree && date < maxDate,
        staleTime: 30_000,
        queryFn: async () => {
            const limit = Math.min(SUGGEST_LOOKAHEAD_DAYS, daysBetween(date, maxDate));
            for (let offset = 1; offset <= limit; offset += 1) {
                const day = shiftDate(date, offset);
                const result = await bookingService.slots(service, day);
                if (result.slots.some(isOpen)) return day;
            }
            return null;
        },
    });

    if (slotsQuery.isError && !fresh) {
        return (
            <div role="alert" className="rounded-2xl border border-[#FFD4E1] bg-white p-5 text-sm text-[#BE123C]">
                <p>{bookingErrorMessage(slotsQuery.error, "Không tải được giờ trống. Bạn thử lại nhé.")}</p>
                <button
                    type="button"
                    onClick={() => void slotsQuery.refetch()}
                    className="mt-3 inline-flex h-10 items-center gap-2 rounded-xl border border-[#F06C98] px-4 font-semibold text-[#B8325F] outline-none focus-visible:ring-2 focus-visible:ring-[#F06C98]">
                    <RefreshCw size={16} aria-hidden="true" /> Thử lại
                </button>
            </div>
        );
    }

    if (!fresh) {
        return (
            <div aria-busy="true" aria-label="Đang tải giờ trống" className="space-y-5">
                {[0, 1].map((group) => (
                    <div key={group}>
                        <div className="h-4 w-20 rounded bg-[#F6E9EE] motion-safe:animate-pulse" />
                        <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-5">
                            {Array.from({ length: 8 }, (_, index) => (
                                <div key={index} className="h-11 rounded-xl bg-[#FBF1F5] motion-safe:animate-pulse" />
                            ))}
                        </div>
                    </div>
                ))}
            </div>
        );
    }

    return (
        <div className="space-y-5">
            {notice ? (
                <p role="alert" className="rounded-xl bg-[#FFF1F2] px-4 py-3 text-sm text-[#BE123C]">
                    {notice}
                </p>
            ) : null}

            <p className="sr-only" aria-live="polite">
                {noFree ? "Ngày này không còn giờ trống." : `Còn ${freeCount} khung giờ trống.`}
            </p>

            {noFree ? (
                <div className="rounded-2xl border border-dashed border-[#FFD4E1] bg-[#FFF7FA] p-5 text-center">
                    <CalendarSearch className="mx-auto h-8 w-8 text-[#F06C98]" aria-hidden="true" />
                    <p className="mt-2 text-sm font-semibold text-[#2B1B24]">
                        {slots.length ? "Ngày này đã kín lịch." : "Ngày này cửa hàng không nhận lịch."}
                    </p>
                    {suggestion.isFetching ? (
                        <p className="mt-1 text-sm text-[#7A6A70]">Đang tìm ngày gần nhất còn chỗ…</p>
                    ) : suggestion.data ? (
                        <button
                            type="button"
                            onClick={() => onPickDate(suggestion.data as string)}
                            className="mt-3 inline-flex h-11 items-center rounded-xl bg-[#F06C98] px-5 text-sm font-bold text-white outline-none hover:bg-[#D84478] focus-visible:ring-2 focus-visible:ring-[#F06C98] focus-visible:ring-offset-2">
                            Xem {longDateLabel(suggestion.data, today)}
                        </button>
                    ) : date < maxDate ? (
                        <button
                            type="button"
                            onClick={() => onPickDate(shiftDate(date, 1))}
                            className="mt-3 inline-flex h-11 items-center rounded-xl border border-[#F06C98] px-5 text-sm font-bold text-[#B8325F] outline-none focus-visible:ring-2 focus-visible:ring-[#F06C98]">
                            Thử ngày kế tiếp
                        </button>
                    ) : (
                        <p className="mt-1 text-sm text-[#7A6A70]">Bạn chọn ngày khác trong lịch giúp LuxBerry nhé.</p>
                    )}
                </div>
            ) : null}

            {groups.map(({ part, slots: partSlots }) => {
                const Icon = PART_ICON[part];
                const headingId = `slot-part-${part}`;
                const free = partSlots.filter(isOpen).length;
                return (
                    <section key={part} aria-labelledby={headingId}>
                        <h3 id={headingId} className="flex items-center gap-2 text-sm font-bold text-[#2B1B24]">
                            <Icon size={16} className="text-[#F06C98]" aria-hidden="true" />
                            {DAY_PART_LABEL[part]}
                            <span className="text-xs font-normal text-[#7A6A70]">
                                {free ? `${free} giờ trống` : "hết chỗ"}
                            </span>
                        </h3>
                        <div
                            role="group"
                            aria-labelledby={headingId}
                            className="mt-2.5 grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-5">
                            {partSlots.map((slot) => {
                                const time = vnTimeOf(slot.startsAt);
                                const isSelected = slot.startsAt === selected;
                                const own = slot.available ? ownAppointmentAt(slot, myAppointments) : undefined;
                                return (
                                    <button
                                        key={slot.startsAt}
                                        type="button"
                                        disabled={!slot.available || Boolean(own)}
                                        aria-pressed={isSelected}
                                        aria-label={`${time}${own ? ", bạn đã có lịch giờ này" : slot.available ? "" : ", hết chỗ"}`}
                                        title={own ? `Bạn đã có lịch ${own.code} giờ này` : undefined}
                                        onClick={() => onSelect(slot)}
                                        className={`flex h-11 flex-col items-center justify-center rounded-xl border text-sm font-semibold tabular-nums leading-tight outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#F06C98] focus-visible:ring-offset-2 ${
                                            isSelected
                                                ? "border-[#F06C98] bg-[#F06C98] text-white shadow-[0_8px_18px_rgba(240,108,152,0.28)]"
                                                : own
                                                  ? "cursor-not-allowed border-[#F9C6D7] bg-[#FFF0F5] text-[#B8325F]"
                                                  : slot.available
                                                    ? "border-[#EADDE2] bg-white text-[#2B1B24] hover:border-[#F06C98] hover:bg-[#FFF5F8]"
                                                    : "cursor-not-allowed border-dashed border-[#EFE6EA] bg-[#FAF8F9] text-[#C4B8BD] line-through"
                                        }`}>
                                        {time}
                                        {own ? (
                                            <span aria-hidden="true" className="text-[10px] font-medium">
                                                Lịch của bạn
                                            </span>
                                        ) : null}
                                    </button>
                                );
                            })}
                        </div>
                    </section>
                );
            })}

            {slotsQuery.isFetching ? (
                <p className="text-xs text-[#7A6A70]" aria-live="polite">
                    Đang cập nhật giờ trống…
                </p>
            ) : null}
        </div>
    );
}
