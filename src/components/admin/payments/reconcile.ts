// Nhãn, bộ lọc và hàm thuần của trang Đối soát chuyển khoản (/admin/payments).
// Quy tắc thao tác là của backend (`canResolve`, `actions[]`, `refundAtOrder` của GET /admin/payments/unmatched):
// ở đây chỉ hiển thị, không tự suy thao tác từ status/issue.

import type {
    UnmatchedResolveAction,
    UnmatchedTransfer,
    UnmatchedTransferFilter,
} from "../../../types/content";

export const DEFAULT_RECONCILE_FILTER: UnmatchedTransferFilter = "NEEDS_REVIEW";

export const RECONCILE_TABS: { value: UnmatchedTransferFilter; label: string; hint: string }[] = [
    {
        value: "NEEDS_REVIEW",
        label: "Cần xử lý",
        hint: "Khoản chưa gắn được vào đơn và khoản chuyển thừa chưa hoàn.",
    },
    {
        value: "AWAITING_BALANCE",
        label: "Chờ khách chuyển nốt",
        hint: "Khách chuyển thiếu, đơn vẫn giữ chờ phần còn lại. Không cần thao tác.",
    },
    { value: "MATCHED", label: "Đã khớp", hint: "Khoản đã ghi vào thanh toán của một đơn." },
    { value: "IGNORED", label: "Đã bỏ qua", hint: "Khoản không liên quan tới đơn nào." },
    { value: "ALL", label: "Tất cả", hint: "Mọi khoản tiền SePay báo về." },
];

export const TRANSFER_STATUS_META: Record<
    string,
    { label: string; tone: "orange" | "green" | "gray" | "blue" }
> = {
    UNMATCHED: { label: "Chưa khớp", tone: "orange" },
    MATCHED: { label: "Đã khớp đơn", tone: "green" },
    RESOLVED: { label: "Đã xử lý", tone: "blue" },
    IGNORED: { label: "Đã bỏ qua", tone: "gray" },
};

export const RESOLVE_ACTION_META: Record<UnmatchedResolveAction, { label: string; hint: string }> = {
    MATCH: {
        label: "Gắn vào đơn hàng",
        hint: "Ghi nhận khoản tiền này cho một đơn đang chờ thanh toán (nhập mã đơn DH… hoặc mã thanh toán LB…).",
    },
    REFUNDED: {
        label: "Đã hoàn tiền cho khách",
        hint: "Đã chuyển trả lại khoản này ngoài hệ thống; ghi mã tham chiếu lệnh chuyển vào ghi chú.",
    },
    IGNORE: { label: "Bỏ qua", hint: "Khoản tiền không liên quan tới đơn hàng nào." },
};

/** Mã đơn (DH…) hoặc mã thanh toán (LB…), như `ORDER_OR_PAYMENT_CODE_PATTERN` của backend. */
export const ORDER_OR_PAYMENT_CODE_PATTERN = /^(DH|LB)\d{6,}$/i;

// Mã dính liền chữ số trong nội dung chuyển khoản ("...LB001430thanh toan"), không ăn vào "XLB…" (như backend).
const CODE_IN_CONTENT = /(?<![A-Z])(DH|LB)(\d{6,})(?!\d)/i;

/**
 * Giá trị điền sẵn cho ô "Gắn vào đơn": mã đơn đã gắn, rồi mã SePay nhận diện, rồi mã tìm thấy trong nội dung.
 * Chỉ nhận giá trị đúng dạng DH… / LB…; không có thì để trống cho quản trị viên nhập.
 */
export const suggestOrderCode = (transfer: UnmatchedTransfer) => {
    for (const candidate of [transfer.orderCode, transfer.code]) {
        const value = candidate?.trim().toUpperCase();
        if (value && ORDER_OR_PAYMENT_CODE_PATTERN.test(value)) return value;
    }
    const matched = transfer.content?.toUpperCase().match(CODE_IN_CONTENT);
    return matched ? `${matched[1]}${matched[2]}` : "";
};

export const formatMoney = (value?: number | null) => `${Number(value || 0).toLocaleString("vi-VN")}đ`;

export const formatDateTime = (value?: string | null) => {
    if (!value) return "--";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString("vi-VN");
};

/** Trang chi tiết đơn của nhân viên (quản trị viên có đủ quyền nhân viên); `_id` của đơn là mã DH…. */
export const staffOrderHref = (orderCode: string) => `/admin/orders/${encodeURIComponent(orderCode)}`;
