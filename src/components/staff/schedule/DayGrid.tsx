"use client";

import { useEffect, useMemo } from "react";
import { longDateLabel } from "../../../lib/bookingTime";
import type { StaffAppointment } from "../../../types/booking";
import { AppointmentCard, ContinuationStripe, appointmentLabel } from "./AppointmentCell";
import {
    buildDayCells,
    formatMinutes,
    nowMinutesOn,
    vnEpoch,
    type RoomColumn,
    type ScheduleRows,
} from "./scheduleModel";
import { useGridNavigation } from "./useGridNavigation";

// Lưới chế độ Ngày: hàng = khung `slotMinutes`, cột = phòng tư vấn; MỌI Ô BẰNG NHAU (1 ô = 1 khung × 1 phòng).
// Lưới cuộn trong khung riêng: dòng tên phòng dính trên, cột giờ dính trái (nhiều phòng → cuộn ngang).

export const TIME_COL = 64;
const HEADER_H = 56;

interface DayGridProps {
    date: string;
    rows: ScheduleRows;
    /** Cột đang hiện (trên điện thoại có thể chỉ một phòng). */
    columns: RoomColumn[];
    items: StaffAppointment[];
    now: number;
    selectedCode: string | null;
    /** Rộng tối thiểu một cột phòng (px). */
    minColumnWidth: number;
    /** Số phòng trong Cài đặt: cột thừa (ghế cũ vượt số phòng) không nhận đặt mới. */
    roomCount: number;
    /** Giờ nhận lịch (phút trong ngày): hàng ngoài khung (mở rộng để chứa lịch cũ) không nhận đặt mới. */
    openMinutes: number;
    closeMinutes: number;
    onOpen: (code: string) => void;
    onBook: (input: { date: string; minutes: number; seat: number }) => void;
}

