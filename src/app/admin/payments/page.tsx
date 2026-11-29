"use client";

import { Suspense, useState } from "react";
import { keepPreviousData, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import AdminPagination from "../../../components/admin/AdminPagination";
import ReconcileTransferList from "../../../components/admin/payments/ReconcileTransferList";
import ResolveTransferDialog from "../../../components/admin/payments/ResolveTransferDialog";
import { DEFAULT_RECONCILE_FILTER, RECONCILE_TABS } from "../../../components/admin/payments/reconcile";
import { ListError } from "../../../components/admin/ui/ListTable";
import StatusTabs from "../../../components/admin/ui/StatusTabs";
import { readLimit, useListParams } from "../../../hooks/useListParams";
import { getErrorMessage } from "../../../lib/errors";
import { adminPaymentService } from "../../../services/adminPaymentService";
import type { Pagination } from "../../../types/api";
import type { UnmatchedTransfer, UnmatchedTransferFilter } from "../../../types/content";

const emptyPagination: Pagination = { page: 1, limit: 10, total: 0, pages: 1 };
const QUERY_KEY = ["admin-payments"] as const;
const TABLE_ID = "admin-payments-table";
const TAB_VALUES = RECONCILE_TABS.map((tab) => tab.value);
// Tab cần người xử lý: số > 0 thì huy hiệu tô hổ phách.
const ATTENTION_TABS: UnmatchedTransferFilter[] = ["NEEDS_REVIEW"];

const EMPTY_TEXT: Record<UnmatchedTransferFilter, string> = {
    NEEDS_REVIEW: "Không có khoản tiền nào cần xử lý.",
    AWAITING_BALANCE: "Không có đơn nào đang chờ khách chuyển nốt.",
    MATCHED: "Chưa có khoản tiền nào khớp đơn.",
    IGNORED: "Chưa bỏ qua khoản tiền nào.",
    RESOLVED: "Chưa có khoản tiền nào được xử lý tay.",
    UNMATCHED: "Không có khoản tiền chưa khớp.",
    ALL: "Chưa có khoản tiền nào.",
};

export default function AdminReconcilePaymentsPage() {
    return (
        <Suspense fallback={null}>
            <ReconcileList />
        </Suspense>
    );
}

/**
 * Đối soát chuyển khoản SePay (quyền `payment.reconcile`): hàng tab có số đếm (tổng của từng bộ lọc, lấy bằng
 * `limit=1`), tab và trang nằm trên URL (`?tab=&page=`). API không có tìm kiếm hay bộ lọc phụ nên không có thanh công cụ.
 */
function ReconcileList() {
    const queryClient = useQueryClient();
    const params = useListParams();
    const tab = (TAB_VALUES as string[]).includes(params.get("tab"))
        ? (params.get("tab") as UnmatchedTransferFilter)
        : DEFAULT_RECONCILE_FILTER;
    const limit = readLimit(params.get("limit"));
    const [notice, setNotice] = useState("");
    const [target, setTarget] = useState<UnmatchedTransfer | null>(null);

    const query = { page: params.page, limit, status: tab };
    const list = useQuery({
        queryKey: [...QUERY_KEY, "list", query],
        queryFn: () => adminPaymentService.listUnmatched(query),
        placeholderData: keepPreviousData,
    });
    const counts = useQueries({
        queries: TAB_VALUES.map((value) => ({
            queryKey: [...QUERY_KEY, "count", value],
            queryFn: async () => (await adminPaymentService.listUnmatched({ status: value, limit: 1 })).pagination.total,
            staleTime: 30_000,
        })),
    });

    const activeTab = RECONCILE_TABS.find((item) => item.value === tab) || RECONCILE_TABS[0];
    const refresh = () => queryClient.invalidateQueries({ queryKey: QUERY_KEY });

    return (
        <div className="min-w-0 space-y-5">
            {/* Tiêu đề và mô tả trang nằm ở dải đầu khung quản trị (`adminNav.ts`). */}
            {notice ? (
                <p role="status" className="rounded-2xl border border-[#BBF7D0] bg-white p-4 text-sm text-[#15803D]">
                    {notice}
                </p>
            ) : null}

            <div>
                <StatusTabs
                    tabs={RECONCILE_TABS.map((item, index) => ({
                        value: item.value,
                        label: item.label,
                        count: counts[index]?.data,
                        attention: ATTENTION_TABS.includes(item.value),
                    }))}
                    value={tab}
                    onChange={(value) => {
                        setNotice("");
                        params.write({ tab: value === DEFAULT_RECONCILE_FILTER ? null : value });
                    }}
                    label="Lọc khoản tiền"
                    controls={TABLE_ID}
                />
                <p className="px-1 pt-2.5 text-xs text-[#6B5A62]">{activeTab.hint}</p>
            </div>

            {list.isError ? <ListError>{getErrorMessage(list.error, "Không tải được danh sách tiền về.")}</ListError> : null}

            <ReconcileTransferList
                id={TABLE_ID}
                transfers={list.data?.items ?? []}
                loading={list.isPending}
                busy={list.isFetching}
                emptyText={EMPTY_TEXT[tab]}
                onResolve={(transfer) => {
                    setNotice("");
                    setTarget(transfer);
                }}
                footer={
                    <AdminPagination
                        pagination={list.data?.pagination ?? { ...emptyPagination, limit }}
                        onPageChange={params.setPage}
                        onLimitChange={(next) => params.write({ limit: next === 10 ? null : next })}
                    />
                }
            />

            <ResolveTransferDialog
                transfer={target}
                onClose={() => setTarget(null)}
                onStale={() => void refresh()}
                onResolved={async () => {
                    setTarget(null);
                    setNotice("Đã ghi nhận cách xử lý khoản tiền.");
                    await refresh();
                }}
            />
        </div>
    );
}
