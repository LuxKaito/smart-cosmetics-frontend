// Ngày hiệu lực voucher: luôn hiện và nhập theo giờ Việt Nam (Asia/Ho_Chi_Minh), không theo múi giờ của máy đang mở
// trang hay UTC. Backend hiểu ngày `YYYY-MM-DD` là từ 00:00:00.000 tới 23:59:59.999 giờ Việt Nam (tính cả hai đầu).
// Không import gì để chạy được bằng `node --test`.

const VN_TIME_ZONE = "Asia/Ho_Chi_Minh";

const ymdFormatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: VN_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
});

const parse = (value?: string | null): Date | null => {
    if (!value) return null;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
};

/** Giá trị cho `<input type="date">` (YYYY-MM-DD, giờ Việt Nam) của một thời điểm ISO; rỗng nếu không đọc được. */
export const voucherDateInputValue = (value?: string | null): string => {
    const date = parse(value);
    return date ? ymdFormatter.format(date) : "";
};

/** Ngày hiển thị dd/mm/yyyy theo giờ Việt Nam; "--" nếu không có. */
export const formatVoucherDate = (value?: string | null): string => {
    const ymd = voucherDateInputValue(value);
    return ymd ? ymd.split("-").reverse().join("/") : "--";
};
