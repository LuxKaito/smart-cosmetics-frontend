"use client";

import { Suspense, useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ban, Clock3, Edit3, Plus, TicketMinus } from "lucide-react";
import { toast } from "sonner";
import AdminPagination from "../../../components/admin/AdminPagination";
import ConfirmDialog from "../../../components/admin/ConfirmDialog";
import StatusBadge from "../../../components/admin/StatusBadge";
import VoucherForm from "../../../components/admin/VoucherForm";
import { KpiCard, KpiRow, count, money } from "../../../components/admin/dashboard/dashboardUi";
import IconActionButton, { RowActions } from "../../../components/admin/ui/IconActionButton";
import ListTable, { CELL_SUB, ListError, ROW, TD, TH, TableMessageRow } from "../../../components/admin/ui/ListTable";
import ListToolbar, { ToolbarButton, ToolbarSelect } from "../../../components/admin/ui/ListToolbar";
import StatusTabs from "../../../components/admin/ui/StatusTabs";
import { pickAllowed, readLimit, useListParams, useSearchParamText } from "../../../hooks/useListParams";
import { getErrorMessage } from "../../../lib/errors";
import { adminVoucherService, type AdminVoucherQuery } from "../../../services/adminVoucherService";
import type { AdminVoucher, AdminVoucherPayload } from "../../../types/admin";
import type { Pagination } from "../../../types/api";

const emptyPagination: Pagination = { page: 1, limit: 10, total: 0, pages: 1 };
const QUERY_KEY = ["admin-vouchers"] as const;
const TABLE_ID = "admin-vouchers-table";
const STATUS_VALUES = ["active", "inactive"] as const;
const TYPE_VALUES = ["percent", "fixed"] as const;

const formatDate = (value?: string) => {
    if (!value) return "--";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "--" : date.toLocaleDateString("vi-VN");
};

/** Nhãn trạng thái thực tế: đang bật nhưng đã quá hạn / chưa tới ngày thì nói rõ. */
function voucherState(voucher: AdminVoucher, now: number) {
    if (!voucher.isActive) return <StatusBadge tone="gray">Đã ngừng</StatusBadge>;
    if (new Date(voucher.endDate).getTime() < now) return <StatusBadge tone="orange">Hết hạn</StatusBadge>;
    if (new Date(voucher.startDate).getTime() > now) return <StatusBadge tone="blue">Chưa bắt đầu</StatusBadge>;
    return <StatusBadge tone="green">Đang hoạt động</StatusBadge>;
}

export default function AdminVouchersPage() {
    return (
        <Suspense fallback={null}>
            <VouchersList />
        </Suspense>
    );
}

/**
 * Khuyến mãi (quyền `voucher.get_all`): tab Tất cả / Đang hoạt động / Không hoạt động có số đếm, thanh công cụ tìm +
 * loại giảm giá trên URL (`?status=&type=&q=`). Thẻ số liệu chỉ còn voucher đã hết hạn và gần hết lượt.
 */
