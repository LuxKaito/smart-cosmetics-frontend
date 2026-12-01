"use client";

import Link from "next/link";
import { Suspense } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Eye, MailCheck, MailWarning, Repeat, UsersRound } from "lucide-react";
import { useAdminUser } from "../../../components/admin/AdminLayout";
import { userCan } from "../../../components/admin/adminNav";
import AdminPagination from "../../../components/admin/AdminPagination";
import StatusBadge from "../../../components/admin/StatusBadge";
import { useAdminOverview } from "../../../components/admin/dashboard/dashboardQueries";
import { KpiCard, KpiRow, count, pct } from "../../../components/admin/dashboard/dashboardUi";
import IconActionButton, { RowActions } from "../../../components/admin/ui/IconActionButton";
import ListTable, { CELL_MAIN, CELL_SUB, ListError, ROW, TD, TH, TableMessageRow } from "../../../components/admin/ui/ListTable";
import ListToolbar, { ToolbarSelect } from "../../../components/admin/ui/ListToolbar";
import StatusTabs from "../../../components/admin/ui/StatusTabs";
import { pickAllowed, readLimit, useListParams, useSearchParamText } from "../../../hooks/useListParams";
import { getErrorMessage } from "../../../lib/errors";
import { staffCustomerService, type StaffCustomerQuery } from "../../../services/staffCustomerService";
import type { Pagination } from "../../../types/api";

const emptyPagination: Pagination = { page: 1, limit: 10, total: 0, pages: 1 };
const STATUS_VALUES = ["active", "blocked"] as const;
const VERIFIED_VALUES = ["yes", "no"] as const;
const TABLE_ID = "admin-customers-table";

const formatDate = (value?: string) => {
    if (!value) return "--";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "--" : date.toLocaleDateString("vi-VN");
};

export default function AdminCustomersPage() {
    return (
        <Suspense fallback={null}>
            <CustomersList />
        </Suspense>
    );
}

/**
 * Danh sách khách (quyền `customer.get_all`): tab Tất cả / Đang hoạt động / Đã khoá có số đếm, thanh công cụ gồm ô tìm
 * và lọc xác thực email; bộ lọc trên URL (`?status=&verified=&q=`). Số liệu `stats` của API không theo bộ lọc.
 * Có quyền `statistics.view` thì thêm thẻ "Tỷ lệ khách quay lại" 30 ngày qua (`GET /admin/overview`, chung cache với
 * trang Tổng quan khi chọn 30 ngày).
 */
/** Khoảng tính tỷ lệ khách quay lại ở trang này. */
const RETURNING_PERIOD = { preset: "30d" } as const;

