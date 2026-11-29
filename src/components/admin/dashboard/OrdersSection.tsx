"use client";

import Link from "next/link";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ClipboardCheck, ClipboardList, HandCoins, PackageCheck, Truck } from "lucide-react";
import { adminOrdersHref, formatPaymentStatus, getOrderStatusChartColor } from "../../orders/orderStatus";
import type { StaffOrder, StaffOrderStats } from "../../../types/staff";
import { useStaffOverview, usePendingConfirmationOrders, useRefundRequiredCount } from "./dashboardQueries";
import {
    AXIS_TICK,
    GRID_STROKE,
    KpiCard,
    KpiRow,
    KpiSkeletonRow,
    Panel,
    PanelMessage,
    PanelSkeleton,
    SectionLabel,
    TOOLTIP_STYLE,
    count,
    money,
    pct,
} from "./dashboardUi";

/**
 * Nhóm trạng thái của `GET /staff/overview` (đếm trên TOÀN BỘ đơn, không theo khoảng ngày). `pending` của API gộp chờ
 * thanh toán và chờ xác nhận nên giữ nhãn gộp; màu theo trạng thái đại diện trong `orderStatus.ts` (cùng màu badge).
 */
const STATUS_BARS: Array<{ key: keyof StaffOrderStats; label: string; status: string }> = [
    { key: "pending", label: "Chờ TT / xác nhận", status: "PENDING_CONFIRMATION" },
    { key: "processing", label: "Đang xử lý", status: "CONFIRMED" },
    { key: "shipping", label: "Đang giao", status: "SHIPPING" },
    { key: "completed", label: "Hoàn thành", status: "DELIVERED" },
    { key: "cancelled", label: "Đã hủy", status: "CANCELLED" },
    { key: "returned", label: "Đã trả hàng", status: "RETURNED" },
];

function OrderStatusBars({ stats }: { stats: StaffOrderStats }) {
    // "Đã trả hàng" chỉ có ở đơn lịch sử: bằng 0 thì bỏ cột cho gọn.
    const rows = STATUS_BARS.filter((bar) => bar.key !== "returned" || stats.returned > 0).map((bar) => ({
        label: bar.label,
        value: Number(stats[bar.key] || 0),
        color: getOrderStatusChartColor(bar.status),
    }));
    const summary = rows.map((row) => `${row.label}: ${count(row.value)}`).join(", ");

    return (
        <>
            <div className="h-64 w-full min-w-0" role="img" aria-label={`Số đơn theo trạng thái. ${summary}`}>
                <ResponsiveContainer width="100%" height="100%">
                    {/* Thanh ngang: nhãn trạng thái nằm trên trục dọc nên vẫn đọc được ở màn 360px. */}
                    <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 12, left: 0, bottom: 0 }} barCategoryGap="22%">
                        <CartesianGrid horizontal={false} stroke={GRID_STROKE} />
                        <XAxis type="number" tickLine={false} axisLine={false} tick={AXIS_TICK} allowDecimals={false} />
                        <YAxis type="category" dataKey="label" tickLine={false} axisLine={false} tick={AXIS_TICK} width={118} interval={0} />
                        <Tooltip
                            cursor={{ fill: "rgba(177,64,99,0.06)" }}
                            contentStyle={TOOLTIP_STYLE}
                            formatter={(value: number) => [count(value), "Số đơn"]}
                        />
                        <Bar dataKey="value" radius={[0, 4, 4, 0]} maxBarSize={26} isAnimationActive={false}>
                            {rows.map((row) => (
                                <Cell key={row.label} fill={row.color} />
                            ))}
                        </Bar>
                    </BarChart>
                </ResponsiveContainer>
            </div>
            {/* Bảng đọc thay cho biểu đồ (trình đọc màn hình đã có `aria-label`; mắt thường xem số chính xác ở đây). */}
            <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-xs sm:grid-cols-3">
                {rows.map((row) => (
                    <li key={row.label} className="flex items-center gap-1.5">
                        <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: row.color }} />
                        <span className="min-w-0 truncate text-[#6B5A62]">{row.label}</span>
                        <span className="ml-auto font-semibold tabular-nums text-[#2B1B24]">{count(row.value)}</span>
                    </li>
                ))}
            </ul>
        </>
    );
}

const orderTime = (value?: string) => {
    if (!value) return "";
    const date = new Date(value);
    return Number.isNaN(date.getTime())
        ? ""
        : date.toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" });
};

