// Nguồn duy nhất cho nhãn, màu và quy tắc chuyển trạng thái đơn hàng; khách, nhân viên và quản trị dùng chung.
// Quy tắc nghiệp vụ là của backend: bảng dưới đây chép lại `TRANSITIONS`, `checkCustomerCancel` và
// `ORDER_STATUS_LABELS` trong `apps/order/src/app/modules/order/utils/order-state.util.ts`, và
// `PAYMENT_METHOD` / `PAYMENT_STATUS` trong `libs/constants/src/lib/enum/order.enum.ts`. Đổi bên đó thì đổi ở đây.

import type { OrderStatusHistoryEntry } from "../../services/orderService";

export type StatusTone = "amber" | "blue" | "violet" | "emerald" | "rose" | "slate";

/** Lớp Tailwind theo tông màu, dùng cho mọi badge và ô chọn trạng thái. */
export const STATUS_TONE_CLASS: Record<StatusTone, string> = {
    amber: "border-amber-200 bg-amber-50 text-amber-700",
    blue: "border-blue-200 bg-blue-50 text-blue-700",
    violet: "border-violet-200 bg-violet-50 text-violet-700",
    emerald: "border-emerald-200 bg-emerald-50 text-emerald-700",
    rose: "border-rose-200 bg-rose-50 text-rose-700",
    slate: "border-slate-200 bg-slate-50 text-slate-600",
};

interface StatusMeta {
    label: string;
    tone: StatusTone;
}

interface OrderStatusMeta extends StatusMeta {
    // Mã màu cho biểu đồ (SVG cần mã màu), cùng tông với badge; hai trạng thái chờ khác sắc độ để tách lát.
    chartColor: string;
}

