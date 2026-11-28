"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { CheckCircle2 } from "lucide-react";
import AdminFilterBar from "../../../components/admin/AdminFilterBar";
import AdminPagination from "../../../components/admin/AdminPagination";
import StatusBadge from "../../../components/admin/StatusBadge";
import {
    adminPaymentService,
    type UnmatchedTransferQuery,
} from "../../../services/adminPaymentService";
import type { Pagination } from "../../../types/api";
import type {
    UnmatchedResolveAction,
    UnmatchedTransfer,
} from "../../../types/content";

const emptyPagination: Pagination = { page: 1, limit: 10, total: 0, pages: 1 };
const money = (value?: number | null) => `${Number(value || 0).toLocaleString("vi-VN")}đ`;

const formatDateTime = (value?: string) => {
    if (!value) return "--";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString("vi-VN");
};

const statusLabels: Record<string, { label: string; tone: "orange" | "green" | "gray" | "blue" }> = {
    UNMATCHED: { label: "Chưa khớp", tone: "orange" },
    MATCHED: { label: "Đã khớp đơn", tone: "green" },
    RESOLVED: { label: "Đã xử lý", tone: "green" },
    IGNORED: { label: "Đã bỏ qua", tone: "gray" },
};

// Khoản cần quản trị viên xử lý: chưa khớp đơn nào, hoặc đã khớp nhưng chuyển thiếu / thừa.
const needsReview = (transfer: UnmatchedTransfer) =>
    transfer.status === "UNMATCHED" || (transfer.status === "MATCHED" && Boolean(transfer.issue));

const DEFAULT_FILTER = "NEEDS_REVIEW";

const actionOptions: { value: UnmatchedResolveAction; label: string; hint: string }[] = [
    { value: "MATCH", label: "Gắn vào đơn hàng", hint: "Ghi nhận khoản tiền này cho một đơn đang chờ thanh toán." },
    { value: "REFUNDED", label: "Đã hoàn tiền cho khách", hint: "Đã chuyển trả lại tiền ngoài hệ thống." },
    { value: "IGNORE", label: "Bỏ qua", hint: "Khoản tiền không liên quan tới đơn hàng nào." },
];

