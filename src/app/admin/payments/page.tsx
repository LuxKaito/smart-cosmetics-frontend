"use client";

import { useCallback, useEffect, useState } from "react";
import AdminPagination from "../../../components/admin/AdminPagination";
import ReconcileTransferList from "../../../components/admin/payments/ReconcileTransferList";
import ResolveTransferDialog from "../../../components/admin/payments/ResolveTransferDialog";
import { DEFAULT_RECONCILE_FILTER, RECONCILE_TABS } from "../../../components/admin/payments/reconcile";
import { getErrorMessage } from "../../../lib/errors";
import {
    adminPaymentService,
    type UnmatchedTransferQuery,
} from "../../../services/adminPaymentService";
import type { Pagination } from "../../../types/api";
import type { UnmatchedTransfer, UnmatchedTransferFilter } from "../../../types/content";

const emptyPagination: Pagination = { page: 1, limit: 10, total: 0, pages: 1 };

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
    const [transfers, setTransfers] = useState<UnmatchedTransfer[]>([]);
    const [pagination, setPagination] = useState<Pagination>(emptyPagination);
    const [query, setQuery] = useState<UnmatchedTransferQuery & { status: UnmatchedTransferFilter }>({
        page: 1,
        limit: 10,
        status: DEFAULT_RECONCILE_FILTER,
    });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const [target, setTarget] = useState<UnmatchedTransfer | null>(null);

    const loadTransfers = useCallback(async () => {
        try {
            setLoading(true);
            setError("");
            const response = await adminPaymentService.listUnmatched(query);
            setTransfers(response.items);
            setPagination(response.pagination);
        } catch (requestError) {
            setTransfers([]);
            setError(getErrorMessage(requestError, "Không tải được danh sách tiền về."));
        } finally {
            setLoading(false);
        }
    }, [query]);

    useEffect(() => {
        void loadTransfers();
    }, [loadTransfers]);

    const activeTab = RECONCILE_TABS.find((tab) => tab.value === query.status) || RECONCILE_TABS[0];

    return (
        <div className="min-w-0 space-y-6">
            <div>
                <h1 className="text-3xl font-bold text-[#2B1B24]">Đối soát chuyển khoản</h1>
                <p className="mt-2 text-sm text-[#7A6A70]">
                    Khoản tiền SePay báo về mà hệ thống chưa tự ghi nhận hết: sai nội dung, đơn đã huỷ hoặc hết hạn,
                    chuyển thiếu hoặc thừa. Tiền thừa và tiền của đơn đã huỷ được hoàn ở chi tiết đơn.
                </p>
            </div>

            {error ? <p className="rounded-2xl border border-[#FFD4E1] bg-white p-4 text-sm text-[#E11D48]">{error}</p> : null}
            {notice ? (
                <p role="status" className="rounded-2xl border border-[#BBF7D0] bg-white p-4 text-sm text-[#168A42]">
                    {notice}
                </p>
            ) : null}

            <section className="overflow-hidden rounded-[20px] border border-[#FFE3EC] bg-white shadow-[0_16px_38px_rgba(43,27,36,0.04)]">
                <div
                    className="flex gap-6 overflow-x-auto border-b border-[#FFE3EC] px-5 text-sm font-semibold"
                    role="tablist"
                    aria-label="Lọc khoản tiền">
                    {RECONCILE_TABS.map((tab) => {
                        const active = tab.value === query.status;
                        return (
                            <button
                                key={tab.value}
                                type="button"
                                role="tab"
                                aria-selected={active}
                                onClick={() => {
                                    setNotice("");
                                    setQuery((prev) => ({ ...prev, page: 1, status: tab.value }));
                                }}
                                className={`whitespace-nowrap border-b-2 py-4 transition-colors ${
                                    active
                                        ? "border-[#D84478] text-[#B14063]"
                                        : "border-transparent text-[#2B1B24] hover:text-[#B14063]"
                                }`}>
                                {tab.label}
                            </button>
                        );
                    })}
                </div>
                <p className="border-b border-[#FFE3EC] bg-[#FFFBFC] px-5 py-3 text-xs text-[#7A6A70]">{activeTab.hint}</p>
                <ReconcileTransferList
                    transfers={transfers}
                    loading={loading}
                    emptyText={EMPTY_TEXT[query.status]}
                    onResolve={(transfer) => {
                        setNotice("");
                        setTarget(transfer);
                    }}
                />
                <AdminPagination
                    pagination={pagination}
                    onPageChange={(page) => setQuery((prev) => ({ ...prev, page }))}
                    onLimitChange={(limit) => setQuery((prev) => ({ ...prev, page: 1, limit }))}
                />
            </section>

            <ResolveTransferDialog
                transfer={target}
                onClose={() => setTarget(null)}
                onStale={() => void loadTransfers()}
                onResolved={async () => {
                    setTarget(null);
                    setNotice("Đã ghi nhận cách xử lý khoản tiền.");
                    await loadTransfers();
                }}
            />
        </div>
    );
}
