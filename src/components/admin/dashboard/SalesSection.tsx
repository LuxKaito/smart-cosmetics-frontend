"use client";

import {
    Area,
    AreaChart,
    Bar,
    BarChart,
    CartesianGrid,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";
import { ClipboardList, Package, ShoppingBag, TrendingUp, WalletCards } from "lucide-react";
import type { AdminOverviewQuery } from "../../../services/adminOverviewService";
import { formatUnavailableSources } from "../../../services/adminShared";
import type { AdminOverview } from "../../../types/admin";
import { nameWithVariant } from "../../../lib/variantSelection";
import { PAYMENT_METHOD_LABELS } from "../../orders/orderStatus";
import ProductThumb from "../ui/ProductThumb";
import DonutChart, { type DonutRow } from "./DonutChart";
import { useAdminOverview } from "./dashboardQueries";
import {
    AXIS_TICK,
    BRAND_SERIES,
    GRID_STROKE,
    KpiCard,
    KpiRow,
    KpiSkeletonRow,
    OTHER_COLOR,
    Panel,
    PanelMessage,
    PanelSkeleton,
    SERIES_COLORS,
    SectionLabel,
    TOOLTIP_STYLE,
    compactMoney,
    count,
    money,
} from "./dashboardUi";

export type OverviewPreset = NonNullable<AdminOverviewQuery["preset"]>;

const PRESETS: Array<{ value: OverviewPreset; label: string }> = [
    { value: "7d", label: "7 ngày" },
    { value: "30d", label: "30 ngày" },
    { value: "month", label: "Tháng này" },
    { value: "custom", label: "Tuỳ chọn" },
];

export function overviewPeriodLabel(query: AdminOverviewQuery) {
    if (query.preset === "30d") return "30 ngày qua";
    if (query.preset === "month") return "tháng này";
    if (query.preset === "custom" && query.dateFrom && query.dateTo) {
        const show = (value: string) => value.split("-").reverse().join("/");
        return `${show(query.dateFrom)} – ${show(query.dateTo)}`;
    }
    return "7 ngày qua";
}

/**
 * Chọn khoảng thời gian cho số liệu doanh thu. "Tuỳ chọn" chỉ áp dụng khi đã chọn đủ hai ngày hợp lệ (nơi gọi giữ
 * khoảng cũ trong lúc đang chọn), nên biểu đồ không nháy trống.
 */
export function PeriodPicker({
    draft,
    onChange,
}: {
    draft: AdminOverviewQuery;
    onChange: (next: AdminOverviewQuery) => void;
}) {
    const preset = draft.preset || "7d";
    return (
        <div className="flex flex-wrap items-center gap-2">
            <div role="group" aria-label="Khoảng thời gian" className="inline-flex rounded-xl border border-[#F3E3EA] bg-white p-1">
                {PRESETS.map((item) => (
                    <button
                        key={item.value}
                        type="button"
                        aria-pressed={preset === item.value}
                        onClick={() =>
                            onChange(item.value === "custom" ? { ...draft, preset: "custom" } : { preset: item.value })
                        }
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#F06C98] ${
                            preset === item.value ? "bg-[#FFE4EE] text-[#2B1B24]" : "text-[#6B5A62] hover:text-[#2B1B24]"
                        }`}>
                        {item.label}
                    </button>
                ))}
            </div>
            {preset === "custom" ? (
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B5A62]">
                    <label className="flex items-center gap-1.5">
                        Từ
                        <input
                            type="date"
                            value={draft.dateFrom || ""}
                            max={draft.dateTo || undefined}
                            onChange={(event) => onChange({ ...draft, preset: "custom", dateFrom: event.target.value })}
                            className="h-9 rounded-lg border border-[#EADDE2] bg-white px-2 text-sm text-[#2B1B24] outline-none focus-visible:ring-2 focus-visible:ring-[#F06C98]"
                        />
                    </label>
                    <label className="flex items-center gap-1.5">
                        Đến
                        <input
                            type="date"
                            value={draft.dateTo || ""}
                            min={draft.dateFrom || undefined}
                            onChange={(event) => onChange({ ...draft, preset: "custom", dateTo: event.target.value })}
                            className="h-9 rounded-lg border border-[#EADDE2] bg-white px-2 text-sm text-[#2B1B24] outline-none focus-visible:ring-2 focus-visible:ring-[#F06C98]"
                        />
                    </label>
                </div>
            ) : null}
        </div>
    );
}

function RevenueArea({ data }: { data: AdminOverview["revenueChart"] }) {
    const total = data.reduce((sum, point) => sum + Number(point.revenue || 0), 0);
    return (
        <div className="h-64 w-full min-w-0" role="img" aria-label={`Doanh thu theo ngày, tổng ${money(total)} trong ${data.length} ngày`}>
            <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <defs>
                        <linearGradient id="dashRevenueFill" x1="0" x2="0" y1="0" y2="1">
                            <stop offset="5%" stopColor={BRAND_SERIES} stopOpacity={0.22} />
                            <stop offset="95%" stopColor={BRAND_SERIES} stopOpacity={0.02} />
                        </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} stroke={GRID_STROKE} />
                    <XAxis dataKey="date" tickLine={false} axisLine={false} tick={AXIS_TICK} minTickGap={16} />
                    <YAxis tickLine={false} axisLine={false} tick={AXIS_TICK} tickFormatter={compactMoney} width={56} />
                    <Tooltip
                        cursor={{ stroke: BRAND_SERIES, strokeDasharray: "4 4" }}
                        contentStyle={TOOLTIP_STYLE}
                        formatter={(value: number) => [money(value), "Doanh thu"]}
                    />
                    <Area
                        type="monotone"
                        dataKey="revenue"
                        stroke={BRAND_SERIES}
                        strokeWidth={2}
                        fill="url(#dashRevenueFill)"
                        dot={false}
                        activeDot={{ r: 5, stroke: "#fff", strokeWidth: 2 }}
                        isAnimationActive={false}
                    />
                </AreaChart>
            </ResponsiveContainer>
        </div>
    );
}

function OrdersPerDay({ data }: { data: AdminOverview["revenueChart"] }) {
    const total = data.reduce((sum, point) => sum + Number(point.orders || 0), 0);
    return (
        <div className="h-56 w-full min-w-0" role="img" aria-label={`Số đơn theo ngày, tổng ${count(total)} đơn`}>
            <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }} barCategoryGap="20%">
                    <CartesianGrid vertical={false} stroke={GRID_STROKE} />
                    <XAxis dataKey="date" tickLine={false} axisLine={false} tick={AXIS_TICK} minTickGap={16} />
                    <YAxis tickLine={false} axisLine={false} tick={AXIS_TICK} allowDecimals={false} width={40} />
                    <Tooltip
                        cursor={{ fill: "rgba(2,132,199,0.07)" }}
                        contentStyle={TOOLTIP_STYLE}
                        formatter={(value: number) => [count(value), "Số đơn"]}
                    />
                    <Bar dataKey="orders" fill={SERIES_COLORS[1]} radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
                </BarChart>
            </ResponsiveContainer>
        </div>
    );
}

function shortName(name: string, max = 26) {
    return name.length > max ? `${name.slice(0, max - 1)}…` : name;
}

function TopProducts({ products }: { products: AdminOverview["topSellingProducts"] }) {
    // Bán chạy theo phân loại: "Tên · 50ml".
    const rows = products.map((product) => ({
        name: nameWithVariant(product.name, product.variantTitle),
        short: shortName(nameWithVariant(product.name, product.variantTitle)),
        unitsSold: Number(product.unitsSold || 0),
        revenue: Number(product.revenue || 0),
    }));
    return (
        <>
            <div
                className="w-full min-w-0"
                style={{ height: Math.max(160, rows.length * 44) }}
                role="img"
                aria-label={`Top sản phẩm bán chạy: ${rows.map((row) => `${row.name} ${count(row.unitsSold)}`).join(", ")}`}>
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }} barCategoryGap="24%">
                        <CartesianGrid horizontal={false} stroke={GRID_STROKE} />
                        <XAxis type="number" tickLine={false} axisLine={false} tick={AXIS_TICK} allowDecimals={false} />
                        <YAxis type="category" dataKey="short" tickLine={false} axisLine={false} tick={{ ...AXIS_TICK, fontSize: 11 }} width={150} />
                        <Tooltip
                            cursor={{ fill: "rgba(177,64,99,0.06)" }}
                            contentStyle={TOOLTIP_STYLE}
                            labelFormatter={(_, payload) => String(payload?.[0]?.payload?.name ?? "")}
                            formatter={(value, _name, item) => [
                                `${count(Number(value))} sản phẩm · ${money(Number(item?.payload?.revenue || 0))}`,
                                "Đã bán",
                            ]}
                        />
                        <Bar dataKey="unitsSold" fill={BRAND_SERIES} radius={[0, 4, 4, 0]} maxBarSize={22} isAnimationActive={false} />
                    </BarChart>
                </ResponsiveContainer>
            </div>
        </>
    );
}

function LowStock({ products }: { products: AdminOverview["lowStockProducts"] }) {
    return (
        <ul className="-mx-2 divide-y divide-[#F6E8EE]">
            {products.map((product) => (
                <li
                    key={`${product.productId || product.name}:${product.variantId ?? ""}`}
                    className="flex items-center gap-3 px-2 py-2.5">
                    {/* Thiếu ảnh hoặc ảnh tải lỗi thì hiện biểu tượng hộp, không để một ô trống. */}
                    <ProductThumb src={product.image} size={36} />
                    <span className="min-w-0 flex-1">
                        <span
                            className="block truncate text-sm font-medium text-[#2B1B24]"
                            title={nameWithVariant(product.name, product.variantTitle)}>
                            {nameWithVariant(product.name, product.variantTitle)}
                        </span>
                        <span className="block text-xs text-[#6B5A62]">Đã bán {count(product.soldCount)}</span>
                    </span>
                    <span
                        className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums ${
                            product.stock <= 0 ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-800"
                        }`}>
                        {product.stock <= 0 ? "Hết hàng" : `Còn ${count(product.stock)}`}
                    </span>
                </li>
            ))}
        </ul>
    );
}