export default function AdminUnmatchedPaymentsPage() {
    const [transfers, setTransfers] = useState<UnmatchedTransfer[]>([]);
    const [pagination, setPagination] = useState<Pagination>(emptyPagination);
    const [query, setQuery] = useState<UnmatchedTransferQuery>({ page: 1, limit: 10, status: DEFAULT_FILTER });
    const [status, setStatus] = useState(DEFAULT_FILTER);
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
            setError(requestError instanceof Error ? requestError.message : "Không tải được danh sách tiền về.");
        } finally {
            setLoading(false);
        }
    }, [query]);

    useEffect(() => {
        void loadTransfers();
    }, [loadTransfers]);

    const applyFilters = () => {
        setQuery((prev) => ({ ...prev, page: 1, status: status || undefined }));
    };

    const resetFilters = () => {
        setStatus(DEFAULT_FILTER);
        setQuery({ page: 1, limit: pagination.limit || 10, status: DEFAULT_FILTER });
    };

    return (
        <div className="min-w-0 space-y-6">
            <div>
                <h1 className="text-3xl font-bold text-[#2B1B24]">Tiền về chưa khớp</h1>
                <p className="mt-2 text-sm text-[#7A6A70]">
                    Các khoản chuyển khoản hệ thống chưa tự gắn được vào đơn hàng: sai nội dung, đơn đã hủy hoặc hết hạn
                </p>
            </div>

            {error ? <p className="rounded-2xl border border-[#FFD4E1] bg-white p-4 text-sm text-[#E11D48]">{error}</p> : null}
            {notice ? <p className="rounded-2xl border border-[#BBF7D0] bg-white p-4 text-sm text-[#168A42]">{notice}</p> : null}

            <AdminFilterBar>
                <select value={status} onChange={(event) => setStatus(event.target.value)} className="admin-input">
                    <option value="NEEDS_REVIEW">Cần xử lý</option>
                    <option value="UNMATCHED">Chưa khớp</option>
                    <option value="MATCHED">Đã khớp đơn</option>
                    <option value="RESOLVED">Đã xử lý</option>
                    <option value="IGNORED">Đã bỏ qua</option>
                    <option value="ALL">Tất cả trạng thái</option>
                </select>
                <button type="button" onClick={applyFilters} className="h-12 rounded-xl bg-[#F999B7] px-5 font-semibold text-white">
                    Lọc
                </button>
                <button type="button" onClick={resetFilters} className="h-12 rounded-xl border border-[#F999B7] bg-white px-5 font-semibold text-[#F999B7]">
                    Bỏ lọc
                </button>
            </AdminFilterBar>

            <section className="overflow-hidden rounded-[20px] border border-[#FFE3EC] bg-white shadow-[0_16px_38px_rgba(43,27,36,0.04)]">
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[1120px] text-left text-sm">
                        <thead className="bg-[#FFF7FA] text-xs uppercase text-[#7A6A70]">
                            <tr>
                                <th className="px-5 py-4">Thời gian</th>
                                <th className="px-5 py-4">Số tiền</th>
                                <th className="px-5 py-4">Nội dung chuyển khoản</th>
                                <th className="px-5 py-4">Ngân hàng</th>
                                <th className="px-5 py-4">Lý do cần xử lý</th>
                                <th className="px-5 py-4">Trạng thái</th>
                                <th className="px-5 py-4 text-center">Thao tác</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F5E5EC]">
                            {loading ? (
                                <tr><td colSpan={7} className="py-12 text-center text-[#7A6A70]">Đang tải danh sách tiền về...</td></tr>
                            ) : transfers.length ? (
                                transfers.map((transfer) => {
                                    const statusInfo = statusLabels[transfer.status] || { label: transfer.status, tone: "gray" as const };
                                    return (
                                        <tr key={transfer._id} className="hover:bg-[#FFF9FB]">
                                            <td className="px-5 py-4 whitespace-nowrap">{formatDateTime(transfer.transactionDate || transfer.createdAt)}</td>
                                            <td className="px-5 py-4 whitespace-nowrap font-bold text-[#FF4F8B]">{money(transfer.transferAmount)}</td>
                                            <td className="px-5 py-4">
                                                <p className="max-w-[300px] break-words text-[#2B1B24]">{transfer.content || "--"}</p>
                                                {transfer.referenceCode ? <p className="text-xs text-[#7A6A70]">Mã tham chiếu: {transfer.referenceCode}</p> : null}
                                            </td>
                                            <td className="px-5 py-4 whitespace-nowrap">
                                                <p>{transfer.gateway || "--"}</p>
                                                {transfer.accountNumber ? <p className="text-xs text-[#7A6A70]">{transfer.accountNumber}</p> : null}
                                            </td>
                                            <td className="px-5 py-4">
                                                <p className="max-w-[240px] break-words">{transfer.issueLabel || transfer.issue || "--"}</p>
                                                {transfer.excessAmount ? <p className="text-xs text-[#B14063]">Thừa {money(transfer.excessAmount)} cần hoàn</p> : null}
                                                {transfer.resolvedNote ? <p className="max-w-[240px] break-words text-xs text-[#7A6A70]">Ghi chú: {transfer.resolvedNote}</p> : null}
                                                {transfer.orderCode || transfer.code ? <p className="text-xs text-[#7A6A70]">Mã đơn: {transfer.orderCode || transfer.code}</p> : null}
                                            </td>
                                            <td className="px-5 py-4 whitespace-nowrap"><StatusBadge tone={statusInfo.tone}>{statusInfo.label}</StatusBadge></td>
                                            <td className="px-5 py-4">
                                                <div className="flex justify-end">
                                                    <button
                                                        type="button"
                                                        disabled={!needsReview(transfer)}
                                                        onClick={() => {
                                                            setNotice("");
                                                            setTarget(transfer);
                                                        }}
                                                        className="inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-xl bg-[#E8F9EE] px-3 font-semibold text-[#168A42] disabled:cursor-not-allowed disabled:opacity-50">
                                                        <CheckCircle2 size={15} /> Xử lý
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            ) : (
                                <tr><td colSpan={7} className="py-12 text-center text-[#7A6A70]">Không có khoản tiền nào cần xử lý.</td></tr>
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

            <ResolveDialog
                transfer={target}
                onClose={() => setTarget(null)}
                onResolved={async () => {
                    setTarget(null);
                    setNotice("Đã ghi nhận cách xử lý khoản tiền.");
                    await loadTransfers();
                }}
            />
        </div>
    );
}

function ResolveDialog({
    transfer,
    onClose,
    onResolved,
}: {
    transfer: UnmatchedTransfer | null;
    onClose: () => void;
    onResolved: () => Promise<void> | void;
}) {
    const [action, setAction] = useState<UnmatchedResolveAction>("MATCH");
    const [orderCode, setOrderCode] = useState("");
    const [note, setNote] = useState("");
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        if (!transfer) return;
        // Khoản đã khớp đơn mà chuyển thừa/thiếu thường chỉ cần ghi nhận đã hoàn tiền.
        setAction(transfer.status === "MATCHED" ? "REFUNDED" : "MATCH");
        setOrderCode(transfer.orderCode || transfer.code || "");
        setNote("");
        setError("");
    }, [transfer]);

    if (!transfer) return null;

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const code = orderCode.trim().toUpperCase();
        if (action === "MATCH" && !code) {
            setError("Nhập mã đơn hàng cần gắn khoản tiền này.");
            return;
        }
        setSaving(true);
        setError("");
        try {
            await adminPaymentService.resolve(transfer._id, {
                action,
                orderCode: action === "MATCH" ? code : undefined,
                note: note.trim() || undefined,
            });
            await onResolved();
        } catch (requestError) {
            setError(requestError instanceof Error ? requestError.message : "Không xử lý được khoản tiền này.");
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2B1B24]/35 p-4">
            <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-[#FFD4E1] bg-white p-6 shadow-[0_25px_60px_rgba(43,27,36,0.22)]">
                <h3 className="text-2xl font-semibold text-[#2B1B24]">Xử lý tiền về</h3>
                <p className="mt-2 text-sm text-[#7A6A70]">
                    {money(transfer.transferAmount)} · {transfer.content || "Không có nội dung"}
                </p>
                <form className="mt-5 space-y-4" onSubmit={handleSubmit}>
                    <fieldset className="space-y-2">
                        <legend className="mb-1 text-sm font-semibold text-[#2B1B24]">Cách xử lý</legend>
                        {actionOptions.map((option) => (
                            <label key={option.value} className="flex cursor-pointer items-start gap-3 rounded-2xl border border-[#FFD4E1] p-3">
                                <input
                                    type="radio"
                                    name="resolve-action"
                                    className="mt-1"
                                    checked={action === option.value}
                                    onChange={() => setAction(option.value)}
                                />
                                <span>
                                    <span className="block text-sm font-semibold text-[#2B1B24]">{option.label}</span>
                                    <span className="block text-xs text-[#7A6A70]">{option.hint}</span>
                                </span>
                            </label>
                        ))}
                    </fieldset>
                    {action === "MATCH" ? (
                        <label className="block">
                            <span className="mb-1 block text-sm font-semibold text-[#2B1B24]">Mã đơn hàng</span>
                            <input
                                value={orderCode}
                                onChange={(event) => setOrderCode(event.target.value)}
                                className="h-11 w-full rounded-2xl border border-[#FFD4E1] bg-[#FFF7FA] px-4 text-sm text-[#2B1B24] outline-none placeholder:text-[#b59aa4] focus:border-[#F999B7]"
                                placeholder="Mã đơn hoặc mã thanh toán, ví dụ: DH001430 hoặc LB001430"
                            />
                        </label>
                    ) : null}
                    <label className="block">
                        <span className="mb-1 block text-sm font-semibold text-[#2B1B24]">Ghi chú</span>
                        <textarea
                            value={note}
                            onChange={(event) => setNote(event.target.value)}
                            rows={3}
                            maxLength={500}
                            className="w-full rounded-2xl border border-[#FFD4E1] bg-[#FFF7FA] px-4 py-3 text-sm text-[#2B1B24] outline-none placeholder:text-[#b59aa4] focus:border-[#F999B7]"
                            placeholder="Lý do hoặc thông tin đối chiếu (không bắt buộc)"
                        />
                    </label>

                    {error ? <p className="rounded-2xl border border-[#FFD4E1] bg-[#FFF7FA] px-4 py-3 text-sm text-[#c25879]">{error}</p> : null}

                    <div className="flex justify-end gap-3 pt-2">
                        <button type="button" onClick={onClose} disabled={saving} className="rounded-xl border border-[#FFD4E1] px-4 py-2 text-sm font-semibold text-[#2B1B24] disabled:opacity-60">
                            Hủy
                        </button>
                        <button type="submit" disabled={saving} className="rounded-xl bg-[#F999B7] px-5 py-2 text-sm font-semibold text-white disabled:opacity-65">
                            {saving ? "Đang lưu..." : "Xác nhận"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