/** Trạng thái đơn hiển thị ra ngoài, theo thứ tự vòng đời (`VISIBLE_ORDER_STATUSES` của backend). */
export const ORDER_STATUSES = [
    "PENDING_PAYMENT",
    "PENDING_CONFIRMATION",
    "CONFIRMED",
    "SHIPPING",
    "DELIVERED",
    "CANCELLED",
    "RETURNED",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** Nhãn khớp `ORDER_STATUS_LABELS` của backend (cũng là nhãn API thống kê trả về). */
export const ORDER_STATUS_META: Record<OrderStatus, OrderStatusMeta> = {
    PENDING_PAYMENT: { label: "Chờ thanh toán", tone: "amber", chartColor: "#FCD34D" },
    PENDING_CONFIRMATION: { label: "Chờ xác nhận", tone: "amber", chartColor: "#F59E0B" },
    CONFIRMED: { label: "Đang xử lý", tone: "blue", chartColor: "#3B82F6" },
    SHIPPING: { label: "Đang giao", tone: "violet", chartColor: "#8B5CF6" },
    DELIVERED: { label: "Hoàn thành", tone: "emerald", chartColor: "#10B981" },
    CANCELLED: { label: "Đã hủy", tone: "rose", chartColor: "#F43F5E" },
    // RETURNED chỉ có ở đơn lịch sử nhập từ dữ liệu chatbot; hệ thống chưa có luồng trả hàng.
    RETURNED: { label: "Đã trả hàng", tone: "slate", chartColor: "#94A3B8" },
};

const isOrderStatus = (status?: string): status is OrderStatus =>
    Boolean(status && Object.prototype.hasOwnProperty.call(ORDER_STATUS_META, status));

/** Trạng thái kết thúc: không còn thao tác nào. */
export const FINAL_ORDER_STATUSES: OrderStatus[] = ["DELIVERED", "CANCELLED", "RETURNED"];

export const isFinalOrderStatus = (status?: string) =>
    FINAL_ORDER_STATUSES.includes(status as OrderStatus);

export const formatOrderStatus = (status?: string) =>
    isOrderStatus(status) ? ORDER_STATUS_META[status].label : status || "Chưa cập nhật";

export const getOrderStatusTone = (status?: string): StatusTone =>
    isOrderStatus(status) ? ORDER_STATUS_META[status].tone : "slate";

export const getOrderStatusChartColor = (status?: string) =>
    isOrderStatus(status) ? ORDER_STATUS_META[status].chartColor : "#CBD5E1";

/** Thứ tự vòng đời của trạng thái (để sắp xếp số liệu thống kê); trạng thái lạ xếp cuối. */
export const orderStatusRank = (status?: string) => {
    const index = ORDER_STATUSES.indexOf(status as OrderStatus);
    return index === -1 ? ORDER_STATUSES.length : index;
};

// ---------- Phương thức thanh toán ----------

/** Phương thức theo thứ tự hiển thị (bộ lọc, thống kê). */
export const PAYMENT_METHODS = ["COD", "SEPAY", "CASH", "BANK_TRANSFER", "MOMO", "ZALOPAY", "CARD"] as const;

// Khi đặt hàng chỉ có COD và SEPAY; các phương thức còn lại chỉ có ở đơn cũ nhập từ dữ liệu chatbot.
// Nhãn khớp `PAYMENT_METHOD_LABELS` của backend, trừ COD và SEPAY được ghi rõ hơn cho khách
// (backend ghi "COD" và "Chuyển khoản"; SEPAY cần phân biệt với BANK_TRANSFER của đơn cũ).
export const PAYMENT_METHOD_LABELS: Record<string, string> = {
    COD: "Thanh toán khi nhận hàng (COD)",
    SEPAY: "Chuyển khoản (quét mã QR)",
    CASH: "Tiền mặt",
    BANK_TRANSFER: "Chuyển khoản",
    MOMO: "Ví MoMo",
    ZALOPAY: "ZaloPay",
    CARD: "Thẻ tín dụng",
};

export const formatPaymentMethod = (method?: string) =>
    PAYMENT_METHOD_LABELS[method || ""] || method || "Chưa cập nhật";

/** Nhãn ngắn cho bảng và ô lọc của trang quản trị (cột hẹp). */
export const PAYMENT_METHOD_SHORT_LABELS: Record<string, string> = {
    COD: "COD",
    SEPAY: "Chuyển khoản QR",
    CASH: "Tiền mặt",
    BANK_TRANSFER: "Chuyển khoản",
    MOMO: "Ví MoMo",
    ZALOPAY: "ZaloPay",
    CARD: "Thẻ tín dụng",
};

export const formatPaymentMethodShort = (method?: string) =>
    PAYMENT_METHOD_SHORT_LABELS[method || ""] || formatPaymentMethod(method);

/**
 * Bộ lọc "Thanh toán" của danh sách đơn nhân viên (giá trị trên URL `?payment=`): Đã thanh toán = PAID; Chưa thanh toán
 * = UNPAID (COD chưa thu) + PENDING (chuyển khoản đang chờ), backend nhận nhiều trạng thái cách dấu phẩy; Cần hoàn tiền
 * = cờ `refundRequired` (mọi trạng thái).
 */
export const ORDER_PAYMENT_FILTERS = [
    { value: "paid", label: "Đã thanh toán", query: { paymentStatus: "PAID" } },
    { value: "unpaid", label: "Chưa thanh toán", query: { paymentStatus: "UNPAID,PENDING" } },
    { value: "refund", label: "Cần hoàn tiền", query: { refundRequired: true as const } },
] as const;

export type OrderPaymentFilter = (typeof ORDER_PAYMENT_FILTERS)[number]["value"];

/** Link tới danh sách đơn quản trị đã lọc sẵn (chuông "Cần xử lý", thẻ số liệu Tổng quan). */
export const adminOrdersHref = (filters: { status?: string; payment?: OrderPaymentFilter } = {}) => {
    const params = new URLSearchParams();
    if (filters.status) params.set("status", filters.status);
    if (filters.payment) params.set("payment", filters.payment);
    const query = params.toString();
    return query ? `/admin/orders?${query}` : "/admin/orders";
};

// ---------- Trạng thái thanh toán ----------

/** Lý do backend ghi khi đơn chuyển khoản quá hạn: thanh toán thành FAILED kèm lý do này (không có trạng thái EXPIRED). */
export const PAYMENT_EXPIRED_REASON = "PAYMENT_EXPIRED";

export const PAYMENT_STATUS_META: Record<string, StatusMeta> = {
    UNPAID: { label: "Chưa thanh toán", tone: "amber" },
    PENDING: { label: "Chờ thanh toán", tone: "amber" },
    PAID: { label: "Đã thanh toán", tone: "emerald" },
    FAILED: { label: "Thanh toán thất bại", tone: "rose" },
    CANCELLED: { label: "Đã hủy thanh toán", tone: "rose" },
};

export const isPaymentExpired = (status?: string, failureReason?: string | null) =>
    status === "FAILED" && failureReason === PAYMENT_EXPIRED_REASON;

export const formatPaymentStatus = (status?: string, failureReason?: string | null) => {
    if (isPaymentExpired(status, failureReason)) return "Hết hạn thanh toán";
    return PAYMENT_STATUS_META[status || ""]?.label || status || "Chưa cập nhật";
};

export const getPaymentStatusTone = (status?: string): StatusTone =>
    PAYMENT_STATUS_META[status || ""]?.tone || "slate";

// ---------- Thao tác của khách ----------

/** Khách tự huỷ được đơn chờ thanh toán hoặc chờ xác nhận, và chưa thanh toán (`checkCustomerCancel`). */
export const canCancelOrder = (order: { orderStatus: string; paymentStatus: string }) =>
    ["PENDING_PAYMENT", "PENDING_CONFIRMATION"].includes(order.orderStatus) &&
    order.paymentStatus !== "PAID";

// Đơn chuyển khoản còn chờ tiền thì khách quay lại trang mã QR để trả.
export const canPayOrder = (order: { paymentMethod: string; paymentStatus: string; orderStatus: string }) =>
    order.paymentMethod === "SEPAY" &&
    order.orderStatus === "PENDING_PAYMENT" &&
    ["UNPAID", "PENDING"].includes(order.paymentStatus);

export const getPaymentPagePath = (orderCode: string) =>
    `/checkout/payment?orderId=${encodeURIComponent(orderCode)}`;

// ---------- Thao tác của nhân viên (và quản trị viên, có đủ quyền nhân viên) ----------

/**
 * Thao tác nhân viên làm được theo bảng chuyển trạng thái của backend:
 * - PENDING_PAYMENT: không có (chỉ hệ thống khi nhận đủ tiền / hết hạn, hoặc khách tự huỷ).
 * - PENDING_CONFIRMATION: xác nhận (`/confirm`) hoặc từ chối (`/reject`, quyền `order.reject`, bắt buộc lý do).
 * - CONFIRMED: chuyển sang đang giao (`/status`) hoặc huỷ (`/cancel`, bắt buộc lý do).
 * - SHIPPING: giao xong (`/status`) hoặc huỷ (`/cancel`, bắt buộc lý do).
 * Backend cũng nhận `/cancel` cho đơn chờ xác nhận (cùng saga huỷ); giao diện dùng "Từ chối" cho trường hợp đó.
 */
export type StaffOrderAction = "confirm" | "reject" | "ship" | "deliver" | "cancel";

export const STAFF_ORDER_ACTION_LABELS: Record<StaffOrderAction, string> = {
    confirm: "Xác nhận đơn",
    reject: "Từ chối đơn",
    ship: "Chuyển sang đang giao",
    deliver: "Đã giao xong",
    cancel: "Hủy đơn",
};

const STAFF_ACTIONS_BY_STATUS: Partial<Record<OrderStatus, StaffOrderAction[]>> = {
    PENDING_CONFIRMATION: ["confirm", "reject"],
    CONFIRMED: ["ship", "cancel"],
    SHIPPING: ["deliver", "cancel"],
};

export const getStaffOrderActions = (status?: string): StaffOrderAction[] =>
    isOrderStatus(status) ? STAFF_ACTIONS_BY_STATUS[status] || [] : [];

/** Thao tác cần lý do (mở hộp thoại nhập lý do). */
export const staffActionNeedsReason = (action: StaffOrderAction) =>
    action === "reject" || action === "cancel";

// ---------- Dòng thời gian ----------

export type TimelineState = "done" | "current" | "failed";

export interface OrderTimelineStep {
    key: string;
    status: string;
    label: string;
    state: TimelineState;
    at?: string;
    actor?: string;
    reason?: string | null;
}

export interface TimelineOrder {
    orderStatus: string;
    createdAt?: string;
    user?: { _id?: string };
    statusHistory?: OrderStatusHistoryEntry[];
}

export type TimelineViewer = "customer" | "staff";

/** Người đổi trạng thái là hệ thống (webhook SePay, tác vụ hết hạn), như `SYSTEM_ACTOR` của backend. */
const SYSTEM_ACTOR = "SYSTEM";

const actorLabel = (changedBy: string, order: TimelineOrder, viewer: TimelineViewer) => {
    if (changedBy === SYSTEM_ACTOR) return "Hệ thống";
    if (order.user?._id && changedBy === order.user._id) return viewer === "customer" ? "Bạn" : "Khách hàng";
    return viewer === "customer" ? "Cửa hàng" : "Nhân viên";
};

const stepState = (status: string, isLast: boolean): TimelineState => {
    if (status === "CANCELLED" || status === "RETURNED") return "failed";
    return isLast && !isFinalOrderStatus(status) ? "current" : "done";
};

/**
 * Dòng thời gian dựng từ `statusHistory` của API chi tiết (mỗi lần đổi trạng thái một dòng: giờ, người đổi, lý do).
 * Đơn cũ nhập từ dữ liệu có sẵn có thể không có lịch sử: khi đó chỉ hiện trạng thái hiện tại, không đoán thêm bước.
 */
export const getOrderTimeline = (order: TimelineOrder, viewer: TimelineViewer): OrderTimelineStep[] => {
    const history = (order.statusHistory || []).filter((entry) => isOrderStatus(entry.status));
    if (!history.length) {
        return [
            {
                key: `current-${order.orderStatus}`,
                status: order.orderStatus,
                label: formatOrderStatus(order.orderStatus),
                state: stepState(order.orderStatus, true),
            },
        ];
    }
    return history.map((entry, index) => ({
        key: `${entry.status}-${entry.createdAt}-${index}`,
        status: entry.status,
        label: formatOrderStatus(entry.status),
        state: stepState(entry.status, index === history.length - 1),
        at: entry.createdAt,
        actor: actorLabel(entry.changedBy, order, viewer),
        reason: entry.reason,
    }));
};