/**
 * Màu theo PHƯƠNG THỨC, không theo hạng: đổi khoảng thời gian thì mỗi phương thức vẫn giữ màu và chỗ của nó. Thứ tự
 * lát cố định đúng thứ tự `SERIES_COLORS` đã kiểm tra; phương thức ít dùng (ví, thẻ, mã lạ) gộp vào "Khác".
 */
const PAYMENT_SLOTS = ["COD", "SEPAY", "BANK_TRANSFER", "CASH", "MOMO"] as const;

function paymentRows(stats: AdminOverview["paymentMethodStats"]): DonutRow[] {
    const valueOf = (method: string) =>
        stats.filter((item) => item.method === method).reduce((sum, item) => sum + Number(item.count || 0), 0);
    const rows: DonutRow[] = PAYMENT_SLOTS.map((method, index) => ({
        key: method,
        label: PAYMENT_METHOD_LABELS[method] || method,
        value: valueOf(method),
        color: SERIES_COLORS[index],
    }));
    const other = stats
        .filter((item) => !(PAYMENT_SLOTS as readonly string[]).includes(item.method || ""))
        .reduce((sum, item) => sum + Number(item.count || 0), 0);
    rows.push({ key: "other", label: "Khác", value: other, color: OTHER_COLOR });
    // Bỏ phương thức không có đơn nào trong khoảng (chú giải gọn); màu của phần còn lại không đổi.
    return rows.filter((row) => row.value > 0);
}

