"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Ban, ClipboardList, Clock, Eye, PackageCheck, RotateCcw, Search, Settings, Truck } from "lucide-react";
import AdminFilterBar from "../../../components/admin/AdminFilterBar";
import AdminPagination from "../../../components/admin/AdminPagination";
import OrderStatusSelect from "../../../components/admin/OrderStatusSelect";
import StatCard from "../../../components/admin/StatCard";
import StaffOrderReasonDialog, { type StaffReasonAction } from "../../../components/staff/StaffOrderReasonDialog";
import {
    staffOrderService,
    type StaffOrderQuery,
} from "../../../services/staffOrderService";
import type { Pagination } from "../../../types/api";
import type { StaffOrder, StaffOrderStats } from "../../../types/staff";
import type { PaymentMethod } from "../../../services/orderService";
import {
    ORDER_STATUSES,
    PAYMENT_METHODS,
    formatOrderStatus,
    formatPaymentMethod,
    formatPaymentStatus,
    staffActionNeedsReason,
    type StaffOrderAction,
} from "../../../components/orders/orderStatus";
import { getErrorMessage } from "../../../lib/errors";

const emptyPagination: Pagination = { page: 1, limit: 10, total: 0, pages: 1 };
const emptyStats: StaffOrderStats = { total: 0, pending: 0, processing: 0, shipping: 0, completed: 0, cancelled: 0, returned: 0 };
const money = (value?: number) => `${Number(value || 0).toLocaleString("vi-VN")}đ`;

const tabs = [
    { value: "", label: "Tất cả" },
    ...ORDER_STATUSES.map((value) => ({ value, label: formatOrderStatus(value) })),
];

