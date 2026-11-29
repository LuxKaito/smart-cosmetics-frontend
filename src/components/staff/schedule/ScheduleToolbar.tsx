"use client";

import { ChevronLeft, ChevronRight, RefreshCw, UserPlus } from "lucide-react";
import { displayDate, displayDayMonth, longDateLabel, shiftDate, weekdayLabel, weekdayShort } from "../../../lib/bookingTime";
import { SCHEDULE_VIEWS, VIEW_LABEL, type ScheduleCounts, type ScheduleView } from "./scheduleModel";

interface ScheduleToolbarProps {
    view: ScheduleView;
    date: string;
    today: string;
    from: string;
    to: string;
    counts: ScheduleCounts | null;
    refreshing: boolean;
    onViewChange: (view: ScheduleView) => void;
    onDateChange: (date: string) => void;
    onRefresh: () => void;
    onBook: () => void;
}

const navButton =
    "grid h-10 w-10 shrink-0 place-items-center rounded-[10px] border border-[#F3DCE4] bg-white text-[#2B1B24] outline-none hover:bg-[#FFF4F7] focus-visible:ring-2 focus-visible:ring-[#B14063]";

/** Thanh công cụ: ‹ ngày / tuần ›, Hôm nay, chọn ngày, Ngày / Tuần / Danh sách, ô đếm, Đặt hộ khách. */
export default function ScheduleToolbar({
    view,
    date,
    today,
    from,
    to,
    counts,
    refreshing,
    onViewChange,
    onDateChange,
    onRefresh,
    onBook,
}: ScheduleToolbarProps) {
    const step = view === "week" ? 7 : 1;
    const unit = view === "week" ? "tuần" : "ngày";
    const isCurrent = view === "week" ? today >= from && today <= to : date === today;
    const title =
        view === "week"
            ? `${displayDayMonth(from)} – ${displayDate(to)}`
            : `${date === today ? "Hôm nay, " : ""}${weekdayLabel(date)}, ${displayDate(date)}`;
    const scope = view === "week" ? (isCurrent ? "Tuần này" : "Tuần") : date === today ? "Hôm nay" : `Ngày ${displayDayMonth(date)}`;

    return (
        <div className="space-y-3 rounded-[14px] border border-[#F3DCE4] bg-white p-3">
            <div className="flex flex-wrap items-center gap-2">
                <div className="flex min-w-0 items-center gap-1.5">
                    <button type="button" onClick={() => onDateChange(shiftDate(date, -step))} className={navButton} aria-label={`${unit[0].toUpperCase()}${unit.slice(1)} trước`}>
                        <ChevronLeft size={18} aria-hidden="true" />
                    </button>
                    <h2 className="min-w-0 truncate px-1 font-sans text-[15px] font-extrabold text-[#2B1B24] sm:text-base" aria-live="polite" title={view === "week" ? title : longDateLabel(date, today)}>
                        <span className={view === "week" ? "" : "hidden sm:inline"}>{title}</span>
                        {view === "week" ? null : (
                            <span className="sm:hidden">
                                {date === today ? "Hôm nay, " : ""}
                                {weekdayShort(date)} {displayDate(date)}
                            </span>
                        )}
                    </h2>
                    <button type="button" onClick={() => onDateChange(shiftDate(date, step))} className={navButton} aria-label={`${unit[0].toUpperCase()}${unit.slice(1)} sau`}>
                        <ChevronRight size={18} aria-hidden="true" />
                    </button>
                </div>
                <button
                    type="button"
                    onClick={() => onDateChange(today)}
                    disabled={isCurrent}
                    className="h-10 rounded-[10px] border border-[#F3DCE4] bg-white px-3 text-sm font-semibold text-[#2B1B24] outline-none hover:bg-[#FFF4F7] focus-visible:ring-2 focus-visible:ring-[#B14063] disabled:opacity-50">
                    Hôm nay
                </button>
                <label className="relative">
                    <span className="sr-only">Chọn ngày xem lịch</span>
                    <input
                        type="date"
                        value={date}
                        onChange={(event) => {
                            if (event.target.value) onDateChange(event.target.value);
                        }}
                        className="h-10 w-[150px] rounded-[10px] border border-[#F3DCE4] bg-white px-2.5 text-sm text-[#2B1B24] outline-none focus-visible:ring-2 focus-visible:ring-[#B14063]"
                    />
                </label>
                <div role="group" aria-label="Chế độ xem" className="inline-flex overflow-hidden rounded-[10px] border border-[#F3DCE4]">
                    {SCHEDULE_VIEWS.map((item) => (
                        <button
                            key={item}
                            type="button"
                            aria-pressed={view === item}
                            onClick={() => onViewChange(item)}
                            className={`h-10 px-3.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#B14063] ${
                                view === item ? "bg-[#B14063] font-bold text-white" : "bg-white text-[#2B1B24] hover:bg-[#FFF4F7]"
                            }`}>
                            {VIEW_LABEL[item]}
                        </button>
                    ))}
                </div>
                <div className="ml-auto flex items-center gap-2">
                    <button
                        type="button"
                        onClick={onRefresh}
                        disabled={refreshing}
                        className={navButton}
                        aria-label="Tải lại lịch"
                        title="Tải lại lịch">
                        <RefreshCw size={16} className={refreshing ? "motion-safe:animate-spin" : ""} aria-hidden="true" />
                    </button>
                    <button
                        type="button"
                        onClick={onBook}
                        className="flex h-10 items-center gap-2 rounded-[10px] bg-[#B14063] px-4 text-sm font-bold text-white outline-none hover:bg-[#9A3354] focus-visible:ring-2 focus-visible:ring-[#B14063] focus-visible:ring-offset-2">
                        <UserPlus size={16} aria-hidden="true" />
                        Đặt hộ khách
                    </button>
                </div>
            </div>
            {counts ? (
                <ul aria-label="Số lịch" className="flex flex-wrap gap-2 text-[13px] text-[#2B1B24]">
                    <li className="rounded-full border border-[#F3DCE4] bg-[#FFF4F7] px-3 py-1">
                        {scope} <b className="text-[#B14063]">{counts.total}</b> lịch
                    </li>
                    <li className="rounded-full border border-[#F3DCE4] bg-[#FFF4F7] px-3 py-1">
                        Sắp tới <b className="text-[#B14063]">{counts.upcoming}</b>
                    </li>
                    <li className="rounded-full border border-[#F3DCE4] bg-[#FFF4F7] px-3 py-1" title="Đã tới giờ hẹn nhưng chưa chốt Hoàn thành / Không đến">
                        Chưa chốt <b className="text-[#B14063]">{counts.unsettled}</b>
                    </li>
                    <li className="rounded-full border border-[#F3DCE4] bg-[#FFF4F7] px-3 py-1">
                        Đã huỷ <b className="text-[#B14063]">{counts.cancelled}</b>
                    </li>
                </ul>
            ) : null}
        </div>
    );
}