/** Nhóm "Doanh thu & bán hàng" (quyền `statistics.view`): mọi số theo khoảng thời gian đang chọn. */
export default function SalesSection({
    query,
    draft,
    onDraftChange,
}: {
    query: AdminOverviewQuery;
    draft: AdminOverviewQuery;
    onDraftChange: (next: AdminOverviewQuery) => void;
}) {
    const overview = useAdminOverview(query, true);
    const data = overview.data;
    const period = overviewPeriodLabel(query);
    const unavailable = data?.unavailable ?? [];
    const unavailableText = formatUnavailableSources(unavailable);
    const catalogUnavailable = unavailable.includes("catalog");
    const payments = data ? paymentRows(data.paymentMethodStats || []) : [];
    const hasDailyData = Boolean(data?.revenueChart?.length);
    // Đổi khoảng: số cũ còn hiện tới khi có số mới, nên làm mờ để nhãn khoảng mới không đi kèm số của khoảng cũ.
    const stale = overview.isPlaceholderData;

    return (
        <section aria-labelledby="dash-sales" className="space-y-4">
            <SectionLabel id="dash-sales" icon={TrendingUp} aside={<PeriodPicker draft={draft} onChange={onDraftChange} />}>
                Doanh thu & bán hàng
            </SectionLabel>

            {overview.isError && !data ? (
                <p className="rounded-2xl border border-[#F6DCE6] bg-white p-4 text-sm text-[#BE123C]">Không tải được số liệu doanh thu.</p>
            ) : null}
            {unavailableText ? (
                <p role="status" className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                    Không lấy được {unavailableText}; các ô tương ứng tạm để trống, vui lòng tải lại sau.
                </p>
            ) : null}

            <div aria-busy={stale} className={stale ? "space-y-4 opacity-60 motion-safe:transition-opacity" : "space-y-4"}>
            {!data ? (
                overview.isError ? null : <KpiSkeletonRow />
            ) : (
                <KpiRow>
                    <KpiCard label="Doanh thu" value={money(data.totalRevenue)} icon={WalletCards} tone="pink" sub={period} />
                    <KpiCard label="Đơn hàng" value={count(data.totalOrders)} icon={ClipboardList} tone="sky" sub={period} />
                    <KpiCard
                        label="Giá trị đơn trung bình"
                        value={money(data.averageOrderValue)}
                        icon={ShoppingBag}
                        tone="violet"
                        sub={period}
                    />
                    <KpiCard label="Sản phẩm đã bán" value={count(data.soldProducts)} icon={Package} tone="amber" sub={period} />
                </KpiRow>
            )}

            {data ? (
                <>
                    <div className="grid gap-4 xl:grid-cols-[minmax(0,13fr)_minmax(0,7fr)]">
                        <Panel title="Doanh thu theo ngày" subtitle={period}>
                            {hasDailyData ? <RevenueArea data={data.revenueChart} /> : <PanelMessage>Chưa có doanh thu trong khoảng này.</PanelMessage>}
                        </Panel>
                        <Panel title="Phương thức thanh toán" subtitle={`Số đơn, ${period}`}>
                            {payments.length ? (
                                <DonutChart
                                    rows={payments}
                                    centerValue={count(payments.reduce((sum, row) => sum + row.value, 0))}
                                    centerLabel="đơn"
                                    formatValue={count}
                                    ariaLabel={`Đơn theo phương thức thanh toán: ${payments.map((row) => `${row.label} ${row.value}`).join(", ")}`}
                                />
                            ) : (
                                <PanelMessage>Chưa có đơn trong khoảng này.</PanelMessage>
                            )}
                        </Panel>
                    </div>

                    <div className="grid gap-4 xl:grid-cols-2">
                        <Panel title="Số đơn theo ngày" subtitle={period}>
                            {hasDailyData ? <OrdersPerDay data={data.revenueChart} /> : <PanelMessage>Chưa có đơn trong khoảng này.</PanelMessage>}
                        </Panel>
                        <Panel title="Top sản phẩm bán chạy" subtitle={`Số lượng đã bán, ${period}`} href="/admin/products" linkLabel="Sản phẩm">
                            {data.topSellingProducts?.length ? (
                                <TopProducts products={data.topSellingProducts} />
                            ) : (
                                <PanelMessage>Chưa có sản phẩm bán ra trong khoảng này.</PanelMessage>
                            )}
                        </Panel>
                    </div>

                    <Panel
                        title="Phân loại sắp hết hàng"
                        subtitle="Tồn kho hiện tại của từng phân loại đang bán"
                        href="/admin/products?status=active&stock=low"
                        linkLabel="Quản lý tồn kho">
                        {catalogUnavailable ? (
                            <PanelMessage tone="warning">Tạm thời không lấy được dữ liệu tồn kho.</PanelMessage>
                        ) : data.lowStockProducts?.length ? (
                            <LowStock products={data.lowStockProducts} />
                        ) : (
                            <PanelMessage>Không có phân loại nào sắp hết hàng.</PanelMessage>
                        )}
                    </Panel>
                </>
            ) : overview.isError ? null : (
                <div className="grid gap-4 xl:grid-cols-[minmax(0,13fr)_minmax(0,7fr)]">
                    <PanelSkeleton height="h-80" />
                    <PanelSkeleton height="h-80" />
                </div>
            )}
            </div>
        </section>
    );
}
