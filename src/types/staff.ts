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
    // Đơn đã nhận tiền (đủ hoặc một phần) rồi bị huỷ: cần hoàn tiền tay cho khách.
    refundRequired?: boolean;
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
