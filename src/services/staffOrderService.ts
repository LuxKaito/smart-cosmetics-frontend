import { apiRequest } from "../lib/apiClient";
import type { StaffOrder, StaffOrderListResult } from "../types/staff";
import type { PaymentMethod } from "./orderService";
import type { StaffOrderAction } from "../components/orders/orderStatus";
import { cleanStaffQuery, normalizeStaffPagination } from "./staffShared";

export interface StaffOrderQuery {
    page?: number;
    limit?: number;
    search?: string;
    orderStatus?: string;
    paymentMethod?: PaymentMethod;
    paymentStatus?: string;
    dateFrom?: string;
    dateTo?: string;
    // true: chỉ đơn "Cần hoàn tiền". Không gửi `false` (backend hiểu là "chỉ đơn không cần hoàn").
    refundRequired?: true;
}

export const staffOrderService = {
    async list(query: StaffOrderQuery = {}): Promise<StaffOrderListResult> {
        const data = await apiRequest<StaffOrderListResult>({
            url: "/staff/orders",
            params: cleanStaffQuery(query),
        });
        return {
            ...data,
            items: data.items || [],
            pagination: normalizeStaffPagination(data.pagination),
        };
    },
    async detail(orderId: string): Promise<StaffOrder> {
        const data = await apiRequest<{ order: StaffOrder }>({
            url: `/staff/orders/${orderId}`,
        });
        return data.order;
    },
    async confirm(orderId: string): Promise<StaffOrder> {
        const data = await apiRequest<{ order: StaffOrder }>({
            url: `/staff/orders/${orderId}/confirm`,
            method: "PATCH",
        });
        return data.order;
    },
    async updateStatus(orderId: string, orderStatus: string): Promise<StaffOrder> {
        const data = await apiRequest<{ order: StaffOrder }>({
            url: `/staff/orders/${orderId}/status`,
            method: "PATCH",
            data: { orderStatus },
        });
        return data.order;
    },
    // Huỷ đơn đã xác nhận hoặc đang giao; backend bắt buộc lý do.
    async cancel(orderId: string, reason: string): Promise<StaffOrder> {
        const data = await apiRequest<{ order: StaffOrder }>({
            url: `/staff/orders/${orderId}/cancel`,
            method: "PATCH",
            data: { reason },
        });
        return data.order;
    },
    // Từ chối đơn chờ xác nhận (quyền `order.reject`); backend bắt buộc lý do.
    async reject(orderId: string, reason: string): Promise<StaffOrder> {
        const data = await apiRequest<{ order: StaffOrder }>({
            url: `/staff/orders/${orderId}/reject`,
            method: "PATCH",
            data: { reason },
        });
        return data.order;
    },
    // Ghi nhận đã hoàn tiền tay (quyền `payment.reconcile`); chỉ cho đơn đang `refundRequired`.
    // 409 ORDER_ALREADY_REFUNDED / ORDER_REFUND_NOT_REQUIRED khi đơn đã đổi trạng thái.
    async markRefunded(orderId: string, payload: { bankReference: string; note?: string }): Promise<StaffOrder> {
        const data = await apiRequest<{ order: StaffOrder }>({
            url: `/staff/orders/${encodeURIComponent(orderId)}/mark-refunded`,
            method: "PATCH",
            data: cleanStaffQuery(payload),
        });
        return data.order;
    },
    // Chạy một thao tác theo bảng chuyển trạng thái (`getStaffOrderActions`).
    async runAction(orderId: string, action: StaffOrderAction, reason = ""): Promise<StaffOrder> {
        if (action === "confirm") return this.confirm(orderId);
        if (action === "ship") return this.updateStatus(orderId, "SHIPPING");
        if (action === "deliver") return this.updateStatus(orderId, "DELIVERED");
        if (action === "reject") return this.reject(orderId, reason);
        return this.cancel(orderId, reason);
    },
};
