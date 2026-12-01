"use client";

import Link from "next/link";
import { Suspense } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { AlertTriangle, ClipboardCheck, Eye, HandCoins, PackageCheck, Truck, WalletCards } from "lucide-react";
import { useAdminUser } from "../../../components/admin/AdminLayout";
import AdminPagination from "../../../components/admin/AdminPagination";
import { userCan } from "../../../components/admin/adminNav";
import {
    useAdminOverview,
    usePendingConfirmationOrders,
    useRefundRequiredCount,
} from "../../../components/admin/dashboard/dashboardQueries";
import { KpiCard, KpiRow, count, money, pct } from "../../../components/admin/dashboard/dashboardUi";
import IconActionButton, { RowActions } from "../../../components/admin/ui/IconActionButton";
import ListTable, { CELL_MAIN, CELL_SUB, ListError, ROW, TD, TH, TableMessageRow } from "../../../components/admin/ui/ListTable";
import ListToolbar, { ToolbarSelect } from "../../../components/admin/ui/ListToolbar";
import ProductThumb from "../../../components/admin/ui/ProductThumb";
import StatusTabs, { type StatusTabItem } from "../../../components/admin/ui/StatusTabs";
import OrderStatusBadge from "../../../components/orders/OrderStatusBadge";
import {
    ORDER_PAYMENT_FILTERS,
    ORDER_STATUSES,
    PAYMENT_METHODS,
    STATUS_TONE_CLASS,
    adminOrdersHref,
    formatOrderStatus,
    formatPaymentMethodShort,
    formatPaymentStatus,
    getPaymentStatusTone,
    type OrderStatus,
} from "../../../components/orders/orderStatus";
import { pickAllowed, readLimit, useListParams, useSearchParamText } from "../../../hooks/useListParams";
import { getErrorMessage } from "../../../lib/errors";
import type { PaymentMethod } from "../../../services/orderService";
import { staffOrderService, type StaffOrderQuery } from "../../../services/staffOrderService";
import type { Pagination } from "../../../types/api";

const emptyPagination: Pagination = { page: 1, limit: 10, total: 0, pages: 1 };
const PAYMENT_FILTER_VALUES = ORDER_PAYMENT_FILTERS.map((filter) => filter.value);
const TABLE_ID = "admin-orders-table";
// Doanh thu dùng đúng khoảng mặc định của trang Tổng quan (7 ngày) để chung bộ nhớ đệm, không gọi API thêm lần nữa.
const REVENUE_QUERY = { preset: "7d" } as const;

const orderTime = (value?: string) => {
    if (!value) return "--";
    const date = new Date(value);
    return Number.isNaN(date.getTime())
        ? "--"
        : date.toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" });
};

export default function AdminOrdersPage() {
    // Bộ lọc nằm trên URL (`useSearchParams`) nên bọc Suspense như CN1N.
    return (
        <Suspense fallback={null}>
            <OrdersList />
        </Suspense>
    );
}

/**
 * Danh sách đơn (quyền `order.get_all`). Trạng thái đơn là hàng tab có số đếm; thanh toán (Đã / Chưa thanh toán / Cần
 * hoàn tiền), phương thức và ô tìm nằm ở thanh công cụ một hàng. Mọi bộ lọc nằm trên URL (`?status=&payment=&method=&q=`)
 * để chia sẻ link, chuông "Cần xử lý" dẫn thẳng tới đúng nhóm. Đổi trạng thái đơn làm ở trang chi tiết.
 */
