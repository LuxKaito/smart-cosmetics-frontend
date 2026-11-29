"use client";

import { useMemo, type MouseEvent } from "react";
import { displayDayMonth, displayDate, vietnamToday, vnDateOf, weekdayLabel, weekdayShort } from "../../../lib/bookingTime";
import { APPOINTMENT_STATUS_LABEL, type StaffAppointment } from "../../../types/booking";
import { MiniCard } from "./AppointmentCell";
import { buildWeekCells, formatMinutes, nowMinutesOn, vnEpoch, type ScheduleRows } from "./scheduleModel";
import { TIME_COL } from "./DayGrid";
import { useGridNavigation } from "./useGridNavigation";

// Lưới chế độ Tuần: hàng = khung giờ, cột = 7 ngày (T2 – CN). Mỗi ô xếp các thẻ mini rộng đều nhau (mỗi thẻ = một lịch / một
// phòng, như bản mẫu); nhiều hơn số chỗ hiện được thì thẻ cuối là "+n". Bấm tên ngày → xem ngày đó.

const HEADER_H = 56;
/** Số thẻ mini tối đa hiện cạnh nhau trong một ô (nhiều phòng hơn thì gom "+n" để thẻ còn đọc được). */
export const WEEK_VISIBLE_MAX = 3;

interface WeekGridProps {
    dates: string[];
    rows: ScheduleRows;
    items: StaffAppointment[];
    /** Số phòng (= số thẻ tối đa của một ô). */
    roomCount: number;
    /** Giờ nhận lịch (phút trong ngày): hàng ngoài khung (mở rộng để chứa lịch cũ) không nhận đặt mới. */
    openMinutes: number;
    closeMinutes: number;
    now: number;
    selectedCode: string | null;
    /** Rộng tối thiểu một cột ngày (px); điện thoại dùng cột rộng cố định và cuộn ngang. */
    minColumnWidth: number;
    onOpen: (code: string) => void;
    onBook: (input: { date: string; minutes: number }) => void;
    onPickDay: (date: string) => void;
}

