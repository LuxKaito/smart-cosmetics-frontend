"use client";

import Link from "next/link";
import { ClipboardList, Clock, ContactRound, PackageCheck, Truck, UsersRound } from "lucide-react";
import { useEffect, useState } from "react";
import { formatOrderStatus } from "../../components/orders/orderStatus";
import { formatUnavailableSources } from "../../services/adminShared";
import StaffStatCard from "../../components/staff/StaffStatCard";
import { staffService } from "../../services/staffService";
import type { StaffOverview } from "../../types/staff";

const emptyOverview: StaffOverview = {
    orders: {
        total: 0,
        pending: 0,
        processing: 0,
        shipping: 0,
        completed: 0,
        cancelled: 0,
        returned: 0,
    },
    customers: {
        total: 0,
        active: 0,
        blocked: 0,
        verified: 0,
        unverified: 0,
    },
    unavailable: [],
};

export default function StaffDashboardPage() {
    const [overview, setOverview] = useState(emptyOverview);
    const [loaded, setLoaded] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        void staffService
            .overview()
            .then((data) => {
                setOverview(data);
                setLoaded(true);
            })
            .catch((requestError) => {
                setError(
                    requestError instanceof Error
                        ? requestError.message
                        : "Không tải được dashboard nhân viên.",
                );
            });
    }, []);

    // Chưa tải xong, tải lỗi, hoặc nguồn khách hàng không trả lời: hiện "--" thay vì số 0 giả.
    const customersUnavailable = (overview.unavailable || []).includes("user-access");
    const unavailableText = formatUnavailableSources(overview.unavailable);
    const orderValue = (value: number) => (loaded ? String(value ?? 0) : "--");
    const customerValue = (value: number) => (loaded && !customersUnavailable ? String(value ?? 0) : "--");

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-3xl font-bold">Dashboard Staff</h1>
                <p className="mt-2 text-sm text-[#7A6A70]">
                    Theo dõi nhanh đơn hàng và khách hàng cần xử lý.
                </p>
            </div>
            {error ? (
                <p className="rounded-2xl border border-[#FFD4E1] bg-white p-4 text-sm text-[#E11D48]">
                    {error}
                </p>
            ) : null}
            {unavailableText ? (
                <p role="status" className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                    Không lấy được {unavailableText}; các ô tương ứng tạm để trống, vui lòng tải lại sau.
                </p>
            ) : null}
            <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                <StaffStatCard label="Tổng đơn hàng" value={orderValue(overview.orders.total)} icon={ClipboardList} />
                <StaffStatCard label="Chờ thanh toán / xác nhận" value={orderValue(overview.orders.pending)} icon={Clock} />
                <StaffStatCard label={formatOrderStatus("SHIPPING")} value={orderValue(overview.orders.shipping)} icon={Truck} />
                <StaffStatCard label={formatOrderStatus("DELIVERED")} value={orderValue(overview.orders.completed)} icon={PackageCheck} />
                <StaffStatCard label="Tổng khách hàng" value={customerValue(overview.customers.total)} icon={UsersRound} />
                <StaffStatCard label="Khách đang hoạt động" value={customerValue(overview.customers.active)} icon={ContactRound} />
            </section>
            <section className="grid gap-4 md:grid-cols-2">
                <Link
                    href="/staff/orders"
                    className="rounded-[20px] border border-[#FFE3EC] bg-white p-6 shadow-[0_12px_28px_rgba(43,27,36,0.04)] transition hover:border-[#F999B7]">
                    <strong className="text-lg">Quản lý đơn hàng</strong>
                    <p className="mt-2 text-sm text-[#7A6A70]">
                        Xác nhận, cập nhật trạng thái và hủy đơn.
                    </p>
                </Link>
                <Link
                    href="/staff/customers"
                    className="rounded-[20px] border border-[#FFE3EC] bg-white p-6 shadow-[0_12px_28px_rgba(43,27,36,0.04)] transition hover:border-[#F999B7]">
                    <strong className="text-lg">Quản lý khách hàng</strong>
                    <p className="mt-2 text-sm text-[#7A6A70]">
                        Tra cứu thông tin và lịch sử mua hàng.
                    </p>
                </Link>
            </section>
        </div>
    );
}
