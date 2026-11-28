"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
    daysBetween,
    displayDayMonth,
    longDateLabel,
    shiftDate,
    weekdayIndex,
    weekdayShort,
} from "../../lib/bookingTime";

interface BookingDatePickerProps {
    /** Ngày đang chọn (YYYY-MM-DD) hoặc chuỗi rỗng. */
    value: string;
    onChange: (date: string) => void;
    /** Hôm nay theo giờ VN. */
    today: string;
    /** Ngày xa nhất được đặt = hôm nay + maxDaysAhead. */
    maxDate: string;
    /** "auto": dải ngày trên mobile, lịch tháng trên desktop; "strip": luôn là dải ngày (trong hộp thoại hẹp). */
    variant?: "auto" | "strip";
}

const WEEK_HEADERS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
const MONTH_LABEL = (year: number, month: number) => `Tháng ${month}/${year}`;

const monthOf = (date: string) => date.slice(0, 7);
const firstOfMonth = (month: string) => `${month}-01`;
const shiftMonth = (month: string, delta: number) => {
    const [year, mon] = month.split("-").map(Number);
    const date = new Date(Date.UTC(year, mon - 1 + delta, 1));
    return date.toISOString().slice(0, 7);
};

/**
 * Chọn ngày hẹn. Ngày ngoài phạm vi [hôm nay, hôm nay + maxDaysAhead] mờ và không bấm được.
 * Mỗi ô là một nút có nhãn đầy đủ ("Thứ 3, 01/12/2026") và aria-pressed cho ngày đang chọn.
 */
export default function BookingDatePicker({ value, onChange, today, maxDate, variant = "auto" }: BookingDatePickerProps) {
    return (
        <div>
            <div className={variant === "auto" ? "md:hidden" : ""}>
                <DateStrip value={value} onChange={onChange} today={today} maxDate={maxDate} />
            </div>
            {variant === "auto" ? (
                <div className="hidden md:block">
                    <MonthCalendar value={value} onChange={onChange} today={today} maxDate={maxDate} />
                </div>
            ) : null}
        </div>
    );
}

function DateStrip({ value, onChange, today, maxDate }: Omit<BookingDatePickerProps, "variant">) {
    const days = useMemo(() => {
        const total = Math.max(0, daysBetween(today, maxDate));
        return Array.from({ length: total + 1 }, (_, index) => shiftDate(today, index));
    }, [today, maxDate]);
    const selectedRef = useRef<HTMLButtonElement>(null);

    // Đưa ngày đang chọn vào giữa dải (mở lại từ URL hoặc khi chọn gợi ý "ngày kế tiếp").
    useEffect(() => {
        selectedRef.current?.scrollIntoView({ block: "nearest", inline: "center" });
    }, [value]);

    return (
        <div
            role="group"
            aria-label="Chọn ngày hẹn"
            className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-2 pt-1 [scrollbar-width:thin]">
            {days.map((day) => {
                const selected = day === value;
                const diff = daysBetween(today, day);
                const top = diff === 0 ? "Hôm nay" : diff === 1 ? "Ngày mai" : weekdayShort(day);
                const weekend = weekdayIndex(day) === 0 || weekdayIndex(day) === 6;
                return (
                    <button
                        key={day}
                        ref={selected ? selectedRef : undefined}
                        type="button"
                        aria-pressed={selected}
                        aria-label={longDateLabel(day, today)}
                        onClick={() => onChange(day)}
                        className={`flex min-w-[68px] shrink-0 snap-start flex-col items-center rounded-2xl border px-2 py-2.5 text-center outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#F06C98] focus-visible:ring-offset-2 ${
                            selected
                                ? "border-[#F06C98] bg-[#F06C98] text-white shadow-[0_8px_18px_rgba(240,108,152,0.28)]"
                                : "border-[#EADDE2] bg-white text-[#2B1B24] hover:border-[#F999B7]"
                        }`}>
                        <span
                            className={`text-[11px] font-semibold ${
                                selected ? "text-white/90" : weekend ? "text-[#D84478]" : "text-[#7A6A70]"
                            }`}>
                            {top}
                        </span>
                        <span className="mt-0.5 text-base font-bold">{displayDayMonth(day)}</span>
                    </button>
                );
            })}
        </div>
    );
}

