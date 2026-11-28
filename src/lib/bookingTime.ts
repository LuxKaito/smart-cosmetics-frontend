// Ngày giờ của lịch hẹn: luôn tính theo giờ Việt Nam (Asia/Ho_Chi_Minh), không theo múi giờ của máy đang mở trang.
// Ngày dạng YYYY-MM-DD được cộng trừ theo UTC thuần (không có giờ) nên không lệch vì múi giờ.

export const VN_TIME_ZONE = "Asia/Ho_Chi_Minh";
export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

const WEEKDAYS = ["Chủ nhật", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7"];
const WEEKDAYS_SHORT = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

const ymdFormatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: VN_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
});
const hmFormatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: VN_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
});

/** Hôm nay theo giờ Việt Nam (YYYY-MM-DD). */
export const vietnamToday = (now: Date = new Date()): string => ymdFormatter.format(now);

/** Ngày (YYYY-MM-DD, giờ VN) của một thời điểm ISO; chuỗi rỗng nếu không đọc được. */
export const vnDateOf = (iso: string): string => {
    const date = new Date(iso);
    return Number.isNaN(date.getTime()) ? "" : ymdFormatter.format(date);
};

/** Giờ HH:mm (giờ VN) của một thời điểm ISO. */
export const vnTimeOf = (iso: string): string => {
    const date = new Date(iso);
    return Number.isNaN(date.getTime()) ? "" : hmFormatter.format(date);
};

const parts = (value: string) => value.split("-").map(Number) as [number, number, number];

/** Ngày có thật không (loại 2026-02-30). */
export const isValidDate = (value: string) => {
    if (!DATE_PATTERN.test(value)) return false;
    const [year, month, day] = parts(value);
    const date = new Date(Date.UTC(year, month - 1, day));
    return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
};

/** Cộng / trừ ngày trên chuỗi YYYY-MM-DD. */
export const shiftDate = (value: string, days: number) => {
    const [year, month, day] = parts(value);
    return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
};

/** Số ngày từ `from` tới `to` (to − from). */
export const daysBetween = (from: string, to: string) => {
    const [y1, m1, d1] = parts(from);
    const [y2, m2, d2] = parts(to);
    return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000);
};

/** 0 = Chủ nhật … 6 = Thứ 7. */
export const weekdayIndex = (value: string) => {
    const [year, month, day] = parts(value);
    return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
};

export const weekdayLabel = (value: string) => WEEKDAYS[weekdayIndex(value)] ?? "";
export const weekdayShort = (value: string) => WEEKDAYS_SHORT[weekdayIndex(value)] ?? "";

/** YYYY-MM-DD → dd/mm/yyyy. */
export const displayDate = (value: string) => value.split("-").reverse().join("/");

/** YYYY-MM-DD → dd/mm. */
export const displayDayMonth = (value: string) => value.split("-").slice(1).reverse().join("/");

/** "Thứ 3, 01/12/2026" (kèm "Hôm nay" / "Ngày mai" nếu đúng). */
export const longDateLabel = (value: string, today = vietnamToday()) => {
    if (!isValidDate(value)) return "";
    const diff = daysBetween(today, value);
    const prefix = diff === 0 ? "Hôm nay, " : diff === 1 ? "Ngày mai, " : "";
    return `${prefix}${weekdayLabel(value)}, ${displayDate(value)}`;
};

/** Buổi trong ngày để chia lưới giờ: Sáng < 12:00 ≤ Chiều < 17:00 ≤ Tối. */
export type DayPart = "morning" | "afternoon" | "evening";
export const DAY_PART_LABEL: Record<DayPart, string> = { morning: "Sáng", afternoon: "Chiều", evening: "Tối" };
export const dayPartOf = (time: string): DayPart => {
    const hour = Number(time.slice(0, 2));
    if (hour < 12) return "morning";
    if (hour < 17) return "afternoon";
    return "evening";
};

/** "09:00 – 09:30, Thứ 3, 01/12/2026" cho một lịch hẹn. */
export const appointmentWhen = (startsAt: string, endsAt: string) => {
    const date = vnDateOf(startsAt);
    const start = vnTimeOf(startsAt);
    const end = vnTimeOf(endsAt);
    if (!date || !start) return "";
    return `${start}${end ? ` – ${end}` : ""}, ${weekdayLabel(date)}, ${displayDate(date)}`;
};

/** Thời điểm ISO → dạng Google Calendar (UTC, yyyymmddThhmmssZ). */
const toCalendarStamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

/** Link mẫu "Thêm vào Google Calendar" (không cần đăng nhập Google API). */
export const googleCalendarUrl = (input: {
    title: string;
    startsAt: string;
    endsAt: string;
    details?: string;
    location?: string;
}) => {
    const params = new URLSearchParams({
        action: "TEMPLATE",
        text: input.title,
        dates: `${toCalendarStamp(input.startsAt)}/${toCalendarStamp(input.endsAt)}`,
        ctz: VN_TIME_ZONE,
    });
    if (input.details) params.set("details", input.details);
    if (input.location) params.set("location", input.location);
    return `https://calendar.google.com/calendar/render?${params.toString()}`;
};
