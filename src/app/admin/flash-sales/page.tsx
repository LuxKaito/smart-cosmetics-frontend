"use client";

import { Suspense, useState } from "react";
import { keepPreviousData, useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { Edit3, Eye, OctagonX, Plus, Trash2, Zap } from "lucide-react";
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
import IconActionButton, { RowActions } from "../../../components/admin/ui/IconActionButton";
import ListTable, { CELL_SUB, ListError, ROW, TD, TH, TableMessageRow } from "../../../components/admin/ui/ListTable";
import ListToolbar, { ToolbarButton } from "../../../components/admin/ui/ListToolbar";
import StatusTabs from "../../../components/admin/ui/StatusTabs";
import { pickAllowed, readLimit, useListParams } from "../../../hooks/useListParams";
import { ADMIN_FLASH_SALES_QUERY_KEY, adminFlashSaleService } from "../../../services/adminFlashSaleService";
import { FLASH_SALE_CURRENT_QUERY_KEY } from "../../../services/flashSaleService";
import type { AdminFlashSaleQuery, AdminFlashSaleSummary, FlashSaleStatus } from "../../../types/flashSale";
import type { Pagination } from "../../../types/api";

const emptyPagination: Pagination = { page: 1, limit: 10, total: 0, pages: 1 };
const STATUS_VALUES: FlashSaleStatus[] = ["UPCOMING", "ACTIVE", "ENDED", "STOPPED"];
const TABLE_ID = "admin-flash-sales-table";

type PendingAction = { type: "stop" | "delete"; sale: AdminFlashSaleSummary } | null;

export default function AdminFlashSalesPage() {
    return (
        <Suspense fallback={null}>
            <FlashSalesList />
        </Suspense>
    );
}

/**
 * Đợt flash sale (BFF dùng nhóm quyền voucher): tab trạng thái có số đếm (tổng của từng trạng thái, lấy bằng `limit=1`
 * vì API không trả số liệu), tab và trang trên URL (`?status=&page=`). API không có tìm kiếm nên thanh công cụ chỉ còn
 * nút tạo đợt.
 */
function FlashSalesList() {
    const queryClient = useQueryClient();
    const params = useListParams();
    const status = pickAllowed(params.get("status"), STATUS_VALUES);
    const limit = readLimit(params.get("limit"));
    const [formOpen, setFormOpen] = useState(false);
    const [formCode, setFormCode] = useState<string | null>(null);
    const [pendingAction, setPendingAction] = useState<PendingAction>(null);

    const query: AdminFlashSaleQuery = { page: params.page, limit, status: status || undefined };
    const listQuery = useQuery({
        queryKey: [...ADMIN_FLASH_SALES_QUERY_KEY, "list", query],
        queryFn: () => adminFlashSaleService.list(query),
        placeholderData: keepPreviousData,
    });
    const counts = useQueries({
        queries: (["", ...STATUS_VALUES] as const).map((value) => ({
            queryKey: [...ADMIN_FLASH_SALES_QUERY_KEY, "count", value],
            queryFn: async () => (await adminFlashSaleService.list({ status: value || undefined, limit: 1 })).pagination.total,
            staleTime: 30_000,
        })),
    });
    const sales = listQuery.data?.items ?? [];

    const afterChange = () => {
        void queryClient.invalidateQueries({ queryKey: ADMIN_FLASH_SALES_QUERY_KEY });
        // Trang chủ ở cùng phiên (quản trị mở cửa hàng ở tab khác) thấy ngay đợt đã dừng / đã xoá.
        void queryClient.invalidateQueries({ queryKey: FLASH_SALE_CURRENT_QUERY_KEY });
    };

    const actionMutation = useMutation({
        mutationFn: (action: NonNullable<PendingAction>) =>
            action.type === "stop" ? adminFlashSaleService.stop(action.sale.code) : adminFlashSaleService.remove(action.sale.code),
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

    return (
        <div className="min-w-0 space-y-5">
            {/* Tiêu đề và mô tả trang nằm ở dải đầu khung quản trị (`adminNav.ts`). */}
            <StatusTabs
                tabs={[
                    { value: "", label: "Tất cả", count: counts[0]?.data },
                    ...STATUS_VALUES.map((value, index) => ({
                        value,
                        label: STATUS_LABELS[value],
                        count: counts[index + 1]?.data,
                        attention: value === "ACTIVE",
                    })),
                ]}
                value={status}
                onChange={(value) => params.write({ status: value || null })}
                label="Lọc đợt flash sale theo trạng thái"
                controls={TABLE_ID}
            />

            <ListToolbar
                actions={
                    <ToolbarButton onClick={() => openForm(null)}>
                        <Plus size={17} aria-hidden="true" />
                        Tạo đợt flash sale
                    </ToolbarButton>
                }
            />

            {listQuery.isError ? <ListError>{mapFlashSaleError(listQuery.error).message}</ListError> : null}

            <ListTable
                id={TABLE_ID}
                label="Danh sách đợt flash sale"
                columns={["26%", "22%", "9%", "15%", "11%", 136]}
                busy={listQuery.isFetching}
                head={
                    <tr>
                        <th className={TH}>Đợt</th>
                        <th className={TH}>Khung giờ (giờ VN)</th>
                        <th className={`${TH} text-right`}>Sản phẩm</th>
                        <th className={TH}>Đã bán / suất</th>
                        <th className={TH}>Trạng thái</th>
                        <th className={`${TH} text-right`}>
                            <span className="sr-only">Thao tác</span>
                        </th>
                    </tr>
                }
                footer={
                    <AdminPagination
                        pagination={listQuery.data?.pagination ?? { ...emptyPagination, limit }}
                        onPageChange={params.setPage}
                        onLimitChange={(next) => params.write({ limit: next === 10 ? null : next })}
                    />
                }>
                {listQuery.isPending ? (
                    <TableMessageRow colSpan={6}>Đang tải flash sale...</TableMessageRow>
                ) : sales.length ? (
                    sales.map((sale) => {
                        const editable = sale.status === "UPCOMING" || sale.status === "ACTIVE";
                        const percent = sale.total_quota ? Math.min(100, Math.round((sale.total_sold / sale.total_quota) * 100)) : 0;
                        return (
                            <tr key={sale.code} className={ROW}>
                                <td className={TD}>
                                    <span className="inline-flex max-w-full truncate rounded-md bg-[#FFE3EC] px-2 py-0.5 font-mono text-xs font-bold text-[#B14063]">
                                        {sale.code}
                                    </span>
                                    <span className="mt-1 block truncate font-semibold text-[#2B1B24]" title={sale.name}>
                                        {sale.name}
                                    </span>
                                </td>
                                <td className={TD}>
                                    <span className="block truncate text-[#2B1B24]">{formatShopDateTimeFull(sale.starts_at)}</span>
                                    <span className={CELL_SUB}>→ {formatShopDateTimeFull(sale.ends_at)}</span>
                                </td>
                                <td className={`${TD} text-right font-semibold tabular-nums text-[#2B1B24]`}>
                                    {sale.item_count.toLocaleString("vi-VN")}
                                </td>
                                <td className={TD}>
                                    <span className="block truncate font-semibold tabular-nums text-[#2B1B24]">
                                        {sale.total_sold.toLocaleString("vi-VN")} / {sale.total_quota.toLocaleString("vi-VN")}
                                    </span>
                                    <span className="mt-1.5 block h-1.5 w-full max-w-28 overflow-hidden rounded-full bg-[#FFE3EC]" aria-hidden="true">
                                        <span className="block h-full rounded-full bg-[#D6336C]" style={{ width: `${percent}%` }} />
                                    </span>
                                </td>
                                <td className={TD}>
                                    <StatusBadge tone={STATUS_TONES[sale.status]}>{STATUS_LABELS[sale.status]}</StatusBadge>
                                </td>
                                <td className={TD}>
                                    <RowActions>
                                        <IconActionButton
                                            label={editable ? `Sửa đợt ${sale.code}` : `Xem chi tiết đợt ${sale.code}`}
                                            icon={editable ? Edit3 : Eye}
                                            onClick={() => openForm(sale.code)}
                                        />
                                        <IconActionButton
                                            label="Dừng ngay"
                                            icon={OctagonX}
                                            tone="danger"
                                            disabled={!editable}
                                            disabledReason="Đợt đã kết thúc hoặc đã dừng"
                                            onClick={() => setPendingAction({ type: "stop", sale })}
                                        />
                                        {/* Quy tắc 7: chỉ xoá được khi chưa bán suất nào; còn lại dùng "Dừng ngay". */}
                                        <IconActionButton
                                            label="Xoá đợt"
                                            icon={Trash2}
                                            tone="danger"
                                            disabled={sale.total_sold > 0}
                                            disabledReason="Đã bán suất: không xoá được, hãy dùng Dừng ngay"
                                            onClick={() => setPendingAction({ type: "delete", sale })}
                                        />
                                    </RowActions>
                                </td>
                            </tr>
                        );
                    })
                ) : (
                    <TableMessageRow colSpan={6}>
                        <Zap size={28} className="mx-auto mb-2 text-[#D6336C]" aria-hidden="true" />
                        {status ? "Không có đợt nào ở trạng thái này." : "Chưa có đợt flash sale nào."}
                    </TableMessageRow>
                )}
            </ListTable>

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
