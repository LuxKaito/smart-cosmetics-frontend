// Cách hiển thị voucher cho khách (trang thanh toán, "Voucher của tôi"): điều kiện của mã và lý do chưa dùng được viết
// thành câu tiếng Việt, không bao giờ hiện mã lỗi nội bộ (`MIN_ORDER_NOT_MET`…). Backend (order, voucher.util.ts) trả
// `disabledReason` là một trong các mã dưới đây, kèm `missingAmount` khi đơn chưa đủ giá trị tối thiểu.
// Hàm thuần, không import gì để chạy được bằng `node --test`.

/** dd/mm/yyyy theo giờ Việt Nam (cùng cách hiện ngày với `formatVoucherDate` của lib/voucherDates). */
const formatVoucherDate = (value?: string | null): string => {
    const date = value ? new Date(value) : null;
    if (!date || Number.isNaN(date.getTime())) return "--";
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit" })
        .format(date)
        .split("-")
        .reverse()
        .join("/");
};

export interface VoucherDisplaySource {
    discountType?: "percent" | "fixed" | string;
    discountValue?: number;
    minOrderValue?: number;
    maxDiscount?: number | null;
    startDate?: string;
    endDate?: string;
    eligible?: boolean;
    disabledReason?: string | null;
    missingAmount?: number;
    discountAmount?: number;
}

const money = (value: number) => `${Math.max(0, Math.round(value)).toLocaleString("vi-VN")}đ`;

/** Điều kiện của mã, một dòng: "Đơn tối thiểu 300.000đ · Giảm tối đa 50.000đ · HSD 31/12/2026". */
export function voucherConditions(voucher: VoucherDisplaySource): string {
    const parts: string[] = [];
    const min = Number(voucher.minOrderValue || 0);
    parts.push(min > 0 ? `Đơn tối thiểu ${money(min)}` : "Không yêu cầu giá trị đơn tối thiểu");
    if (voucher.discountType === "percent" && voucher.maxDiscount) parts.push(`Giảm tối đa ${money(voucher.maxDiscount)}`);
    if (voucher.endDate) parts.push(`HSD ${formatVoucherDate(voucher.endDate)}`);
    return parts.join(" · ");
}

/**
 * Lý do mã chưa dùng được, viết cho khách. null khi mã dùng được. Mã lý do lạ (backend thêm sau) thì câu chung, không lộ
 * mã nội bộ.
 */
export function voucherDisabledMessage(voucher: VoucherDisplaySource): string | null {
    if (voucher.eligible !== false && !voucher.disabledReason) return null;
    switch (voucher.disabledReason) {
        case "MIN_ORDER_NOT_MET": {
            const missing = Number(voucher.missingAmount || 0);
            return missing > 0
                ? `Mua thêm ${money(missing)} để dùng mã này`
                : `Áp dụng cho đơn từ ${money(Number(voucher.minOrderValue || 0))}`;
        }
        case "NOT_STARTED":
            return voucher.startDate ? `Mã có hiệu lực từ ${formatVoucherDate(voucher.startDate)}` : "Mã chưa đến thời gian sử dụng";
        case "EXPIRED":
            return "Mã đã hết hạn";
        case "OUT_OF_USES":
            return "Mã đã hết lượt sử dụng";
        case "USER_LIMIT_REACHED":
            return "Bạn đã dùng hết lượt của mã này";
        case "INACTIVE":
            return "Mã đang tạm ngưng";
        default:
            return "Mã chưa đủ điều kiện áp dụng cho đơn này";
    }
}

/**
 * Thứ tự trong danh sách chọn mã: dùng được trước (giảm nhiều trước), rồi mã chỉ thiếu tiền (thiếu ít trước), cuối cùng
 * mã không dùng được vì lý do khác. Không đổi mảng gốc.
 */
export function sortVouchersForCheckout<T extends VoucherDisplaySource>(vouchers: T[]): T[] {
    const rank = (voucher: T) => (voucher.eligible ? 0 : voucher.disabledReason === "MIN_ORDER_NOT_MET" ? 1 : 2);
    return [...vouchers].sort((a, b) => {
        const byRank = rank(a) - rank(b);
        if (byRank) return byRank;
        if (rank(a) === 0) return Number(b.discountAmount || 0) - Number(a.discountAmount || 0);
        if (rank(a) === 1) return Number(a.missingAmount || 0) - Number(b.missingAmount || 0);
        return 0;
    });
}

/** Mã dùng được giảm nhiều nhất (để gắn nhãn "Tiết kiệm nhất"); null khi không có mã nào dùng được. */
export function bestVoucherCode<T extends VoucherDisplaySource & { code: string }>(vouchers: T[]): string | null {
    const usable = vouchers.filter((voucher) => voucher.eligible && Number(voucher.discountAmount || 0) > 0);
    if (!usable.length) return null;
    return usable.reduce((best, voucher) => (Number(voucher.discountAmount) > Number(best.discountAmount) ? voucher : best)).code;
}