export default function DayGrid({
    date,
    rows,
    columns,
    items,
    now,
    selectedCode,
    minColumnWidth,
    roomCount,
    openMinutes,
    closeMinutes,
    onOpen,
    onBook,
}: DayGridProps) {
    const cellOf = useMemo(() => buildDayCells(rows, items), [rows, items]);
    const { containerRef, onKeyDown, tabIndexOf, setActive } = useGridNavigation(rows.times.length, columns.length);
    const nowMinutes = nowMinutesOn(date, now);
    const lastRowEnd = rows.times.length ? rows.times[rows.times.length - 1] + rows.slot : rows.start;
    const showNow = nowMinutes !== null && nowMinutes >= rows.start && nowMinutes < lastRowEnd;
    const nowRow = nowMinutes !== null ? Math.floor((nowMinutes - rows.start) / rows.slot) : -1;
    const template = `${TIME_COL}px repeat(${columns.length}, minmax(${minColumnWidth}px, 1fr))`;
    const minWidth = TIME_COL + columns.length * minColumnWidth;

    const countBySeat = useMemo(() => {
        const map = new Map<number, number>();
        items.forEach((item) => {
            if (item.status !== "cancelled") map.set(item.seat, (map.get(item.seat) ?? 0) + 1);
        });
        return map;
    }, [items]);

    // Mở ngày mới: cuộn tới giờ hiện tại (hôm nay) hoặc lịch sớm nhất, và đặt ô nhận phím ở đó.
    const firstRow = useMemo(() => {
        if (nowMinutes !== null) return Math.max(0, Math.floor((nowMinutes - rows.start) / rows.slot) - 1);
        const firstItem = items.reduce<number | null>((min, item) => {
            const time = new Date(item.startsAt).getTime();
            return min === null || time < min ? time : min;
        }, null);
        if (firstItem === null) return 0;
        const row = rows.times.findIndex((time) => vnEpoch(date, time + rows.slot) > firstItem);
        return Math.max(0, row - 1);
        // Chỉ tính lại khi đổi ngày / lưới, không theo từng phút.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [date, rows.start, rows.slot, rows.times.length, items.length]);

    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;
        const rowHeight = container.querySelector<HTMLElement>("[data-cell]")?.offsetHeight ?? 72;
        container.scrollTop = Math.max(0, firstRow * rowHeight);
        setActive({ row: firstRow, col: 0 });
    }, [firstRow, containerRef, setActive]);

    return (
        <div
            ref={containerRef}
            role="grid"
            aria-label={`Lịch ${longDateLabel(date)}`}
            aria-rowcount={rows.times.length + 1}
            aria-colcount={columns.length + 1}
            onKeyDown={onKeyDown}
            className="schedule-grid relative max-h-[min(78vh,1400px)] overflow-auto overscroll-x-contain rounded-[14px] border border-[#F3DCE4] bg-white [--row-h:64px] sm:[--row-h:72px]">
            <div className="relative" style={{ minWidth }}>
                <div
                    role="row"
                    aria-rowindex={1}
                    className="sticky top-0 z-20 grid border-b border-[#F3DCE4] bg-[#FFF4F7]"
                    style={{ gridTemplateColumns: template, height: HEADER_H }}>
                    <div role="columnheader" className="sticky left-0 z-10 bg-[#FFF4F7]">
                        <span className="sr-only">Giờ</span>
                    </div>
                    {columns.map((column) => (
                        <div
                            key={column.seat}
                            role="columnheader"
                            className="flex min-w-0 flex-col justify-center border-l border-[#F3DCE4] px-3">
                            <span className="truncate text-sm font-bold text-[#2B1B24]" title={column.name}>
                                {column.name}
                            </span>
                            <span className="text-xs text-[#6E5D65]">{countBySeat.get(column.seat) ?? 0} lịch</span>
                        </div>
                    ))}
                </div>

                {rows.times.map((time, rowIndex) => {
                    const cellEnd = time + rows.slot;
                    const pastCell = vnEpoch(date, cellEnd) <= now;
                    const bookable = vnEpoch(date, time) > now && time >= openMinutes && time < closeMinutes;
                    return (
                        <div
                            key={time}
                            role="row"
                            aria-rowindex={rowIndex + 2}
                            className="grid"
                            style={{ gridTemplateColumns: template }}>
                            <div
                                role="rowheader"
                                className={`sticky left-0 h-[var(--row-h)] border-t border-[#F8E6EC] bg-white pr-2 pt-1.5 text-right text-xs tabular-nums text-[#6E5D65] ${
                                    showNow && rowIndex === nowRow ? "z-[12]" : "z-10"
                                }`}>
                                {/* Nhãn giờ hiện tại đè lên mốc giờ của hàng thì ẩn mốc đó để khỏi chồng chữ. */}
                                <span className={showNow && rowIndex === nowRow && nowMinutes !== null && nowMinutes - time < rows.slot * 0.45 ? "invisible" : ""}>
                                    {formatMinutes(time)}
                                </span>
                                {showNow && rowIndex === nowRow && nowMinutes !== null ? (
                                    <span
                                        aria-hidden="true"
                                        className="absolute right-1 rounded-md bg-[#B14063] px-1.5 text-[11px] font-semibold leading-[18px] text-white"
                                        style={{ top: `calc(${((nowMinutes - time) / rows.slot) * 100}% - 9px)` }}>
                                        {formatMinutes(nowMinutes)}
                                    </span>
                                ) : null}
                            </div>
                            {columns.map((column, colIndex) => {
                                const cell = cellOf(rowIndex, column.seat);
                                const main = cell.active[0] ?? null;
                                const extra = cell.active.length - 1;
                                const continuing = main ? null : cell.continuing;
                                const free = !main && !continuing;
                                const canBook = free && bookable && column.seat <= roomCount;
                                const cancelledNote = cell.cancelled.length ? `, kèm ${cell.cancelled.length} lịch đã huỷ` : "";
                                const label = main
                                    ? `${appointmentLabel(main, column.name)}${extra > 0 ? `, và ${extra} lịch khác` : ""}${cancelledNote}`
                                    : continuing
                                      ? `${formatMinutes(time)}, ${column.name}, đang tư vấn: ${appointmentLabel(continuing, column.name)}`
                                      : `${formatMinutes(time)}, ${column.name}, trống${canBook ? ", bấm để đặt hộ khách" : bookable ? ", phòng không còn trong Cài đặt" : vnEpoch(date, time) > now ? ", ngoài giờ nhận lịch" : ", đã qua"}${cancelledNote}`;
                                const selected = Boolean(
                                    selectedCode && (main?.code === selectedCode || continuing?.code === selectedCode),
                                );
                                return (
                                    <div
                                        key={column.seat}
                                        role="gridcell"
                                        aria-selected={selected}
                                        className={`group relative h-[var(--row-h)] border-l border-t border-[#F3DCE4] border-t-[#F8E6EC] p-1 ${
                                            free && pastCell ? "bg-[#FCFAFB]" : ""
                                        }`}>
                                        <button
                                            type="button"
                                            data-cell={`${rowIndex}-${colIndex}`}
                                            tabIndex={tabIndexOf(rowIndex, colIndex)}
                                            aria-label={label}
                                            aria-disabled={free && !canBook && !cell.cancelled.length ? true : undefined}
                                            onClick={() => {
                                                if (main) onOpen(main.code);
                                                else if (continuing) onOpen(continuing.code);
                                                else if (canBook) onBook({ date, minutes: time, seat: column.seat });
                                                else if (cell.cancelled[0]) onOpen(cell.cancelled[0].code);
                                            }}
                                            className={`block h-full w-full rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-[#B14063] focus-visible:ring-offset-1 ${
                                                canBook ? "cursor-pointer" : free && !cell.cancelled.length ? "cursor-default" : "cursor-pointer"
                                            }`}>
                                            {main ? (
                                                <AppointmentCard item={main} selected={main.code === selectedCode} />
                                            ) : continuing ? (
                                                <ContinuationStripe item={continuing} />
                                            ) : canBook ? (
                                                <span className="hidden h-full w-full place-items-center rounded-lg border-[1.5px] border-dashed border-[#F2A6BF] bg-[#FFF8FA] text-xs font-semibold text-[#B14063] group-hover:grid group-focus-within:grid">
                                                    + Đặt hộ khách
                                                </span>
                                            ) : null}
                                        </button>
                                        {extra > 0 ? (
                                            <span className="pointer-events-none absolute left-3 top-0.5 rounded bg-[#B14063] px-1 text-[10px] font-bold text-white">
                                                +{extra}
                                            </span>
                                        ) : null}
                                        {cell.cancelled.length ? (
                                            <button
                                                type="button"
                                                tabIndex={-1}
                                                onClick={() => onOpen(cell.cancelled[0].code)}
                                                aria-label={`Xem ${cell.cancelled.length} lịch đã huỷ lúc ${formatMinutes(time)}, ${column.name}`}
                                                className="absolute bottom-2 right-2.5 z-[1] rounded-md border border-[#D5CDD1] bg-[#F6F4F5] px-1.5 text-[10.5px] font-semibold text-[#6F6369] hover:bg-white">
                                                <span className="line-through decoration-1">{cell.cancelled.length} đã huỷ</span>
                                            </button>
                                        ) : null}
                                    </div>
                                );
                            })}
                        </div>
                    );
                })}

                {showNow && nowMinutes !== null ? (
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute right-0 z-[5] h-0.5 bg-[#B14063]"
                        style={{
                            left: TIME_COL,
                            top: `calc(${HEADER_H}px + var(--row-h) * ${(nowMinutes - rows.start) / rows.slot} - 1px)`,
                        }}
                    />
                ) : null}
            </div>
        </div>
    );
}
