"use client";

import { useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, Edit3, OctagonX, Plus, Trash2, Zap } from "lucide-react";
import { toast } from "sonner";
import AdminPagination from "../../../components/admin/AdminPagination";
import ConfirmDialog from "../../../components/admin/ConfirmDialog";
import FlashSaleForm from "../../../components/admin/FlashSaleForm";
import StatusBadge from "../../../components/admin/StatusBadge";
import {
    STATUS_LABELS,
    STATUS_TONES,
    formatShopDateTimeFull,
    mapFlashSaleError,
} from "../../../components/admin/flash-sale/flashSaleFormUtils";
import { ADMIN_FLASH_SALES_QUERY_KEY, adminFlashSaleService } from "../../../services/adminFlashSaleService";
import { FLASH_SALE_CURRENT_QUERY_KEY } from "../../../services/flashSaleService";
import type { AdminFlashSaleQuery, AdminFlashSaleSummary, FlashSaleStatus } from "../../../types/flashSale";
import type { Pagination } from "../../../types/api";

const emptyPagination: Pagination = { page: 1, limit: 10, total: 0, pages: 1 };
const STATUS_FILTERS: Array<{ value: FlashSaleStatus | "ALL"; label: string }> = [
    { value: "ALL", label: "Tất cả" },
    { value: "UPCOMING", label: STATUS_LABELS.UPCOMING },
    { value: "ACTIVE", label: STATUS_LABELS.ACTIVE },
    { value: "ENDED", label: STATUS_LABELS.ENDED },
    { value: "STOPPED", label: STATUS_LABELS.STOPPED },
];

type PendingAction = { type: "stop" | "delete"; sale: AdminFlashSaleSummary } | null;

