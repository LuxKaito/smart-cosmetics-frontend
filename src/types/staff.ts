import type { Pagination } from "./api";
import type { User } from "./auth";
import type { OrderStatusHistoryEntry, PaymentMethod } from "../services/orderService";

export interface StaffOrder {
    _id: string;
    orderCode?: string;
    user?: {
        _id?: string;
        name?: string;
        email?: string | null;
    };
    items: Array<{
        productId?: string | { _id?: string };
        productNameSnapshot: string;
        imageSnapshot?: string;
        quantity: number;
        priceSnapshot: number;
        lineTotal: number;
        /** Biến thể đã đặt; null ở đơn cũ trước khi có biến thể. */
        variant_id?: string | null;
        variant_title?: string | null;
        /** Nhãn phân loại lúc đặt ("Dung tích"); null ở đơn cũ = "Phân loại". */
        variant_label?: string | null;
    }>;
    shippingAddress?: {
        fullName: string;
        phone: string;
        province: string;
        district: string;
        ward: string;
        addressLine: string;
    };
    subtotal: number;
    discount: number;
    shippingFee: number;
    totalAmount: number;
    paymentMethod: PaymentMethod;
    paymentStatus: string;
    orderStatus: string;
    // FAILED kèm PAYMENT_EXPIRED là hết hạn chuyển khoản.
    paymentFailureReason?: string | null;
    // Cần hoàn tiền tay: đơn đã nhận tiền rồi bị huỷ, hoặc khách chuyển thừa (hoàn phần thừa, đơn vẫn chạy).
    refundRequired?: boolean;
    // Nhân viên đã bấm "Đã hoàn tiền": giờ, email người ghi nhận, mã tham chiếu lệnh chuyển, ghi chú.
    refundedAt?: string | null;
    refundedBy?: string | null;
    refundReference?: string | null;
    refundNote?: string | null;
    invoiceUrl?: string | null;
    voucherCode?: string;
    note?: string;
    handledBy?: string | null;
    paidAt?: string | null;
    cancelledAt?: string | null;
    cancelReason?: string | null;
    createdAt?: string;
    updatedAt?: string;
    // Chỉ có ở API chi tiết (`GET /staff/orders/:id`); các API thao tác không trả kèm.
    statusHistory?: OrderStatusHistoryEntry[];
    // Khối thanh toán (chi tiết và kết quả "Đã hoàn tiền"); null khi đơn không có bản ghi thanh toán.
    payment?: StaffOrderPayment | null;
}

/** Trạng thái bản ghi thanh toán (bảng payments), khác `paymentStatus` của đơn: hết hạn ở đây là EXPIRED. */
export type PaymentRecordStatus = "PENDING" | "PAID" | "EXPIRED" | "CANCELLED";

/** Trạng thái một khoản tiền SePay báo về. */
export type BankTransferStatus = "MATCHED" | "UNMATCHED" | "IGNORED" | "RESOLVED";

/** Một khoản tiền SePay đã ghi vào thanh toán của đơn (màn hình nhân viên). */
export interface StaffOrderTransfer {
    // "Mã bên cổng thanh toán": mã giao dịch của SePay.
    sepayId: string;
    // Mã tham chiếu của ngân hàng (FT…).
    referenceCode: string | null;
    gateway: string | null;
    amount: number;
    transactionDate: string | null;
    status: BankTransferStatus;
    issue: string | null;
}

export interface StaffOrderPayment {
    method: PaymentMethod;
    status: PaymentRecordStatus;
    // Mã thanh toán in trên QR (LB…); null với COD.
    transferContent: string | null;
    amount: number;
    paidAmount: number;
    remaining: number;
    dueAt: string | null;
    transfers: StaffOrderTransfer[];
}

export interface StaffOrderListResult {
    items: StaffOrder[];
    pagination: Pagination;
    stats?: StaffOrderStats;
}

/** Số đơn theo nhóm trạng thái; `pending` gồm chờ thanh toán và chờ xác nhận, `processing` là đã xác nhận. */
export interface StaffOrderStats {
    total: number;
    pending: number;
    processing: number;
    shipping: number;
    completed: number;
    cancelled: number;
    // Đơn đã trả hàng (chỉ có ở dữ liệu lịch sử).
    returned: number;
}

export interface StaffCustomer extends User {
    /** Mã khách hàng (KH0001); tài khoản chưa có mã thì null. */
    customerCode?: string | null;
    isBlocked?: boolean;
    phone?: string;
    createdAt?: string;
    lastLoginAt?: string;
}

export interface StaffCustomerListResult {
    items: StaffCustomer[];
    pagination: Pagination;
    stats?: StaffCustomerStats;
}

export interface StaffCustomerStats {
    total: number;
    active: number;
    blocked: number;
    verified: number;
    unverified: number;
}

export interface StaffOverview {
    orders: StaffOrderStats;
    customers: StaffCustomerStats;
    // Nguồn không trả lời kịp (vd. "user-access"): phần số liệu tương ứng là 0 giả, không được hiện như số thật.
    unavailable?: string[];
}