function VouchersList() {
    const queryClient = useQueryClient();
    const params = useListParams();
    const [searchText, setSearchText] = useSearchParamText(params);
    const status = pickAllowed(params.get("status"), STATUS_VALUES);
    const type = pickAllowed(params.get("type"), TYPE_VALUES);
    const keyword = params.get("q").trim();
    const limit = readLimit(params.get("limit"));

    const [formOpen, setFormOpen] = useState(false);
    const [formMode, setFormMode] = useState<"create" | "edit">("create");
    const [selectedVoucher, setSelectedVoucher] = useState<AdminVoucher | null>(null);
    const [disableTarget, setDisableTarget] = useState<AdminVoucher | null>(null);
    const [saving, setSaving] = useState(false);

    const query: AdminVoucherQuery = {
        page: params.page,
        limit,
        sort: "-createdAt",
        search: keyword || undefined,
        discountType: type || undefined,
        isActive: status ? status === "active" : undefined,
    };
    const list = useQuery({
        queryKey: [...QUERY_KEY, "list", query],
        queryFn: () => adminVoucherService.list(query),
        placeholderData: keepPreviousData,
    });
    const stats = list.data?.stats;
    const vouchers = list.data?.items ?? [];
    const filtered = Boolean(keyword || type);
    const reload = () => queryClient.invalidateQueries({ queryKey: QUERY_KEY });
    // Mốc so hạn dùng chung cho cả trang trong một lần dựng.
    const now = list.dataUpdatedAt || 0;

    const submitVoucher = async (payload: AdminVoucherPayload) => {
        if (formMode === "create") await adminVoucherService.create(payload);
        else if (selectedVoucher?._id) await adminVoucherService.update(selectedVoucher._id, payload);
        setFormOpen(false);
        await reload();
    };

    const disableVoucher = async () => {
        if (!disableTarget?._id) return;
        try {
            setSaving(true);
            await adminVoucherService.disable(disableTarget._id);
            setDisableTarget(null);
            await reload();
        } catch (requestError) {
            toast.error(getErrorMessage(requestError, "Không vô hiệu hoá được voucher."));
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="min-w-0 space-y-5">
            {/* Tiêu đề và mô tả trang nằm ở dải đầu khung quản trị (`adminNav.ts`). */}
            <KpiRow columns={2}>
                <KpiCard
                    label="Đã hết hạn"
                    value={stats ? count(stats.expired) : "--"}
                    icon={Clock3}
                    tone="amber"
                    sub="Quá ngày kết thúc, khách không dùng được nữa"
                />
                <KpiCard
                    label="Gần hết lượt"
                    value={stats ? count(stats.lowUsageLeft) : "--"}
                    icon={TicketMinus}
                    tone="rose"
                    sub="Lượt dùng còn lại sắp chạm giới hạn"
                />
            </KpiRow>

            <StatusTabs
                tabs={[
                    { value: "", label: "Tất cả", count: stats?.total },
                    { value: "active", label: "Đang hoạt động", count: stats?.active },
                    { value: "inactive", label: "Không hoạt động", count: stats?.inactive },
                ]}
                value={status}
                onChange={(value) => params.write({ status: value || null })}
                label="Lọc khuyến mãi theo trạng thái"
                controls={TABLE_ID}
            />

            <ListToolbar
                search={{ value: searchText, onChange: setSearchText, placeholder: "Tìm mã hoặc tên khuyến mãi…", label: "Tìm khuyến mãi" }}
                filtered={filtered}
                onReset={() => {
                    setSearchText("");
                    params.write({ q: null, type: null });
                }}
                actions={
                    <ToolbarButton
                        onClick={() => {
                            setSelectedVoucher(null);
                            setFormMode("create");
                            setFormOpen(true);
                        }}>
                        <Plus size={17} aria-hidden="true" />
                        Thêm khuyến mãi
                    </ToolbarButton>
                }>
                <ToolbarSelect
                    aria-label="Lọc theo loại giảm giá"
                    value={type}
                    onChange={(event) => params.write({ type: event.target.value || null })}>
                    <option value="">Mọi loại giảm</option>
                    <option value="percent">Giảm theo phần trăm</option>
                    <option value="fixed">Giảm số tiền</option>
                </ToolbarSelect>
            </ListToolbar>

            {list.isError ? <ListError>{getErrorMessage(list.error, "Không tải được khuyến mãi.")}</ListError> : null}

            <ListTable
                id={TABLE_ID}
                label="Danh sách khuyến mãi"
                columns={["28%", "14%", "15%", "16%", "12%", 100]}
                busy={list.isFetching}
                head={
                    <tr>
                        <th className={TH}>Khuyến mãi</th>
                        <th className={TH}>Giá trị</th>
                        <th className={TH}>Điều kiện</th>
                        <th className={TH}>Thời gian</th>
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
                    <TableMessageRow colSpan={6}>Đang tải khuyến mãi...</TableMessageRow>
                ) : vouchers.length ? (
                    vouchers.map((voucher) => (
                        <tr key={voucher._id} className={ROW}>
                            <td className={TD}>
                                <span className="inline-flex max-w-full truncate rounded-md bg-[#FFE3EC] px-2 py-0.5 font-mono text-xs font-bold text-[#B14063]">
                                    {voucher.code}
                                </span>
                                <span className="mt-1 block truncate font-semibold text-[#2B1B24]" title={voucher.name}>
                                    {voucher.name}
                                </span>
                            </td>
                            <td className={TD}>
                                <span className="block truncate font-bold text-[#2B1B24]">
                                    {voucher.discountType === "percent" ? `Giảm ${voucher.discountValue}%` : `Giảm ${money(voucher.discountValue)}`}
                                </span>
                                <span className={CELL_SUB}>{voucher.maxDiscount ? `Tối đa ${money(voucher.maxDiscount)}` : "Không giới hạn mức giảm"}</span>
                            </td>
                            <td className={TD}>
                                <span className="block truncate text-[#2B1B24]">Đơn từ {money(voucher.minOrderValue)}</span>
                                <span className={CELL_SUB}>
                                    Đã dùng {count(voucher.usedCount)}
                                    {voucher.usageLimit ? `/${count(voucher.usageLimit)}` : ""} lượt
                                </span>
                            </td>
                            <td className={TD}>
                                <span className="block whitespace-nowrap text-[#2B1B24]">{formatDate(voucher.startDate)}</span>
                                <span className={CELL_SUB}>đến {formatDate(voucher.endDate)}</span>
                            </td>
                            <td className={TD}>{voucherState(voucher, now)}</td>
                            <td className={TD}>
                                <RowActions>
                                    <IconActionButton
                                        label={`Sửa khuyến mãi ${voucher.code}`}
                                        icon={Edit3}
                                        onClick={() => {
                                            setSelectedVoucher(voucher);
                                            setFormMode("edit");
                                            setFormOpen(true);
                                        }}
                                    />
                                    <IconActionButton
                                        label={`Vô hiệu hoá ${voucher.code}`}
                                        icon={Ban}
                                        tone="danger"
                                        disabled={!voucher.isActive}
                                        disabledReason="Khuyến mãi đã ngừng hoạt động"
                                        onClick={() => setDisableTarget(voucher)}
                                    />
                                </RowActions>
                            </td>
                        </tr>
                    ))
                ) : (
                    <TableMessageRow colSpan={6}>
                        {filtered || status ? "Không có khuyến mãi nào khớp bộ lọc." : "Chưa có khuyến mãi nào."}
                    </TableMessageRow>
                )}
            </ListTable>

            <VoucherForm
                open={formOpen}
                mode={formMode}
                initialValue={selectedVoucher}
                onClose={() => setFormOpen(false)}
                onSubmit={submitVoucher}
            />
            <ConfirmDialog
                open={Boolean(disableTarget)}
                title="Vô hiệu hóa voucher"
                description={`Voucher "${disableTarget?.code || ""}" sẽ được chuyển sang trạng thái không hoạt động.`}
                confirmLabel="Vô hiệu hóa"
                danger
                isLoading={saving}
                onClose={() => setDisableTarget(null)}
                onConfirm={() => void disableVoucher()}
            />
        </div>
    );
}