function MonthCalendar({ value, onChange, today, maxDate }: Omit<BookingDatePickerProps, "variant">) {
    const firstMonth = monthOf(today);
    const lastMonth = monthOf(maxDate);
    // Hiện 2 tháng cạnh nhau khi khoảng nhận đặt vắt sang tháng sau (ví dụ hôm nay là cuối tháng).
    const [month, setMonth] = useState(() => monthOf(value || today));
    useEffect(() => {
        if (value) setMonth((current) => (monthOf(value) === current || monthOf(value) === shiftMonth(current, 1) ? current : monthOf(value)));
    }, [value]);
    const months = month < lastMonth ? [month, shiftMonth(month, 1)] : [month];
    const canPrev = month > firstMonth;
    const canNext = shiftMonth(month, months.length - 1) < lastMonth;

    return (
        <div className="rounded-2xl border border-[#F4DEE6] bg-white p-4">
            <div className="flex items-center justify-between">
                <button
                    type="button"
                    onClick={() => setMonth((current) => shiftMonth(current, -1))}
                    disabled={!canPrev}
                    aria-label="Tháng trước"
                    className="grid h-9 w-9 place-items-center rounded-full text-[#574650] outline-none hover:bg-[#FFF0F5] focus-visible:ring-2 focus-visible:ring-[#F06C98] disabled:opacity-30">
                    <ChevronLeft size={18} aria-hidden="true" />
                </button>
                <p className="text-xs text-[#7A6A70]">
                    Nhận đặt tới {longDateLabel(maxDate, today).replace(/^(Hôm nay|Ngày mai), /, "")}
                </p>
                <button
                    type="button"
                    onClick={() => setMonth((current) => shiftMonth(current, 1))}
                    disabled={!canNext}
                    aria-label="Tháng sau"
                    className="grid h-9 w-9 place-items-center rounded-full text-[#574650] outline-none hover:bg-[#FFF0F5] focus-visible:ring-2 focus-visible:ring-[#F06C98] disabled:opacity-30">
                    <ChevronRight size={18} aria-hidden="true" />
                </button>
            </div>
            <div className={`mt-2 grid gap-6 ${months.length > 1 ? "lg:grid-cols-2" : ""}`}>
                {months.map((item) => (
                    <MonthGrid key={item} month={item} value={value} onChange={onChange} today={today} maxDate={maxDate} />
                ))}
            </div>
        </div>
    );
}

function MonthGrid({
    month,
    value,
    onChange,
    today,
    maxDate,
}: {
    month: string;
    value: string;
    onChange: (date: string) => void;
    today: string;
    maxDate: string;
}) {
    const cells = useMemo(() => {
        const first = firstOfMonth(month);
        // Tuần bắt đầu từ thứ 2: số ô trống đầu tháng.
        const lead = (weekdayIndex(first) + 6) % 7;
        const daysInMonth = daysBetween(first, firstOfMonth(shiftMonth(month, 1)));
        const list: (string | null)[] = Array.from({ length: lead }, () => null);
        for (let index = 0; index < daysInMonth; index += 1) list.push(shiftDate(first, index));
        while (list.length % 7) list.push(null);
        return list;
    }, [month]);
    const [year, mon] = month.split("-").map(Number);

    return (
        <div>
            <p className="text-center text-sm font-bold text-[#2B1B24]">{MONTH_LABEL(year, mon)}</p>
            <div className="mt-2 grid grid-cols-7 gap-1 text-center" aria-hidden="true">
                {WEEK_HEADERS.map((label) => (
                    <span key={label} className="py-1 text-[11px] font-semibold text-[#9A8890]">
                        {label}
                    </span>
                ))}
            </div>
            <div role="group" aria-label={`Chọn ngày hẹn, ${MONTH_LABEL(year, mon)}`} className="grid grid-cols-7 gap-1">
                {cells.map((day, index) => {
                    if (!day) return <span key={`empty-${index}`} />;
                    const inRange = day >= today && day <= maxDate;
                    const selected = day === value;
                    const isToday = day === today;
                    return (
                        <button
                            key={day}
                            type="button"
                            disabled={!inRange}
                            aria-pressed={selected}
                            aria-current={isToday ? "date" : undefined}
                            aria-label={`${longDateLabel(day, today)}${inRange ? "" : " (ngoài thời gian nhận đặt)"}`}
                            onClick={() => onChange(day)}
                            className={`relative mx-auto grid h-10 w-10 place-items-center rounded-full text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#F06C98] focus-visible:ring-offset-1 ${
                                selected
                                    ? "bg-[#F06C98] font-bold text-white shadow-[0_6px_14px_rgba(240,108,152,0.3)]"
                                    : inRange
                                      ? "bg-[#FFF5F8] font-semibold text-[#2B1B24] hover:bg-[#FFE3EC]"
                                      : "cursor-not-allowed text-[#D5CBCF]"
                            }`}>
                            {Number(day.slice(8))}
                            {isToday && !selected ? (
                                <span className="absolute bottom-1 h-1 w-1 rounded-full bg-[#F06C98]" aria-hidden="true" />
                            ) : null}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}
