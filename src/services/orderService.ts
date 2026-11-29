import { apiRequest } from "../lib/apiClient";
import { isFlashSaleLine } from "../lib/flashSale";
import { readLineVariant } from "../lib/variants";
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
    /** Biến thể của dòng (đọc qua readLineVariant: `variantId` / `variant_id` / `selectedVariant`); null ở giỏ cũ. */
    variantId?: string | null;
    variantTitle?: string | null;
    /** Nhãn phân loại ("Dung tích"); null = "Phân loại". */
    variantLabel?: string | null;
    name: string;
    image?: string;
    quantity: number;
    unitPrice: number;
    originalUnitPrice?: number;
    lineTotal: number;
    lineOriginalTotal?: number;
    lineDiscount?: number;
    priceChanged?: boolean;
    /** Dòng được tính giá flash sale (suy từ cờ backend trả, xem isFlashSaleLine). */
    isFlashSale?: boolean;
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
    /**
     * Tổng tiền của tóm tắt thanh toán khách đang xem (cùng tỉnh, cùng mã giảm giá). Máy chủ tính lại mà khác số này thì
     * 409 PRICE_CHANGED { expectedTotal, total, summary } và không tạo đơn.
     */
    expectedTotal?: number;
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
    // Cửa hàng phải hoàn tiền tay: đơn đã nhận tiền rồi bị huỷ, hoặc khách chuyển thừa (hoàn phần thừa).
    refundRequired?: boolean;
    // Cửa hàng đã hoàn tiền: giờ ghi nhận và mã tham chiếu lệnh chuyển.
    refundedAt?: string | null;
    refundReference?: string | null;
    // Hoá đơn PDF, có sau khi nhân viên xác nhận đơn.
    invoiceUrl?: string | null;
    paidAt?: string | null;
    cancelledAt?: string | null;
    cancelReason?: string | null;
    createdAt?: string;
    updatedAt?: string;
    // Chỉ có ở API chi tiết.
    statusHistory?: OrderStatusHistoryEntry[];
    // Khối thanh toán ở API chi tiết (`GET /orders/:id`); null khi đơn không có bản ghi thanh toán.
    payment?: OrderPaymentSummary | null;
}

/** Một khoản tiền đã ghi vào đơn, phần khách được xem. */
export interface OrderTransfer {
    // Mã tham chiếu của ngân hàng (FT…): khách dùng khi cần đối chiếu với cửa hàng.
    referenceCode: string | null;
    amount: number;
    transactionDate: string | null;
}

export interface OrderPaymentSummary {
    // Mã thanh toán in trên QR (LB…); null với COD.
    transferContent: string | null;
    paidAmount: number;
    remaining: number;
    transfers: OrderTransfer[];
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
    /** Dòng được tính giá flash sale lúc đặt. */
    flash_sale?: boolean;
    /** Biến thể đã đặt (khách giao đúng dung tích / màu này); null ở đơn cũ trước khi có biến thể. */
    variant_id?: string | null;
    variant_title?: string | null;
    /** Nhãn phân loại lúc đặt ("Dung tích: 50ml"); null ở đơn cũ = "Phân loại". */
    variant_label?: string | null;
}

export async function fetchCheckoutSummary(
    province?: string,
    voucherCode?: string,
): Promise<CheckoutSummary> {
    const normalizedProvince = province?.trim() || undefined;
    const normalizedVoucherCode = voucherCode?.trim() || undefined;
    const summary = await apiRequest<CheckoutSummary>({
        url: "/checkout/summary",
        params: {
            ...(normalizedProvince ? { province: normalizedProvince } : {}),
            ...(normalizedVoucherCode ? { voucherCode: normalizedVoucherCode } : {}),
        },
    });
    return {
        ...summary,
        items: (summary?.items || []).map((item) => ({
            ...item,
            ...readLineVariant(item),
            isFlashSale: isFlashSaleLine(item),
        })),
    };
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

/**
 * "Huỷ thanh toán" ở trang mã QR: huỷ đơn chuyển khoản khi cửa hàng chưa nhận đồng nào (qua saga huỷ có sẵn).
 * 409 PAYMENT_CANNOT_BE_CANCELLED khi đã nhận tiền; 404 khi không phải đơn của khách.
 */
export async function cancelOrderPayment(
    orderCode: string,
): Promise<OrderPaymentInfo> {
    return apiRequest<OrderPaymentInfo>({
        url: `/payments/orders/${encodeURIComponent(orderCode)}/cancel`,
        method: "POST",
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
