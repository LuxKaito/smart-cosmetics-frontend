"use client";

import Link from "next/link";
import { useState } from "react";
import { LayoutDashboard } from "lucide-react";
import { useAdminUser } from "../../components/admin/AdminLayout";
import { userCan } from "../../components/admin/adminNav";
import AppointmentsSection from "../../components/admin/dashboard/AppointmentsSection";
import CustomersSection from "../../components/admin/dashboard/CustomersSection";
import OrdersSection from "../../components/admin/dashboard/OrdersSection";
import SalesSection from "../../components/admin/dashboard/SalesSection";
import type { AdminOverviewQuery } from "../../services/adminOverviewService";

/** Khoảng "Tuỳ chọn" chỉ áp dụng khi đủ hai ngày và từ ≤ đến; chưa đủ thì giữ khoảng đang xem. */
const isCompleteQuery = (query: AdminOverviewQuery) =>
    query.preset !== "custom" || Boolean(query.dateFrom && query.dateTo && query.dateFrom <= query.dateTo);

/**
 * Trang Tổng quan chung của quản trị viên và nhân viên (/admin; /staff và /admin/overview cũ chuyển 308 về đây).
 * Mỗi nhóm hiện theo quyền mà API của nó đòi, nên nhân viên thấy đơn hàng / lịch hẹn / khách hàng, quản trị viên có
 * thêm doanh thu: Vận hành đơn hàng (`order.get_all`) → Lịch hẹn (`appointment.manage`) → Doanh thu & bán hàng
 * (`statistics.view`) → Khách hàng. Mọi con số lấy từ API; khối nào không có dữ liệu thì báo trống, không vẽ số giả.
 */
export default function AdminDashboardPage() {
    const user = useAdminUser();
    const permissions = user.permissions ?? [];
    const seesOrders = userCan(permissions, "order.get_all");
    const seesAppointments = userCan(permissions, "appointment.manage");
    const seesStatistics = userCan(permissions, "statistics.view");
    const seesCustomers = seesOrders && userCan(permissions, "customer.get_all");

    const [draft, setDraft] = useState<AdminOverviewQuery>({ preset: "7d" });
    const [query, setQuery] = useState<AdminOverviewQuery>({ preset: "7d" });
    const changeDraft = (next: AdminOverviewQuery) => {
        setDraft(next);
        if (isCompleteQuery(next)) setQuery(next);
    };

    if (!seesOrders && !seesAppointments && !seesStatistics) {
        return (
            <section className="mx-auto mt-6 flex max-w-lg flex-col items-center rounded-2xl border border-[#F6DCE6] bg-white px-6 py-10 text-center">
                <span className="flex size-14 items-center justify-center rounded-full bg-[#FFF0F5] text-[#B14063]">
                    <LayoutDashboard size={26} aria-hidden="true" />
                </span>
                <h2 className="mt-4 text-lg font-bold text-[#2B1B24]">Chưa có số liệu nào cho tài khoản của bạn</h2>
                <p className="mt-2 text-sm text-[#6B5A62]">
                    Tài khoản chưa được cấp quyền xem đơn hàng, lịch hẹn hay thống kê. Liên hệ quản trị viên nếu bạn cần dùng.
                </p>
                <Link
                    href="/admin/account/password"
                    className="mt-6 text-sm font-semibold text-[#B14063] underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F06C98]">
                    Đổi mật khẩu
                </Link>
            </section>
        );
    }

    return (
        <div className="min-w-0 space-y-8">
            {seesOrders ? <OrdersSection /> : null}
            {seesAppointments ? <AppointmentsSection /> : null}
            {seesStatistics ? <SalesSection query={query} draft={draft} onDraftChange={changeDraft} /> : null}
            {seesCustomers || seesStatistics ? (
                <CustomersSection showAccounts={seesCustomers} showPeriod={seesStatistics} query={query} />
            ) : null}
        </div>
    );
}
