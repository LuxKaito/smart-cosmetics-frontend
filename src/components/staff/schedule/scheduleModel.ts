// Mô hình thuần của lịch nhân viên: dựng hàng (khung giờ), cột (phòng / ngày) và nội dung từng ô từ CẢ Cài đặt lẫn dữ liệu,
// để admin đổi Cài đặt (giờ mở, độ dài khung, số phòng) không làm lịch cũ lệch hay mất.
// Mọi giờ tính theo giờ Việt Nam (Intl, Asia/Ho_Chi_Minh), không theo múi giờ của máy đang mở trang.

import { shiftDate, vietnamToday, vnDateOf, vnTimeOf, weekdayIndex } from "../../../lib/bookingTime";
import type { AppointmentStatus, StaffAppointment, StaffSchedule } from "../../../types/booking";

export type ScheduleView = "day" | "week" | "list";
export const SCHEDULE_VIEWS: readonly ScheduleView[] = ["day", "week", "list"];
export const VIEW_LABEL: Record<ScheduleView, string> = { day: "Ngày", week: "Tuần", list: "Danh sách" };

const DAY_MINUTES = 24 * 60;

/** "HH:mm" → số phút trong ngày. */
export const toMinutes = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));

/** Số phút trong ngày → "HH:mm". */
export const formatMinutes = (minutes: number) => {
    const value = Math.max(0, Math.min(DAY_MINUTES, Math.round(minutes)));
    return `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
};

/** Phút trong ngày (giờ VN) của một thời điểm ISO; NaN nếu không đọc được. */
export const vnMinutesOf = (iso: string) => {
    const time = vnTimeOf(iso);
    return time ? toMinutes(time) : Number.NaN;
};

/** ISO có múi giờ VN cho một ngày + giờ (gửi lên backend). */
export const vnIso = (date: string, minutes: number) => `${date}T${formatMinutes(minutes)}:00+07:00`;

/** Thời điểm (ms) của một ngày + phút theo giờ VN. */
export const vnEpoch = (date: string, minutes: number) => new Date(vnIso(date, minutes)).getTime();

/** Phút bắt đầu / kết thúc của lịch trong ngày bắt đầu của nó (kết thúc qua nửa đêm thì chặn ở 24:00). */
export const spanOf = (item: StaffAppointment) => {
    const start = vnMinutesOf(item.startsAt);
    const fromDuration = item.durationMinutes ? start + item.durationMinutes : Number.NaN;
    const endIso = vnMinutesOf(item.endsAt);
    const sameDay = vnDateOf(item.endsAt) === vnDateOf(item.startsAt);
    const end = Number.isFinite(fromDuration) ? fromDuration : sameDay && endIso > start ? endIso : start + 30;
    return { start, end: Math.min(DAY_MINUTES, end) };
};

/** Lịch còn hiệu lực (chiếm phòng): đã đặt / đã đến / không đến. Lịch huỷ vẫn giữ ghế nhưng không chiếm chỗ. */
export const isActive = (item: { status: AppointmentStatus }) => item.status !== "cancelled";

/** Thứ 2 của tuần chứa ngày (tuần T2 – CN). */
export const weekStartOf = (date: string) => shiftDate(date, -((weekdayIndex(date) + 6) % 7));

/** Khoảng ngày cần tải cho một chế độ xem (tối đa 7 ngày, đúng giới hạn của API). */
export const rangeOf = (view: ScheduleView, date: string) => {
    if (view !== "week") return { from: date, to: date };
    const from = weekStartOf(date);
    return { from, to: shiftDate(from, 6) };
};

export const weekDates = (date: string) => {
    const from = weekStartOf(date);
    return Array.from({ length: 7 }, (_, index) => shiftDate(from, index));
};

// ---------- Hàng (khung giờ) ----------

export interface ScheduleRows {
    /** Phút bắt đầu của hàng đầu tiên. */
    start: number;
    slot: number;
    /** Phút bắt đầu của từng hàng, bước `slot`. */
    times: number[];
}

/**
 * Hàng phủ từ min(giờ mở, giờ bắt đầu sớm nhất) tới max(giờ đóng, giờ kết thúc muộn nhất), bước `slotMinutes`.
 * Lưới neo theo giờ mở: lùi về trước theo bội số của khung để giờ mở vẫn là một mốc hàng.
 */
export function buildRows(schedule: StaffSchedule, items: StaffAppointment[]): ScheduleRows {
    const slot = schedule.slotMinutes > 0 ? schedule.slotMinutes : 30;
    const open = toMinutes(schedule.open);
    const close = Math.max(toMinutes(schedule.close), open + slot);
    let earliest = open;
    let latest = close;
    items.forEach((item) => {
        const { start, end } = spanOf(item);
        if (!Number.isFinite(start)) return;
        earliest = Math.min(earliest, start);
        latest = Math.max(latest, end);
    });
    const start = earliest < open ? open - Math.ceil((open - earliest) / slot) * slot : open;
    const times: number[] = [];
    for (let time = Math.max(0, start); time < Math.min(latest, DAY_MINUTES); time += slot) times.push(time);
    return { start: Math.max(0, start), slot, times };
}

/** Hàng chứa một phút trong ngày. */
export const rowIndexOf = (rows: ScheduleRows, minutes: number) => Math.floor((minutes - rows.start) / rows.slot);

// ---------- Cột phòng ----------

export interface RoomColumn {
    /** Ghế (từ 1). */
    seat: number;
    name: string;
}

/** Số cột = max(số phòng, ghế lớn nhất trong dữ liệu); cột thừa lấy `roomName` của lịch hoặc "Phòng {i}". */
export function buildRoomColumns(schedule: StaffSchedule, items: StaffAppointment[]): RoomColumn[] {
    const maxSeat = items.reduce((max, item) => Math.max(max, item.seat), 0);
    const count = Math.max(schedule.rooms.length, maxSeat, 1);
    return Array.from({ length: count }, (_, index) => {
        const seat = index + 1;
        const name =
            schedule.rooms[index] || items.find((item) => item.seat === seat && item.roomName)?.roomName || `Phòng ${seat}`;
        return { seat, name };
    });
}

// ---------- Ô của chế độ Ngày ----------

export interface DayCell {
    /** Lịch còn hiệu lực BẮT ĐẦU trong ô (thường 0 hoặc 1). */
    active: StaffAppointment[];
    /** Lịch đã huỷ bắt đầu trong ô (gom thành huy hiệu "n đã huỷ"). */
    cancelled: StaffAppointment[];
    /** Lịch còn hiệu lực bắt đầu ở ô trước và còn kéo dài sang ô này ("đang tư vấn"). */
    continuing: StaffAppointment | null;
}

const EMPTY_CELL: DayCell = { active: [], cancelled: [], continuing: null };

const overlaps = (aStart: number, aEnd: number, bStart: number, bEnd: number) => aStart < bEnd && bStart < aEnd;

/** Nội dung mọi ô (hàng × ghế) của MỘT ngày; khoá `${hàng}:${ghế}`. */
export function buildDayCells(rows: ScheduleRows, items: StaffAppointment[]) {
    const cells = new Map<string, DayCell>();
    const cellOf = (row: number, seat: number) => {
        const key = `${row}:${seat}`;
        let cell = cells.get(key);
        if (!cell) {
            cell = { active: [], cancelled: [], continuing: null };
            cells.set(key, cell);
        }
        return cell;
    };
    items.forEach((item) => {
        const { start, end } = spanOf(item);
        if (!Number.isFinite(start)) return;
        const row = rowIndexOf(rows, start);
        if (!isActive(item)) {
            cellOf(row, item.seat).cancelled.push(item);
            return;
        }
        cellOf(row, item.seat).active.push(item);
        // Ô kế tiếp mà lịch còn phủ (tính theo giao nhau thật, đúng cả khi lịch lệch khung): tô sọc "đang tư vấn".
        for (let next = row + 1; next < rows.times.length; next += 1) {
            const cellStart = rows.times[next];
            if (!overlaps(start, end, cellStart, cellStart + rows.slot)) break;
            const cell = cellOf(next, item.seat);
            if (!cell.continuing) cell.continuing = item;
        }
    });
    return (row: number, seat: number): DayCell => cells.get(`${row}:${seat}`) ?? EMPTY_CELL;
}

// ---------- Ô của chế độ Tuần ----------

export interface WeekCell {
    active: StaffAppointment[];
    cancelled: number;
}

/** Ô tuần: khoá `${ngày}:${hàng}`; lịch còn hiệu lực xếp theo ghế. */
export function buildWeekCells(rows: ScheduleRows, items: StaffAppointment[]) {
    const cells = new Map<string, WeekCell>();
    items.forEach((item) => {
        const { start } = spanOf(item);
        const date = vnDateOf(item.startsAt);
        if (!Number.isFinite(start) || !date) return;
        const key = `${date}:${rowIndexOf(rows, start)}`;
        const cell = cells.get(key) ?? { active: [], cancelled: 0 };
        if (isActive(item)) cell.active.push(item);
        else cell.cancelled += 1;
        cells.set(key, cell);
    });
    cells.forEach((cell) => cell.active.sort((a, b) => a.seat - b.seat || a.startsAt.localeCompare(b.startsAt)));
    return (date: string, row: number): WeekCell => cells.get(`${date}:${row}`) ?? { active: [], cancelled: 0 };
}

// ---------- Giờ trống để đặt hộ ----------

export interface FreeStart {
    minutes: number;
    startsAt: string;
    /** Ghế còn trống suốt thời lượng dịch vụ. */
    freeSeats: number[];
    /** Lý do không chọn được (đã qua / kín phòng / khách trùng lịch); rỗng: chọn được. */
    blocked: "" | "past" | "full" | "customer";
}

/**
 * Giờ bắt đầu đặt hộ được trong một ngày, tính từ CHÍNH dữ liệu lịch nhân viên (không gọi `/appointments/slots`):
 * mốc theo lưới từ giờ mở, kết thúc không quá giờ đóng; còn ít nhất một phòng (trong số phòng của Cài đặt) rảnh suốt thời
 * lượng; bỏ qua thời gian đặt trước tối thiểu nhưng không lấy giờ đã qua. Server vẫn quyết cuối cùng (409).
 */
export function freeStarts(input: {
    schedule: StaffSchedule;
    items: StaffAppointment[];
    date: string;
    durationMinutes: number;
    now: number;
    /** Chỉ xét một phòng (ô nhân viên bấm). */
    seat?: number;
    /** Khách đang chọn: giờ trùng một lịch khác của khách thì chặn. */
    customerCode?: string;
}): FreeStart[] {
    const { schedule, date, durationMinutes, now, seat, customerCode } = input;
    const slot = schedule.slotMinutes > 0 ? schedule.slotMinutes : 30;
    const open = toMinutes(schedule.open);
    const close = toMinutes(schedule.close);
    const duration = durationMinutes > 0 ? durationMinutes : slot;
    const dayItems = input.items.filter((item) => isActive(item) && vnDateOf(item.startsAt) === date);
    const seats = seat ? [seat] : Array.from({ length: Math.max(schedule.rooms.length, 1) }, (_, index) => index + 1);
    const result: FreeStart[] = [];
    for (let start = open; start + duration <= close; start += slot) {
        const end = start + duration;
        const freeSeats = seats.filter(
            (candidate) =>
                !dayItems.some((item) => {
                    if (item.seat !== candidate) return false;
                    const span = spanOf(item);
                    return overlaps(start, end, span.start, span.end);
                }),
        );
        const customerBusy = Boolean(customerCode) &&
            dayItems.some((item) => {
                if (item.customerCode !== customerCode) return false;
                const span = spanOf(item);
                return overlaps(start, end, span.start, span.end);
            });
        const past = vnEpoch(date, start) <= now;
        result.push({
            minutes: start,
            startsAt: vnIso(date, start),
            freeSeats,
            blocked: past ? "past" : !freeSeats.length ? "full" : customerBusy ? "customer" : "",
        });
    }
    return result;
}

// ---------- Số liệu toolbar ----------

export interface ScheduleCounts {
    total: number;
    upcoming: number;
    unsettled: number;
    cancelled: number;
}

/** Tổng lịch còn hiệu lực · sắp tới · đã tới giờ mà chưa chốt · đã huỷ. */
export function countAppointments(items: StaffAppointment[], now: number): ScheduleCounts {
    let upcoming = 0;
    let unsettled = 0;
    let cancelled = 0;
    items.forEach((item) => {
        if (item.status === "cancelled") cancelled += 1;
        else if (item.status === "confirmed") {
            if (new Date(item.startsAt).getTime() > now) upcoming += 1;
            else unsettled += 1;
        }
    });
    return { total: items.length - cancelled, upcoming, unsettled, cancelled };
}

/** Phút hiện tại theo giờ VN nếu `date` là hôm nay; null nếu không. */
export const nowMinutesOn = (date: string, now: number) => {
    const at = new Date(now);
    return vietnamToday(at) === date ? vnMinutesOf(at.toISOString()) : null;
};

/** Tên gọi ngắn của khách cho thẻ mini (tên cuối: "Nguyễn Thị Lan" → "Lan"). */
export const shortName = (name: string) => {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    return parts.length ? parts[parts.length - 1] : "Khách";
};