export default function StaffOrdersPage() {
    const [orders, setOrders] = useState<StaffOrder[]>([]);
    const [pagination, setPagination] = useState<Pagination>(emptyPagination);
    const [stats, setStats] = useState(emptyStats);
    const [query, setQuery] = useState<StaffOrderQuery>({ page: 1, limit: 10 });
    const [searchText, setSearchText] = useState("");
    const [paymentMethod, setPaymentMethod] = useState("");
    const [status, setStatus] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);
    // Đơn đang mở hộp thoại lý do (từ chối / hủy).
    const [reasonTarget, setReasonTarget] = useState<{ order: StaffOrder; action: StaffReasonAction } | null>(null);
    const [reasonError, setReasonError] = useState("");

    const loadOrders = useCallback(async () => {
        try {
            setLoading(true);
            setError("");
            const response = await staffOrderService.list(query);
            setOrders(response.items || []);
            setPagination(response.pagination || emptyPagination);
            setStats({ ...emptyStats, ...response.stats });
        } catch (requestError) {
            setOrders([]);
            setError(requestError instanceof Error ? requestError.message : "Không tải được đơn hàng.");
        } finally {
            setLoading(false);
        }
    }, [query]);

    useEffect(() => {
        void loadOrders();
    }, [loadOrders]);

    const applyFilters = () => {
        setQuery((prev) => ({
            ...prev,
            page: 1,
            search: searchText.trim() || undefined,
            paymentMethod: paymentMethod ? (paymentMethod as PaymentMethod) : undefined,
            orderStatus: status || undefined,
            // Chọn một trạng thái cụ thể thì thôi lọc "Cần hoàn tiền" (hai bộ lọc dùng chung thanh tab).
            refundRequired: status ? undefined : prev.refundRequired,
        }));
    };

    const resetFilters = () => {
        setSearchText("");
        setPaymentMethod("");
        setStatus("");
        setQuery({ page: 1, limit: pagination.limit || 10 });
    };

    // Thao tác lấy từ bảng chuyển trạng thái dùng chung; từ chối / hủy mở hộp thoại bắt buộc nhập lý do.
    const handleAction = async (order: StaffOrder, action: StaffOrderAction) => {
        if (staffActionNeedsReason(action)) {
            setReasonError("");
            setReasonTarget({ order, action: action as StaffReasonAction });
            return;
        }
        try {
            setSaving(true);
            setError("");
            await staffOrderService.runAction(order._id, action);
            await loadOrders();
        } catch (requestError) {
            setError(getErrorMessage(requestError, "Không thể cập nhật trạng thái đơn hàng."));
        } finally {
            setSaving(false);
        }
    };

    const submitReason = async (reason: string) => {
        if (!reasonTarget) return;
        try {
            setSaving(true);
            setReasonError("");
            await staffOrderService.runAction(reasonTarget.order._id, reasonTarget.action, reason);
            setReasonTarget(null);
            await loadOrders();
        } catch (requestError) {
            setReasonError(getErrorMessage(requestError, "Không thể cập nhật trạng thái đơn hàng."));
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="min-w-0 space-y-6">
            <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                <div>
                    <h1 className="text-3xl font-bold text-[#2B1B24]">Đơn hàng</h1>
                    <p className="mt-2 text-sm text-[#7A6A70]">Quản lý và theo dõi tất cả đơn hàng trong hệ thống</p>
                </div>
            </div>

            {error ? <p className="rounded-2xl border border-[#FFD4E1] bg-white p-4 text-sm text-[#E11D48]">{error}</p> : null}

            {/* Số theo nhóm của backend: "pending" gồm chờ thanh toán và chờ xác nhận; chỉ theo bộ lọc ngày. */}
            <section className="grid min-w-0 gap-4 md:grid-cols-2 xl:grid-cols-4">
                <StatCard label="Tất cả đơn hàng" value={String(stats.total)} icon={ClipboardList} />
                <StatCard label="Chờ thanh toán / xác nhận" value={String(stats.pending)} icon={Clock} />
                <StatCard label={formatOrderStatus("CONFIRMED")} value={String(stats.processing)} icon={Settings} />
                <StatCard label={formatOrderStatus("SHIPPING")} value={String(stats.shipping)} icon={Truck} />
                <StatCard label={formatOrderStatus("DELIVERED")} value={String(stats.completed)} icon={PackageCheck} />
                <StatCard label={formatOrderStatus("CANCELLED")} value={String(stats.cancelled)} icon={Ban} />
                <StatCard label={formatOrderStatus("RETURNED")} value={String(stats.returned)} icon={RotateCcw} />
            </section>

            <AdminFilterBar>
                <div className="relative">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-[#7A6A70]" size={17} />
                    <input
                        value={searchText}
                        onChange={(event) => setSearchText(event.target.value)}
                        onKeyDown={(event) => {
                            if (event.key === "Enter") applyFilters();
                        }}
                        className="admin-input has-left-icon"
                        placeholder="Tìm theo mã đơn, tên hoặc SĐT..."
                    />
                </div>
                <select value={status} onChange={(event) => setStatus(event.target.value)} className="admin-input">
                    <option value="">Tất cả trạng thái</option>
                    {tabs.filter((tab) => tab.value).map((tab) => (
                        <option key={tab.value} value={tab.value}>
                            {tab.label}
                        </option>
                    ))}
                </select>
                <select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)} className="admin-input">
                    <option value="">Tất cả phương thức</option>
                    {PAYMENT_METHODS.map((method) => (
                        <option key={method} value={method}>
                            {formatPaymentMethod(method)}
                        </option>
                    ))}
                </select>
                <button type="button" onClick={applyFilters} className="h-12 rounded-xl bg-[#F999B7] px-5 font-semibold text-white">
                    Lọc
                </button>
                <button type="button" onClick={resetFilters} className="h-12 rounded-xl border border-[#F999B7] bg-white px-5 font-semibold text-[#F999B7]">
                    Bỏ lọc
                </button>
            </AdminFilterBar>

            <section className="overflow-hidden rounded-[20px] border border-[#FFE3EC] bg-white shadow-[0_16px_38px_rgba(43,27,36,0.04)]">
                <div className="flex gap-8 overflow-x-auto border-b border-[#FFE3EC] px-5 text-sm font-semibold">
                    {tabs.map((tab) => (
                        <button
                            key={tab.label}
                            type="button"
                            onClick={() => {
                                setStatus(tab.value);
                                setQuery((prev) => ({ ...prev, page: 1, orderStatus: tab.value || undefined, refundRequired: undefined }));
                            }}
                            className={`whitespace-nowrap py-4 ${
                                !query.refundRequired && (query.orderStatus || "") === tab.value ? "border-b-2 border-[#F999B7] text-[#F999B7]" : "text-[#2B1B24]"
                            }`}>
                            {tab.label}
                        </button>
                    ))}
                    {/* Đơn đang cần hoàn tiền tay (đơn huỷ đã nhận tiền, hoặc khách chuyển thừa), mọi trạng thái. */}
                    <button
                        type="button"
                        onClick={() => {
                            setStatus("");
                            setQuery((prev) => ({ ...prev, page: 1, orderStatus: undefined, refundRequired: true }));
                        }}
                        className={`inline-flex items-center gap-1.5 whitespace-nowrap py-4 ${
                            query.refundRequired ? "border-b-2 border-amber-500 text-amber-700" : "text-amber-700"
                        }`}>
                        <AlertTriangle size={14} aria-hidden="true" /> Cần hoàn tiền
                    </button>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[1160px] table-fixed text-left text-sm">
                        <colgroup>
                            <col style={{ width: "140px" }} />
                            <col style={{ width: "180px" }} />
                            <col style={{ width: "120px" }} />
                            <col style={{ width: "180px" }} />
                            <col style={{ width: "120px" }} />
                            <col style={{ width: "180px" }} />
                            <col style={{ width: "160px" }} />
                            <col style={{ width: "80px" }} />
                        </colgroup>
                        <thead className="bg-[#FFF7FA] text-xs uppercase text-[#7A6A70]">
                            <tr>
                                <th className="px-5 py-4">Mã đơn</th>
                                <th className="px-5 py-4">Khách hàng</th>
                                <th className="px-5 py-4">SĐT</th>
                                <th className="px-5 py-4">Thanh toán</th>
                                <th className="px-5 py-4">Tổng tiền</th>
                                <th className="px-5 py-4">Trạng thái</th>
                                <th className="px-5 py-4">Ngày đặt</th>
                                <th className="px-1 py-4 text-center">Thao tác</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F5E5EC]">
                            {loading ? (
                                <tr><td colSpan={8} className="py-12 text-center text-[#7A6A70]">Đang tải đơn hàng...</td></tr>
                            ) : orders.length ? (
                                orders.map((order) => (
                                    <tr key={order._id} className="hover:bg-[#FFF9FB]">
                                        <td className="truncate px-5 py-4 font-bold text-[#FF4F8B]" title={order.orderCode || "--"}>{order.orderCode || "--"}</td>
                                        <td className="px-5 py-4"><span className="block max-w-[220px] truncate" title={order.user?.name || order.shippingAddress?.fullName || "--"}>{order.user?.name || order.shippingAddress?.fullName || "--"}</span></td>
                                        <td className="truncate px-5 py-4" title={order.shippingAddress?.phone || "--"}>{order.shippingAddress?.phone || "--"}</td>
                                        <td className="px-5 py-4">
                                            <p className="truncate font-semibold text-[#2B1B24]" title={formatPaymentMethod(order.paymentMethod)}>{formatPaymentMethod(order.paymentMethod)}</p>
                                            <p className="truncate text-xs text-[#7A6A70]">{formatPaymentStatus(order.paymentStatus, order.paymentFailureReason)}</p>
                                        </td>
                                        <td className="truncate px-5 py-4 font-bold text-[#FF4F8B]" title={money(order.totalAmount)}>{money(order.totalAmount)}</td>
                                        <td className="px-5 py-4">
                                            <OrderStatusSelect status={order.orderStatus} disabled={saving} onAction={(action) => void handleAction(order, action)} />
                                            {order.refundRequired ? (
                                                <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
                                                    <AlertTriangle size={12} aria-hidden="true" /> Cần hoàn tiền
                                                </p>
                                            ) : null}
                                        </td>
                                        <td className="truncate px-5 py-4" title={order.createdAt ? new Date(order.createdAt).toLocaleString("vi-VN") : "--"}>{order.createdAt ? new Date(order.createdAt).toLocaleString("vi-VN") : "--"}</td>
                                        <td className="px-5 py-4">
                                            <div className="flex justify-end">
                                                <Link href={`/staff/orders/${order._id}`} className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#EADDE2] text-[#2B1B24]" title="Xem chi tiết">
                                                    <Eye size={15} />
                                                </Link>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr><td colSpan={8} className="py-12 text-center text-[#7A6A70]">Chưa có đơn hàng phù hợp.</td></tr>
                            )}
                        </tbody>
                    </table>
                </div>
                <AdminPagination
                    pagination={pagination}
                    onPageChange={(page) => setQuery((prev) => ({ ...prev, page }))}
                    onLimitChange={(limit) => setQuery((prev) => ({ ...prev, page: 1, limit }))}
                />
            </section>

            <StaffOrderReasonDialog
                action={reasonTarget?.action || null}
                orderCode={reasonTarget?.order.orderCode || reasonTarget?.order._id || ""}
                submitting={saving}
                error={reasonError}
                onClose={() => setReasonTarget(null)}
                onSubmit={(reason) => void submitReason(reason)}
            />
        </div>
    );
}
