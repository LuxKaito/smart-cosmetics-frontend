"use client";

import { MailCheck, Repeat, UserPlus, UsersRound } from "lucide-react";
import type { AdminOverviewQuery } from "../../../services/adminOverviewService";
import { useAdminOverview, useStaffOverview } from "./dashboardQueries";
import { KpiCard, KpiRow, KpiSkeletonRow, SectionLabel, count, pct } from "./dashboardUi";
import { overviewPeriodLabel } from "./SalesSection";

/**
 * Nhóm "Khách hàng": tổng khách và tỷ lệ đã xác thực email lấy từ `GET /staff/overview` (toàn bộ tài khoản); khách mới
 * và tỷ lệ quay lại theo khoảng thời gian thì chỉ có ở `GET /admin/overview` (quyền `statistics.view`), cùng khoá cache
 * với nhóm Doanh thu. Nguồn user-access không trả lời thì hiện "--", không hiện số 0 giả.
 */
export default function CustomersSection({
    showAccounts,
    showPeriod,
    query,
}: {
    /** Có quyền xem khách (`customer.get_all`) và gọi được `/staff/overview` (`order.get_all`). */
    showAccounts: boolean;
    /** Có quyền `statistics.view`. */
    showPeriod: boolean;
    query: AdminOverviewQuery;
}) {
    const staff = useStaffOverview(showAccounts);
    const admin = useAdminOverview(query, showPeriod);
    const period = overviewPeriodLabel(query);

    const accounts = staff.data?.customers;
    const accountsUnavailable = (staff.data?.unavailable ?? []).includes("user-access");
    const periodStats = admin.data?.customerStats;
    const periodUnavailable = (admin.data?.unavailable ?? []).includes("user-access");

    const waiting = (showAccounts && !staff.data && !staff.isError) || (showPeriod && !admin.data && !admin.isError);
    const cards = (showAccounts ? 2 : 0) + (showPeriod ? 2 : 0);
    // Cả hai nguồn đều lỗi: không có gì để vẽ, bỏ cả nhóm (khối Đơn hàng / Doanh thu đã báo lỗi tải).
    if ((!showAccounts || staff.isError) && (!showPeriod || admin.isError)) return null;

    return (
        <section aria-labelledby="dash-customers" className="space-y-4">
            <SectionLabel id="dash-customers" icon={UsersRound}>
                Khách hàng
            </SectionLabel>
            {waiting ? (
                <KpiSkeletonRow cards={cards} />
            ) : (
                <KpiRow>
                    {showAccounts && accounts ? (
                        <>
                            <KpiCard
                                label="Tổng khách hàng"
                                value={accountsUnavailable ? "--" : count(accounts.total)}
                                icon={UsersRound}
                                tone="pink"
                                href="/admin/customers"
                                sub={
                                    accountsUnavailable
                                        ? "Tạm thời không lấy được dữ liệu"
                                        : `${count(accounts.active)} đang hoạt động · ${count(accounts.blocked)} bị khoá`
                                }
                            />
                            <KpiCard
                                label="Đã xác thực email"
                                value={accountsUnavailable ? "--" : count(accounts.verified)}
                                icon={MailCheck}
                                tone="teal"
                                sub={
                                    accountsUnavailable
                                        ? "Tạm thời không lấy được dữ liệu"
                                        : `${pct(accounts.verified, accounts.total)}% khách · ${count(accounts.unverified)} chưa xác thực`
                                }
                                progress={accountsUnavailable ? undefined : pct(accounts.verified, accounts.total)}
                            />
                        </>
                    ) : null}
                    {showPeriod && periodStats ? (
                        <>
                            <KpiCard
                                label="Khách mới"
                                value={periodUnavailable ? "--" : count(periodStats.newCustomers)}
                                icon={UserPlus}
                                tone="sky"
                                sub={periodUnavailable ? "Tạm thời không lấy được dữ liệu" : `Đăng ký ${period}`}
                            />
                            <KpiCard
                                label="Tỷ lệ khách quay lại"
                                value={`${Number(periodStats.returningRate || 0).toLocaleString("vi-VN")}%`}
                                icon={Repeat}
                                tone="violet"
                                sub={`${count(periodStats.returningCustomers)} khách mua lại, ${period}`}
                                progress={Math.round(Number(periodStats.returningRate || 0))}
                            />
                        </>
                    ) : null}
                </KpiRow>
            )}
        </section>
    );
}
