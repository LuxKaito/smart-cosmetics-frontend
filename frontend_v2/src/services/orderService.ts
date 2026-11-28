import { apiRequest } from "../lib/apiClient";
import type { Voucher } from "../types/voucher";

// Phương thức khách chọn được khi đặt hàng.
export type CheckoutPaymentMethod = "COD" | "SEPAY";
// Đơn cũ nhập từ dữ liệu có sẵn còn mang các phương thức lịch sử.
export type PaymentMethod =
    | CheckoutPaymentMethod
    | "CASH"
    | "BANK_TRANSFER"
    | "MOMO"
    | "ZALOPAY"
    | "CARD";

export interface CheckoutSummaryItem {
    productId: string;
    name: string;
    image?: string;
    quantity: number;
    unitPrice: number;
    originalUnitPrice?: number;
    lineTotal: number;
    lineOriginalTotal?: number;
    lineDiscount?: number;
    priceChanged?: boolean;
}

export interface CheckoutShippingInfo {
    method: string;
    zone: "inner_hcm" | "nationwide";
    deliveryLabel?: string;
    estimatedDeliveryMinDays?: number;
    estimatedDeliveryMaxDays?: number;
    estimatedDeliveryDate: string;
    estimatedDeliveryText: string;
    fee: number;
    feeBeforeDiscount?: number;
    freeShippingApplied: boolean;
    freeShippingThreshold: number;
}

export interface CheckoutSummary {
    cartId: string;
    items: CheckoutSummaryItem[];
    subtotal: number;
    discount: number;
    itemDiscount?: number;
    voucherDiscount?: number;
    voucher?: Voucher | null;
    availableVouchers?: Voucher[];
    shippingFee: number;
    total: number;
    shipping?: CheckoutShippingInfo;
    availablePaymentMethods: CheckoutPaymentMethod[];
}

export interface CreateOrderPayload {
    shippingAddress: {
        fullName: string;
        phone: string;
        province: string;
        district: string;
        ward: string;
        addressLine: string;
    };
    paymentMethod: CheckoutPaymentMethod;
    note?: string;
    voucherCode?: string;
}

/** Một lần đổi trạng thái (`statusHistory` của API chi tiết). `changedBy`: mã khách, id nhân viên hoặc SYSTEM. */
export interface OrderStatusHistoryEntry {
    status: string;
    changedBy: string;
    reason: string | null;
    createdAt: string;
}

export interface OrderItem {
    _id: string;
    id?: string;
    orderCode?: string;
    // Người đặt; `_id` là mã khách hàng (dùng để biết dòng lịch sử nào do khách đổi).
    user?: {
        _id?: string;
        name?: string;
        email?: string | null;
    };
    totalAmount: number;
    subtotal?: number;
    discount?: number;
    shippingFee?: number;
    paymentMethod: PaymentMethod;
    paymentStatus: string;
    orderStatus: string;
    items: OrderLineItem[];
    shippingAddress?: {
        fullName: string;
        phone: string;
        province: string;
        district: string;
        ward: string;
        addressLine: string;
    };
    note?: string;
    voucherCode?: string;
    // FAILED kèm PAYMENT_EXPIRED là hết hạn chuyển khoản.
    paymentFailureReason?: string | null;
    // Đơn đã nhận tiền (đủ hoặc một phần) rồi bị huỷ: cửa hàng phải hoàn tiền tay.
    refundRequired?: boolean;
    // Hoá đơn PDF, có sau khi nhân viên xác nhận đơn.
    invoiceUrl?: string | null;
    paidAt?: string | null;
    cancelledAt?: string | null;
    cancelReason?: string | null;
    createdAt?: string;
    updatedAt?: string;
    // Chỉ có ở API chi tiết.
    statusHistory?: OrderStatusHistoryEntry[];
}

export interface OrderLineItem {
    productId:
        | string
        | {
              _id?: string;
              id?: string;
              slug?: string;
          };
    productNameSnapshot: string;
    imageSnapshot?: string;
    quantity: number;
    priceSnapshot: number;
    lineTotal: number;
}

export async function fetchCheckoutSummary(
    province?: string,
    voucherCode?: string,
): Promise<CheckoutSummary> {
    const normalizedProvince = province?.trim() || undefined;
    const normalizedVoucherCode = voucherCode?.trim() || undefined;
    return apiRequest<CheckoutSummary>({
        url: "/checkout/summary",
        params: {
            ...(normalizedProvince ? { province: normalizedProvince } : {}),
            ...(normalizedVoucherCode ? { voucherCode: normalizedVoucherCode } : {}),
        },
    });
}

export async function createOrder(
    payload: CreateOrderPayload,
): Promise<{
    order: OrderItem;
    paymentUrl?: string;
    successUrl?: string;
}> {
    return apiRequest<{
        order: OrderItem;
        paymentUrl?: string;
        successUrl?: string;
    }>({
        url: "/orders",
        method: "POST",
        data: payload,
    });
}

export async function fetchMyOrders(): Promise<OrderItem[]> {
    const data = await apiRequest<{ orders: OrderItem[] }>({
        url: "/orders/my",
    });
    return data?.orders || [];
}

export async function fetchOrderById(orderId: string): Promise<OrderItem> {
    const data = await apiRequest<{ order: OrderItem }>({
        url: `/orders/${orderId}`,
    });
    return data.order;
}

// Thông tin chuyển khoản SePay của một đơn; trang /checkout/payment hỏi lại định kỳ.
export interface OrderPaymentInfo {
    orderCode: string;
    amount: number;
    // Khách chuyển thiếu thì đơn vẫn chờ; mã QR khi đó mang số còn thiếu.
    paidAmount?: number;
    remainingAmount?: number;
    method: PaymentMethod;
    status: string;
    orderStatus: string;
    qrUrl?: string | null;
    bankCode?: string | null;
    bankName?: string | null;
    accountNumber?: string | null;
    accountName?: string | null;
    transferContent?: string | null;
    dueAt?: string | null;
    paidAt?: string | null;
}

export async function fetchOrderPayment(
    orderCode: string,
): Promise<OrderPaymentInfo> {
    return apiRequest<OrderPaymentInfo>({
        url: `/payments/orders/${encodeURIComponent(orderCode)}`,
    });
}

export async function cancelOrder(
    orderId: string,
    reason = "Khách hàng hủy",
): Promise<{ order: OrderItem }> {
    return apiRequest<{ order: OrderItem }>({
        url: `/orders/${orderId}/cancel`,
        method: "PATCH",
        data: { reason },
    });
}