function OrdersList() {
    const user = useAdminUser();
    const seesRevenue = userCan(user.permissions, "statistics.view");
    const params = useListParams();
    const [searchText, setSearchText] = useSearchParamText(params);

    const status = pickAllowed<OrderStatus>(params.get("status"), ORDER_STATUSES);
    const payment = pickAllowed(params.get("payment"), PAYMENT_FILTER_VALUES);
    const method = pickAllowed(params.get("method"), PAYMENT_METHODS);
    const keyword = params.get("q").trim();
    const limit = readLimit(params.get("limit"));

    const query: StaffOrderQuery = {
        page: params.page,
        limit,
        search: keyword || undefined,
        orderStatus: status || undefined,
        paymentMethod: (method || undefined) as PaymentMethod | undefined,
        ...(ORDER_PAYMENT_FILTERS.find((filter) => filter.value === payment)?.query ?? {}),
    };
    const list = useQuery({
        queryKey: ["admin-orders", "list", query],
        queryFn: () => staffOrderService.list(query),
        placeholderData: keepPreviousData,
    });
    // Số "Chờ xác nhận" và "Cần hoàn tiền" dùng chung bộ nhớ đệm với Tổng quan và chuông "Cần xử lý".
    const pending = usePendingConfirmationOrders(true);
    const refunds = useRefundRequiredCount(true);
    const revenue = useAdminOverview(REVENUE_QUERY, seesRevenue);

    // `stats` của API không theo bộ lọc nào (trừ ngày), nên là số đếm chung cho thẻ và tab.
    const stats = list.data?.stats;
    const orders = list.data?.items ?? [];
    const pendingConfirmation = pending.data?.pagination.total;
    const filtered = Boolean(keyword || payment || method);

    const tabs: StatusTabItem<OrderStatus | "">[] = [
        { value: "", label: "Tất cả", count: stats?.total },
        {
            value: "PENDING_PAYMENT",
            label: formatOrderStatus("PENDING_PAYMENT"),
            // `pending` của API gộp chờ thanh toán và chờ xác nhận.
            count: stats && pendingConfirmation !== undefined ? Math.max(0, stats.pending - pendingConfirmation) : undefined,
        },
        { value: "PENDING_CONFIRMATION", label: formatOrderStatus("PENDING_CONFIRMATION"), count: pendingConfirmation, attention: true },
        { value: "CONFIRMED", label: formatOrderStatus("CONFIRMED"), count: stats?.processing },
        { value: "SHIPPING", label: formatOrderStatus("SHIPPING"), count: stats?.shipping },
        { value: "DELIVERED", label: formatOrderStatus("DELIVERED"), count: stats?.completed },
        { value: "CANCELLED", label: formatOrderStatus("CANCELLED"), count: stats?.cancelled },
    ];
    // "Đã trả hàng" chỉ có ở đơn lịch sử: không có đơn nào thì bỏ tab cho gọn.
    if ((stats?.returned ?? 0) > 0 || status === "RETURNED") {
        tabs.push({ value: "RETURNED", label: formatOrderStatus("RETURNED"), count: stats?.returned });
    }

    const resetFilters = () => {
        setSearchText("");
        params.write({ q: null, payment: null, method: null });
    };

    return (
        <div className="min-w-0 space-y-5">
            {/* Tiêu đề và mô tả trang nằm ở dải đầu khung quản trị (`adminNav.ts`). */}
            <KpiRow>
                <KpiCard
                    label="Chờ xác nhận"
                    value={pendingConfirmation !== undefined ? count(pendingConfirmation) : "--"}
                    icon={ClipboardCheck}
                    tone="amber"
                    href={adminOrdersHref({ status: "PENDING_CONFIRMATION" })}
                    sub="Khách đã đặt, chờ nhân viên xác nhận"
                />
                <KpiCard
                    label="Đang giao"
                    value={stats ? count(stats.shipping) : "--"}
                    icon={Truck}
                    tone="violet"
                    href={adminOrdersHref({ status: "SHIPPING" })}
                    sub={stats ? `${count(stats.processing)} đơn đã xác nhận, chờ giao` : undefined}
                />
                <KpiCard
                    label="Cần hoàn tiền"
                    value={refunds.data !== undefined ? count(refunds.data) : "--"}
                    icon={HandCoins}
                    tone="rose"
                    href={adminOrdersHref({ payment: "refund" })}
                    sub={
                        refunds.data ? (
                            <span className="font-medium text-[#BE123C]">Đơn huỷ đã nhận tiền hoặc khách chuyển thừa</span>
                        ) : (
                            "Không có khoản nào phải hoàn"
                        )
                    }
                />
                {seesRevenue ? (
                    <KpiCard
                        label="Doanh thu 7 ngày"
                        value={revenue.data ? money(revenue.data.totalRevenue) : "--"}
                        icon={WalletCards}
                        tone="teal"
                        href={adminOrdersHref({ status: "DELIVERED" })}
                        sub={revenue.data ? `Từ ${count(revenue.data.totalOrders)} đơn trong 7 ngày` : undefined}
                    />
                ) : (
                    <KpiCard
                        label="Hoàn thành"
                        value={stats ? count(stats.completed) : "--"}
                        icon={PackageCheck}
                        tone="teal"
                        href={adminOrdersHref({ status: "DELIVERED" })}
                        sub={stats ? `${pct(stats.completed, stats.total)}% trên tổng ${count(stats.total)} đơn` : undefined}
                        progress={stats ? pct(stats.completed, stats.total) : undefined}
                    />
                )}
            </KpiRow>

            <StatusTabs
                tabs={tabs}
                value={status}
                onChange={(value) => params.write({ status: value || null })}
                label="Lọc đơn theo trạng thái"
                controls={TABLE_ID}
            />

            <ListToolbar
                search={{
                    value: searchText,
                    onChange: setSearchText,
                    placeholder: "Tìm mã đơn, tên, SĐT, mã khách…",
                    label: "Tìm đơn hàng",
                }}
                filtered={filtered}
                onReset={resetFilters}>
                <ToolbarSelect
                    aria-label="Lọc theo thanh toán"
                    value={payment}
                    onChange={(event) => params.write({ payment: event.target.value || null })}>
                    <option value="">Mọi thanh toán</option>
                    {ORDER_PAYMENT_FILTERS.map((filter) => (
                        <option key={filter.value} value={filter.value}>
                            {filter.label}
                        </option>
                    ))}
                </ToolbarSelect>
                <ToolbarSelect
                    aria-label="Lọc theo phương thức thanh toán"
                    value={method}
                    onChange={(event) => params.write({ method: event.target.value || null })}>
                    <option value="">Mọi phương thức</option>
                    {PAYMENT_METHODS.map((value) => (
                        <option key={value} value={value}>
                            {formatPaymentMethodShort(value)}
                        </option>
                    ))}
                </ToolbarSelect>
            </ListToolbar>

            {list.isError ? <ListError>{getErrorMessage(list.error, "Không tải được đơn hàng.")}</ListError> : null}

            <ListTable
                id={TABLE_ID}
                label="Danh sách đơn hàng"
                columns={["22%", "20%", "19%", "14%", "16%", 64]}
                busy={list.isFetching}
                head={
                    <tr>
                        <th className={TH}>Đơn hàng</th>
                        <th className={TH}>Khách hàng</th>
                        <th className={TH}>Thanh toán</th>
                        <th className={`${TH} text-right`}>Tổng tiền</th>
                        <th className={TH}>Trạng thái</th>
                        <th className={`${TH} text-right`}>
                            <span className="sr-only">Thao tác</span>
                        </th>
                    </tr>
                }
                footer={
                    <AdminPagination
                        pagination={list.data?.pagination ?? { ...emptyPagination, limit }}
                        onPageChange={params.setPage}
                        onLimitChange={(next) => params.write({ limit: next === 10 ? null : next })}
                    />
                }>
                {list.isPending ? (
                    <TableMessageRow colSpan={6}>Đang tải đơn hàng...</TableMessageRow>
                ) : orders.length ? (
                    orders.map((order) => {
                        const code = order.orderCode || order._id;
                        const customer = order.user?.name || order.shippingAddress?.fullName || "--";
                        const href = `/admin/orders/${encodeURIComponent(order._id)}`;
                        const paymentLabel = formatPaymentStatus(order.paymentStatus, order.paymentFailureReason);
                        const firstItem = order.items?.[0];
                        const moreItems = Math.max(0, (order.items?.length ?? 0) - 1);
                        return (
                            <tr key={order._id} className={ROW}>
                                <td className={TD}>
                                    {/* Ảnh sản phẩm đầu tiên của đơn (ảnh chụp lúc đặt) + số sản phẩm còn lại. */}
                                    <div className="flex min-w-0 items-center gap-3">
                                        <ProductThumb src={firstItem?.imageSnapshot} size={44} alt={firstItem?.productNameSnapshot} />
                                        <div className="min-w-0">
                                            <Link
                                                href={href}
                                                className="block truncate rounded font-bold text-[#B14063] outline-none hover:underline focus-visible:ring-2 focus-visible:ring-[#F06C98]"
                                                title={code}>
                                                {code}
                                            </Link>
                                            <span className={CELL_SUB}>{orderTime(order.createdAt)}</span>
                                            {moreItems > 0 ? (
                                                <span className="block text-[11px] font-semibold text-[#7A6A70]">
                                                    +{moreItems} sản phẩm
                                                </span>
                                            ) : null}
                                        </div>
                                    </div>
                                </td>
                                <td className={TD}>
                                    <span className={CELL_MAIN} title={customer}>
                                        {customer}
                                    </span>
                                    <span className={CELL_SUB}>{order.shippingAddress?.phone || "Chưa có SĐT"}</span>
                                </td>
                                <td className={TD}>
                                    <span className="block truncate text-[#2B1B24]" title={formatPaymentMethodShort(order.paymentMethod)}>
                                        {formatPaymentMethodShort(order.paymentMethod)}
                                    </span>
                                    <span className="mt-1 flex flex-wrap gap-1">
                                        <span
                                            className={`inline-flex max-w-full truncate rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                                                STATUS_TONE_CLASS[getPaymentStatusTone(order.paymentStatus)]
                                            }`}
                                            title={paymentLabel}>
                                            {paymentLabel}
                                        </span>
                                        {order.refundRequired ? (
                                            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                                                <AlertTriangle size={11} aria-hidden="true" /> Cần hoàn tiền
                                            </span>
                                        ) : null}
                                    </span>
                                </td>
                                <td className={`${TD} truncate text-right font-bold tabular-nums text-[#2B1B24]`}>
                                    {money(order.totalAmount)}
                                </td>
                                <td className={TD}>
                                    <OrderStatusBadge status={order.orderStatus} />
                                </td>
                                <td className={TD}>
                                    <RowActions>
                                        <IconActionButton label={`Xem chi tiết đơn ${code}`} icon={Eye} href={href} />
                                    </RowActions>
                                </td>
                            </tr>
                        );
                    })
                ) : (
                    <TableMessageRow colSpan={6}>
                        {filtered || status ? "Không có đơn nào khớp bộ lọc." : "Chưa có đơn hàng nào."}
                    </TableMessageRow>
                )}
            </ListTable>
        </div>
    );
}