export default function WeekGrid({
    dates,
    rows,
    items,
    roomCount,
    openMinutes,
    closeMinutes,
    now,
    selectedCode,
    minColumnWidth,
    onOpen,
    onBook,
    onPickDay,
}: WeekGridProps) {
    const cellOf = useMemo(() => buildWeekCells(rows, items), [rows, items]);
    const { containerRef, onKeyDown, tabIndexOf } = useGridNavigation(rows.times.length, dates.length);
    const today = vietnamToday(new Date(now));
    const slots = Math.max(1, Math.min(roomCount, WEEK_VISIBLE_MAX));
    const template = `${TIME_COL}px repeat(${dates.length}, minmax(${minColumnWidth}px, 1fr))`;
    const minWidth = TIME_COL + dates.length * minColumnWidth;

    const countByDate = useMemo(() => {
        const map = new Map<string, number>();
        items.forEach((item) => {
            if (item.status === "cancelled") return;
            const date = vnDateOf(item.startsAt);
            map.set(date, (map.get(date) ?? 0) + 1);
        });
        return map;
    }, [items]);

    const todayIndex = dates.indexOf(today);
    const nowMinutes = todayIndex >= 0 ? nowMinutesOn(today, now) : null;
    const lastRowEnd = rows.times.length ? rows.times[rows.times.length - 1] + rows.slot : rows.start;
    const showNow = nowMinutes !== null && nowMinutes >= rows.start && nowMinutes < lastRowEnd;

    const openFromClick = (event: MouseEvent<HTMLButtonElement>, fallback: string) => {
        const card = (event.target as HTMLElement).closest<HTMLElement>("[data-code]");
        onOpen(card?.dataset.code || fallback);
    };

    return (
        <div
            ref={containerRef}
            role="grid"
            aria-label={`Lịch tuần ${displayDate(dates[0])} – ${displayDate(dates[dates.length - 1])}`}
            aria-rowcount={rows.times.length + 1}
            aria-colcount={dates.length + 1}
            onKeyDown={onKeyDown}
            className="relative max-h-[min(78vh,1400px)] overflow-auto overscroll-x-contain rounded-[14px] border border-[#F3DCE4] bg-white [--row-h:56px] sm:[--row-h:60px]">
            <div className="relative" style={{ minWidth }}>
                <div
                    role="row"
                    aria-rowindex={1}
                    className="sticky top-0 z-20 grid border-b border-[#F3DCE4] bg-[#FFF4F7]"
                    style={{ gridTemplateColumns: template, height: HEADER_H }}>
                    <div role="columnheader" className="sticky left-0 z-10 bg-[#FFF4F7]">
                        <span className="sr-only">Giờ</span>
                    </div>
                    {dates.map((date) => (
                        <div key={date} role="columnheader" className="min-w-0 border-l border-[#F3DCE4]">
                            <button
                                type="button"
                                onClick={() => onPickDay(date)}
                                aria-label={`Xem ngày ${weekdayLabel(date)}, ${displayDate(date)}`}
                                className={`flex h-full w-full flex-col items-start justify-center px-2.5 text-left outline-none hover:bg-[#FFE9F0] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#B14063] ${
                                    date === today ? "text-[#B14063]" : "text-[#2B1B24]"
                                }`}>
                                <span className="text-sm font-bold">
                                    {weekdayShort(date)} {displayDayMonth(date)}
                                </span>
                                <span className="text-xs text-[#6E5D65]">{countByDate.get(date) ?? 0} lịch</span>
                            </button>
                        </div>
                    ))}
                </div>

                {rows.times.map((time, rowIndex) => (
                    <div key={time} role="row" aria-rowindex={rowIndex + 2} className="grid" style={{ gridTemplateColumns: template }}>
                        <div
                            role="rowheader"
                            className="sticky left-0 z-10 h-[var(--row-h)] border-t border-[#F8E6EC] bg-white pr-2 pt-1.5 text-right text-xs tabular-nums text-[#6E5D65]">
                            {formatMinutes(time)}
                        </div>
                        {dates.map((date, colIndex) => {
                            const cell = cellOf(date, rowIndex);
                            const count = cell.active.length;
                            const overflow = count > slots;
                            const shown = overflow ? cell.active.slice(0, slots - 1) : cell.active;
                            const canBook = !count && vnEpoch(date, time) > now && time >= openMinutes && time < closeMinutes;
                            const pastCell = vnEpoch(date, time + rows.slot) <= now;
                            const selected = Boolean(selectedCode && cell.active.some((item) => item.code === selectedCode));
                            const label = count
                                ? `${weekdayLabel(date)} ${displayDayMonth(date)}, ${formatMinutes(time)}, ${count} lịch: ${cell.active
                                      .map((item) => `${item.customerName || "Khách"} (${item.roomName || `Phòng ${item.seat}`}, ${APPOINTMENT_STATUS_LABEL[item.status]})`)
                                      .join("; ")}${cell.cancelled ? `, kèm ${cell.cancelled} lịch đã huỷ` : ""}`
                                : `${weekdayLabel(date)} ${displayDayMonth(date)}, ${formatMinutes(time)}, trống${
                                      canBook ? ", bấm để đặt hộ khách" : ""
                                  }${cell.cancelled ? `, kèm ${cell.cancelled} lịch đã huỷ` : ""}`;
                            return (
                                <div
                                    key={date}
                                    role="gridcell"
                                    aria-selected={selected}
                                    className={`group relative h-[var(--row-h)] border-l border-t border-[#F3DCE4] border-t-[#F8E6EC] p-1 ${
                                        !count && pastCell ? "bg-[#FCFAFB]" : date === today ? "bg-[#FFFBFC]" : ""
                                    }`}>
                                    <button
                                        type="button"
                                        data-cell={`${rowIndex}-${colIndex}`}
                                        tabIndex={tabIndexOf(rowIndex, colIndex)}
                                        aria-label={label}
                                        aria-disabled={!count && !canBook ? true : undefined}
                                        onClick={(event) => {
                                            if (count) openFromClick(event, cell.active[0].code);
                                            else if (canBook) onBook({ date, minutes: time });
                                        }}
                                        className={`flex h-full w-full gap-1 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-[#B14063] ${
                                            count || canBook ? "cursor-pointer" : "cursor-default"
                                        }`}>
                                        {count ? (
                                            <>
                                                {shown.map((item) => (
                                                    <span key={item.code} className="flex h-full min-w-0 flex-1">
                                                        <MiniCard item={item} selected={item.code === selectedCode} />
                                                    </span>
                                                ))}
                                                {overflow ? (
                                                    <span className="grid h-full min-w-0 flex-1 place-items-center rounded-md border-[1.5px] border-[#F2A6BF] bg-white text-xs font-bold text-[#B14063]">
                                                        +{count - shown.length}
                                                    </span>
                                                ) : null}
                                            </>
                                        ) : canBook ? (
                                            <span className="hidden h-full w-full place-items-center rounded-md border-[1.5px] border-dashed border-[#F2A6BF] bg-[#FFF8FA] text-[11px] font-semibold text-[#B14063] group-focus-within:grid group-hover:grid">
                                                + Đặt hộ
                                            </span>
                                        ) : null}
                                    </button>
                                    {cell.cancelled ? (
                                        <span
                                            aria-hidden="true"
                                            className="pointer-events-none absolute bottom-0.5 right-1 rounded border border-[#D5CDD1] bg-[#F6F4F5] px-1 text-[9.5px] font-semibold text-[#6F6369] line-through">
                                            {cell.cancelled} huỷ
                                        </span>
                                    ) : null}
                                </div>
                            );
                        })}
                    </div>
                ))}

                {showNow && nowMinutes !== null ? (
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute z-[5] h-0.5 bg-[#B14063]"
                        style={{
                            left: `calc(${TIME_COL}px + (100% - ${TIME_COL}px) / ${dates.length} * ${todayIndex})`,
                            width: `calc((100% - ${TIME_COL}px) / ${dates.length})`,
                            top: `calc(${HEADER_H}px + var(--row-h) * ${(nowMinutes - rows.start) / rows.slot} - 1px)`,
                        }}
                    />
                ) : null}
            </div>
        </div>
    );
}