function PendingOrderList({ orders }: { orders: StaffOrder[] }) {
    if (!orders.length) return <PanelMessage>Không có đơn nào đang chờ xác nhận.</PanelMessage>;
    return (
        <ul className="-mx-2 divide-y divide-[#F6E8EE]">
            {orders.map((order) => {
                const code = order.orderCode || order._id;
                const customer = order.shippingAddress?.fullName || order.user?.name || order.user?.email || "Khách";
                return (
                    <li key={order._id}>
                        <Link
                            href={`/admin/orders/${encodeURIComponent(order._id)}`}
                            className="flex items-center gap-3 rounded-lg px-2 py-2.5 outline-none transition-colors hover:bg-[#FFF5F8] focus-visible:ring-2 focus-visible:ring-[#F06C98]">
                            <span className="min-w-0 flex-1">
                                <span className="block truncate text-sm font-semibold text-[#2B1B24]">
                                    {code} · <span className="font-normal">{customer}</span>
                                </span>
                                <span className="block truncate text-xs text-[#6B5A62]">
                                    {orderTime(order.createdAt)} · {formatPaymentStatus(order.paymentStatus, order.paymentFailureReason)}
                                </span>
                            </span>
                            <span className="shrink-0 text-sm font-semibold tabular-nums text-[#2B1B24]">{money(order.totalAmount)}</span>
                        </Link>
                    </li>
                );
            })}
        </ul>
    );
}

/** Nhóm "Vận hành đơn hàng" (quyền `order.get_all`): việc cần làm ngay và đơn theo trạng thái. */
export default function OrdersSection() {
    const overview = useStaffOverview(true);
    const pending = usePendingConfirmationOrders(true);
    const refunds = useRefundRequiredCount(true);
    const stats = overview.data?.orders;

    return (
        <section aria-labelledby="dash-orders" className="space-y-4">
            <SectionLabel id="dash-orders" icon={ClipboardList}>
                Vận hành đơn hàng
            </SectionLabel>

            {overview.isError ? (
                <p className="rounded-2xl border border-[#F6DCE6] bg-white p-4 text-sm text-[#BE123C]">Không tải được số liệu đơn hàng.</p>
            ) : !stats ? (
                <KpiSkeletonRow />
            ) : (
                <KpiRow>
                    <KpiCard
                        label="Chờ xác nhận"
                        value={pending.data ? count(pending.data.pagination.total) : "--"}
                        icon={ClipboardCheck}
                        tone="amber"
                        href={adminOrdersHref({ status: "PENDING_CONFIRMATION" })}
                        sub="Khách đã đặt, chờ nhân viên xác nhận"
                    />
                    <KpiCard
                        label="Đang giao"
                        value={count(stats.shipping)}
                        icon={Truck}
                        tone="sky"
                        href={adminOrdersHref({ status: "SHIPPING" })}
                        sub={`${count(stats.processing)} đơn đã xác nhận, chờ giao`}
                    />
                    <KpiCard
                        label="Cần hoàn tiền"
                        value={refunds.data !== undefined ? count(refunds.data) : "--"}
                        icon={HandCoins}
                        tone="rose"
                        href={adminOrdersHref({ payment: "refund" })}
                        sub={
                            refunds.data === undefined ? (
                                refunds.isError ? "Không tải được số đơn cần hoàn" : "Đang tải…"
                            ) : refunds.data > 0 ? (
                                <span className="font-medium text-[#BE123C]">Đã nhận tiền nhưng đơn huỷ hoặc khách chuyển thừa</span>
                            ) : (
                                "Không có khoản nào phải hoàn"
                            )
                        }
                    />
                    <KpiCard
                        label="Đã hoàn thành"
                        value={count(stats.completed)}
                        icon={PackageCheck}
                        tone="teal"
                        sub={`${pct(stats.completed, stats.total)}% trên tổng ${count(stats.total)} đơn`}
                        progress={pct(stats.completed, stats.total)}
                    />
                </KpiRow>
            )}

            <div className="grid gap-4 lg:grid-cols-[minmax(0,11fr)_minmax(0,9fr)]">
                <Panel title="Đơn hàng theo trạng thái" subtitle="Toàn bộ đơn từ trước tới nay" href="/admin/orders" linkLabel="Xem đơn hàng">
                    {overview.isError ? (
                        <PanelMessage tone="error">Không tải được số liệu đơn hàng.</PanelMessage>
                    ) : stats ? (
                        stats.total > 0 ? (
                            <OrderStatusBars stats={stats} />
                        ) : (
                            <PanelMessage>Chưa có đơn hàng nào.</PanelMessage>
                        )
                    ) : (
                        <PanelSkeleton height="h-64" />
                    )}
                </Panel>
                <Panel title="Đơn mới cần xác nhận" subtitle="5 đơn mới nhất đang chờ xác nhận" href={adminOrdersHref({ status: "PENDING_CONFIRMATION" })} linkLabel="Xử lý đơn">
                    {pending.isError ? (
                        <PanelMessage tone="error">Không tải được danh sách đơn chờ.</PanelMessage>
                    ) : pending.data ? (
                        <PendingOrderList orders={pending.data.items} />
                    ) : (
                        <PanelSkeleton height="h-64" />
                    )}
                </Panel>
            </div>
        </section>
    );
}