function CustomersList() {
    const params = useListParams();
    const [searchText, setSearchText] = useSearchParamText(params);
    const status = pickAllowed(params.get("status"), STATUS_VALUES);
    const verified = pickAllowed(params.get("verified"), VERIFIED_VALUES);
    const keyword = params.get("q").trim();
    const limit = readLimit(params.get("limit"));

    const query: StaffCustomerQuery = {
        page: params.page,
        limit,
        search: keyword || undefined,
        isBlocked: status ? status === "blocked" : undefined,
        emailVerified: verified ? verified === "yes" : undefined,
    };
    const list = useQuery({
        queryKey: ["admin-customers", "list", query],
        queryFn: () => staffCustomerService.list(query),
        placeholderData: keepPreviousData,
    });
    const stats = list.data?.stats;
    const customers = list.data?.items ?? [];
    const filtered = Boolean(keyword || verified);
    const verifiedPercent = stats ? pct(stats.verified, stats.total) : undefined;
    const seesStatistics = userCan(useAdminUser().permissions ?? [], "statistics.view");
    const overview = useAdminOverview(RETURNING_PERIOD, seesStatistics);
    const periodStats = overview.data?.customerStats;
    const returningRate = periodStats ? Math.round(Number(periodStats.returningRate || 0)) : undefined;

    return (
        <div className="min-w-0 space-y-5">
            {/* Tiêu đề và mô tả trang nằm ở dải đầu khung quản trị (`adminNav.ts`). */}
            <KpiRow columns={seesStatistics ? 4 : 3}>
                <KpiCard
                    label="Tổng khách hàng"
                    value={stats ? count(stats.total) : "--"}
                    icon={UsersRound}
                    tone="pink"
                    sub={stats ? `${count(stats.active)} tài khoản đang hoạt động` : undefined}
                />
                <KpiCard
                    label="Đã xác thực email"
                    value={stats ? count(stats.verified) : "--"}
                    icon={MailCheck}
                    tone="teal"
                    sub={verifiedPercent !== undefined ? `${verifiedPercent}% số khách` : undefined}
                    progress={verifiedPercent}
                />
                <KpiCard
                    label="Chưa xác thực email"
                    value={stats ? count(stats.unverified) : "--"}
                    icon={MailWarning}
                    tone="amber"
                    href="/admin/customers?verified=no"
                    sub="Chưa bấm link xác thực trong email"
                />
                {seesStatistics ? (
                    <KpiCard
                        label="Tỷ lệ khách quay lại"
                        value={periodStats ? `${Number(periodStats.returningRate || 0).toLocaleString("vi-VN")}%` : "--"}
                        icon={Repeat}
                        tone="violet"
                        sub={
                            periodStats
                                ? `${count(periodStats.returningCustomers)} khách mua lại, 30 ngày qua`
                                : overview.isError
                                  ? "Tạm thời không lấy được dữ liệu"
                                  : undefined
                        }
                        progress={returningRate}
                    />
                ) : null}
            </KpiRow>

            <StatusTabs
                tabs={[
                    { value: "", label: "Tất cả", count: stats?.total },
                    { value: "active", label: "Đang hoạt động", count: stats?.active },
                    { value: "blocked", label: "Đã khoá", count: stats?.blocked },
                ]}
                value={status}
                onChange={(value) => params.write({ status: value || null })}
                label="Lọc khách theo trạng thái tài khoản"
                controls={TABLE_ID}
            />

            <ListToolbar
                search={{
                    value: searchText,
                    onChange: setSearchText,
                    placeholder: "Tìm tên, email, SĐT, mã khách…",
                    label: "Tìm khách hàng",
                }}
                filtered={filtered}
                onReset={() => {
                    setSearchText("");
                    params.write({ q: null, verified: null });
                }}>
                <ToolbarSelect
                    aria-label="Lọc theo xác thực email"
                    value={verified}
                    onChange={(event) => params.write({ verified: event.target.value || null })}>
                    <option value="">Mọi xác thực email</option>
                    <option value="yes">Đã xác thực email</option>
                    <option value="no">Chưa xác thực email</option>
                </ToolbarSelect>
            </ListToolbar>

            {list.isError ? <ListError>{getErrorMessage(list.error, "Không tải được khách hàng.")}</ListError> : null}

            <ListTable
                id={TABLE_ID}
                label="Danh sách khách hàng"
                columns={["23%", "29%", "14%", "12%", "13%", 64]}
                busy={list.isFetching}
                head={
                    <tr>
                        <th className={TH}>Khách hàng</th>
                        <th className={TH}>Liên hệ</th>
                        <th className={TH}>Email</th>
                        <th className={TH}>Tài khoản</th>
                        <th className={TH}>Ngày tạo</th>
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
                    <TableMessageRow colSpan={6}>Đang tải khách hàng...</TableMessageRow>
                ) : customers.length ? (
                    customers.map((customer) => {
                        const href = `/admin/customers/${encodeURIComponent(String(customer._id))}`;
                        const name = customer.name || "--";
                        return (
                            <tr key={String(customer._id || customer.email)} className={ROW}>
                                <td className={TD}>
                                    <Link
                                        href={href}
                                        title={name}
                                        className="block truncate rounded font-semibold text-[#2B1B24] outline-none hover:text-[#B14063] hover:underline focus-visible:ring-2 focus-visible:ring-[#F06C98]">
                                        {name}
                                    </Link>
                                    <span className={CELL_SUB}>{customer.customerCode || "Chưa có mã khách"}</span>
                                </td>
                                <td className={TD}>
                                    <span className={`${CELL_MAIN} font-normal`} title={customer.email}>
                                        {customer.email}
                                    </span>
                                    <span className={CELL_SUB}>{customer.phone || "Chưa có SĐT"}</span>
                                </td>
                                <td className={TD}>
                                    {customer.emailVerified ? (
                                        <StatusBadge tone="green">Đã xác thực</StatusBadge>
                                    ) : (
                                        <StatusBadge tone="orange">Chưa xác thực</StatusBadge>
                                    )}
                                </td>
                                <td className={TD}>
                                    {customer.isBlocked ? (
                                        <StatusBadge tone="red">Đã khoá</StatusBadge>
                                    ) : (
                                        <StatusBadge tone="green">Hoạt động</StatusBadge>
                                    )}
                                </td>
                                <td className={`${TD} whitespace-nowrap text-[#6B5A62]`}>{formatDate(customer.createdAt)}</td>
                                <td className={TD}>
                                    <RowActions>
                                        <IconActionButton label={`Xem chi tiết khách ${name}`} icon={Eye} href={href} />
                                    </RowActions>
                                </td>
                            </tr>
                        );
                    })
                ) : (
                    <TableMessageRow colSpan={6}>
                        {filtered || status ? "Không có khách nào khớp bộ lọc." : "Chưa có khách hàng nào."}
                    </TableMessageRow>
                )}
            </ListTable>
        </div>
    );
}
