"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { shiftDate, vietnamToday } from "../../../lib/bookingTime";
import { adminOverviewService, type AdminOverviewQuery } from "../../../services/adminOverviewService";
import { staffOrderService } from "../../../services/staffOrderService";
import { staffService } from "../../../services/staffService";

// Truy vấn của trang Tổng quan, dùng chung khoá cache với chuông "Cần xử lý" ở dải đầu trang để hai nơi luôn cùng số
// và không gọi API hai lần. Mỗi truy vấn chỉ chạy khi người dùng có quyền mà BFF đòi (`enabled`).

const REFRESH_MS = 60_000;

/**
 * Khoảng lịch hẹn của trang Tổng quan: hôm nay + 6 ngày tới (API cho tối đa 7 ngày). Chuông "Cần xử lý" dùng đúng
 * khoảng này để chung khoá cache `useStaffSchedule` (một lần gọi `GET /staff/appointments`).
 */
export const dashboardScheduleRange = (today = vietnamToday()) => ({ from: today, to: shiftDate(today, 6) });

export const DASHBOARD_KEY = ["admin-dashboard"] as const;

/** `GET /staff/overview` (quyền `order.get_all`): số đơn theo nhóm trạng thái và số khách, tính trên TOÀN BỘ dữ liệu. */
export function useStaffOverview(enabled: boolean) {
    return useQuery({
        queryKey: [...DASHBOARD_KEY, "staff-overview"],
        queryFn: () => staffService.overview(),
        enabled,
        refetchInterval: REFRESH_MS,
        refetchOnWindowFocus: true,
    });
}

/** 5 đơn mới nhất đang "Chờ xác nhận" + tổng số đơn chờ (`pagination.total`); đơn chờ thanh toán không tính. */
export function usePendingConfirmationOrders(enabled: boolean) {
    return useQuery({
        queryKey: [...DASHBOARD_KEY, "pending-confirmation"],
        queryFn: () => staffOrderService.list({ orderStatus: "PENDING_CONFIRMATION", limit: 5 }),
        enabled,
        refetchInterval: REFRESH_MS,
        refetchOnWindowFocus: true,
    });
}

/** Số đơn "Cần hoàn tiền" (đã nhận tiền rồi huỷ, hoặc khách chuyển thừa): `pagination.total` của bộ lọc `refundRequired`. */
export function useRefundRequiredCount(enabled: boolean) {
    return useQuery({
        queryKey: [...DASHBOARD_KEY, "refund-required"],
        queryFn: async () => (await staffOrderService.list({ refundRequired: true, limit: 1 })).pagination.total,
        enabled,
        refetchInterval: REFRESH_MS,
        refetchOnWindowFocus: true,
    });
}

/** `GET /admin/overview` (quyền `statistics.view`): doanh thu, đơn theo ngày, top sản phẩm… trong khoảng đã chọn. */
export function useAdminOverview(query: AdminOverviewQuery, enabled: boolean) {
    return useQuery({
        queryKey: [...DASHBOARD_KEY, "admin-overview", query],
        queryFn: () => adminOverviewService.getOverview(query),
        enabled,
        placeholderData: keepPreviousData,
        refetchInterval: REFRESH_MS,
        refetchOnWindowFocus: true,
    });
}