export default function AdminFlashSalesPage() {
    const queryClient = useQueryClient();
    const [query, setQuery] = useState<AdminFlashSaleQuery>({ page: 1, limit: 10 });
    const [formOpen, setFormOpen] = useState(false);
    const [formCode, setFormCode] = useState<string | null>(null);
    const [pendingAction, setPendingAction] = useState<PendingAction>(null);

    const listQuery = useQuery({
        queryKey: [...ADMIN_FLASH_SALES_QUERY_KEY, "list", query],
        queryFn: () => adminFlashSaleService.list(query),
        placeholderData: keepPreviousData,
    });
    const sales = listQuery.data?.items ?? [];
    const pagination = listQuery.data?.pagination ?? emptyPagination;

    const afterChange = () => {
        void queryClient.invalidateQueries({ queryKey: ADMIN_FLASH_SALES_QUERY_KEY });
        // Trang chủ ở cùng phiên (quản trị mở cửa hàng ở tab khác) thấy ngay đợt đã dừng / đã xoá.
        void queryClient.invalidateQueries({ queryKey: FLASH_SALE_CURRENT_QUERY_KEY });
    };

    const actionMutation = useMutation({
        mutationFn: (action: NonNullable<PendingAction>) =>
            action.type === "stop"
                ? adminFlashSaleService.stop(action.sale.code)
                : adminFlashSaleService.remove(action.sale.code),
        onSuccess: (_data, action) => {
            afterChange();
            toast.success(action.type === "stop" ? `Đã dừng đợt ${action.sale.code}.` : `Đã xoá đợt ${action.sale.code}.`);
            setPendingAction(null);
        },
        onError: (error) => {
            toast.error(mapFlashSaleError(error).message);
            afterChange();
            setPendingAction(null);
        },
    });

    const openForm = (code: string | null) => {
        setFormCode(code);
        setFormOpen(true);
    };

    const activeFilter = query.status ?? "ALL";

    return (
        <div className="min-w-0 space-y-6">
            <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                <div>
                    <h1 className="text-3xl font-bold text-[#2B1B24]">Flash Sale</h1>
                    <p className="mt-2 text-sm text-[#7A6A70]">
                        Đặt khung giờ, sản phẩm, giá flash và số suất. Trang chủ đếm ngược theo đúng giờ của đợt.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={() => openForm(null)}
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#F999B7] px-6 font-semibold text-white shadow-[0_12px_24px_rgba(249,153,183,0.24)]">
                    <Plus size={18} />
                    Tạo đợt flash sale
                </button>
            </div>

            <div className="flex flex-wrap gap-2" role="group" aria-label="Lọc theo trạng thái">
                {STATUS_FILTERS.map((filter) => {
                    const active = activeFilter === filter.value;
                    return (
                        <button
                            key={filter.value}
                            type="button"
                            aria-pressed={active}
                            onClick={() =>
                                setQuery((prev) => ({
                                    ...prev,
                                    page: 1,
                                    status: filter.value === "ALL" ? undefined : filter.value,
                                }))
                            }
                            className={`h-10 rounded-full border px-4 text-sm font-semibold transition ${
                                active
                                    ? "border-[#F999B7] bg-[#F999B7] text-white"
                                    : "border-[#FFD4E1] bg-white text-[#2B1B24] hover:border-[#F999B7]"
                            }`}>
                            {filter.label}
                        </button>
                    );
                })}
            </div>

            {listQuery.isError ? (
                <p className="rounded-2xl border border-[#FFD4E1] bg-white p-4 text-sm text-[#E11D48]">
                    {mapFlashSaleError(listQuery.error).message}
                </p>
            ) : null}

            <section className="overflow-hidden rounded-[20px] border border-[#FFE3EC] bg-white shadow-[0_16px_38px_rgba(43,27,36,0.04)]">
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[1040px] text-left text-sm">
                        <thead className="bg-[#FFF7FA] text-xs uppercase text-[#7A6A70]">
                            <tr>
                                <th className="px-5 py-4">Mã</th>
                                <th className="px-5 py-4">Tên đợt</th>
                                <th className="px-5 py-4">Khung giờ (giờ VN)</th>
                                <th className="px-5 py-4">Sản phẩm</th>
                                <th className="px-5 py-4">Đã bán / suất</th>
                                <th className="px-5 py-4">Trạng thái</th>
                                <th className="px-5 py-4 text-right">Thao tác</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F5E5EC]">
                            {listQuery.isPending ? (
                                <tr>
                                    <td colSpan={7} className="py-12 text-center text-[#7A6A70]">Đang tải flash sale...</td>
                                </tr>
                            ) : sales.length ? (
                                sales.map((sale) => {
                                    const editable = sale.status === "UPCOMING" || sale.status === "ACTIVE";
                                    const percent = sale.total_quota
                                        ? Math.min(100, Math.round((sale.total_sold / sale.total_quota) * 100))
                                        : 0;
                                    return (
                                        <tr key={sale.code} className="hover:bg-[#FFF9FB]">
                                            <td className="whitespace-nowrap px-5 py-4">
                                                <StatusBadge tone="pink">{sale.code}</StatusBadge>
                                            </td>
                                            <td className="px-5 py-4">
                                                <p className="max-w-[260px] truncate font-semibold text-[#2B1B24]" title={sale.name}>
                                                    {sale.name}
                                                </p>
                                            </td>
                                            <td className="whitespace-nowrap px-5 py-4">
                                                <p>{formatShopDateTimeFull(sale.starts_at)}</p>
                                                <p className="text-xs text-[#7A6A70]">→ {formatShopDateTimeFull(sale.ends_at)}</p>
                                            </td>
                                            <td className="whitespace-nowrap px-5 py-4 font-semibold text-[#2B1B24]">
                                                {sale.item_count.toLocaleString("vi-VN")}
                                            </td>
                                            <td className="px-5 py-4">
                                                <p className="whitespace-nowrap font-semibold text-[#2B1B24]">
                                                    {sale.total_sold.toLocaleString("vi-VN")} / {sale.total_quota.toLocaleString("vi-VN")}
                                                </p>
                                                <div className="mt-1.5 h-1.5 w-28 overflow-hidden rounded-full bg-[#FFE3EC]" aria-hidden="true">
                                                    <div className="h-full rounded-full bg-[#F999B7]" style={{ width: `${percent}%` }} />
                                                </div>
                                            </td>
                                            <td className="whitespace-nowrap px-5 py-4">
                                                <StatusBadge tone={STATUS_TONES[sale.status]}>{STATUS_LABELS[sale.status]}</StatusBadge>
                                            </td>
                                            <td className="px-5 py-4">
                                                <div className="flex justify-end gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => openForm(sale.code)}
                                                        className="inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-xl border border-[#EADDE2] px-3 font-semibold text-[#2B1B24]">
                                                        {editable ? <Edit3 size={15} /> : <Eye size={15} />}
                                                        {editable ? "Sửa" : "Xem"}
                                                    </button>
                                                    {editable ? (
                                                        <button
                                                            type="button"
                                                            onClick={() => setPendingAction({ type: "stop", sale })}
                                                            className="inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-xl bg-[#FFF0DF] px-3 font-semibold text-[#C2410C]">
                                                            <OctagonX size={15} /> Dừng ngay
                                                        </button>
                                                    ) : null}
                                                    {/* Quy tắc 7: chỉ xoá được khi chưa bán suất nào; còn lại dùng "Dừng ngay". */}
                                                    <button
                                                        type="button"
                                                        disabled={sale.total_sold > 0}
                                                        title={sale.total_sold > 0 ? "Đã bán suất: không xoá được, hãy dùng Dừng ngay" : "Xoá đợt"}
                                                        onClick={() => setPendingAction({ type: "delete", sale })}
                                                        className="inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3 font-semibold text-[#BE123C] transition hover:bg-[#FFE4E6] focus-visible:outline-2 focus-visible:outline-[#BE123C] disabled:cursor-not-allowed disabled:border-[#EADDE2] disabled:bg-[#F5F2F3] disabled:text-[#A79BA1] disabled:hover:bg-[#F5F2F3]">
                                                        <Trash2 size={15} /> Xoá
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            ) : (
                                <tr>
                                    <td colSpan={7} className="py-12 text-center text-[#7A6A70]">
                                        <Zap size={28} className="mx-auto mb-2 text-[#F999B7]" aria-hidden="true" />
                                        Chưa có đợt flash sale phù hợp.
                                    </td>
                                </tr>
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

            <FlashSaleForm open={formOpen} code={formCode} onClose={() => setFormOpen(false)} />
            <ConfirmDialog
                open={Boolean(pendingAction)}
                title={pendingAction?.type === "stop" ? "Dừng đợt flash sale" : "Xoá đợt flash sale"}
                description={
                    pendingAction?.type === "stop"
                        ? `Đợt "${pendingAction.sale.name}" (${pendingAction.sale.code}) dừng ngay: sản phẩm về giá thường, không mở lại được. Đơn đã đặt giữ nguyên giá flash.`
                        : `Đợt "${pendingAction?.sale.name ?? ""}" (${pendingAction?.sale.code ?? ""}) sẽ bị xoá hẳn. Chỉ xoá được khi chưa bán suất nào.`
                }
                confirmLabel={pendingAction?.type === "stop" ? "Dừng ngay" : "Xoá"}
                danger
                isLoading={actionMutation.isPending}
                onClose={() => setPendingAction(null)}
                onConfirm={() => {
                    if (pendingAction) actionMutation.mutate(pendingAction);
                }}
            />
        </div>
    );
}
