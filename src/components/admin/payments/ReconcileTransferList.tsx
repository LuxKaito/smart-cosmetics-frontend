"use client";

import Link from "next/link";
import { CheckCircle2, ExternalLink } from "lucide-react";
import StatusBadge from "../StatusBadge";
import CopyButton from "../../ui/CopyButton";
import OrderStatusBadge from "../../orders/OrderStatusBadge";
import type { UnmatchedTransfer } from "../../../types/content";
import { TRANSFER_STATUS_META, formatDateTime, formatMoney, staffOrderHref } from "./reconcile";

type ListProps = {
    transfers: UnmatchedTransfer[];
    loading: boolean;
    emptyText: string;
    onResolve: (transfer: UnmatchedTransfer) => void;
};

const statusMeta = (status: string) => TRANSFER_STATUS_META[status] || { label: status, tone: "gray" as const };

/** Ô thao tác: "Mở đơn" khi khoản được hoàn ở đơn, còn lại nút "Xử lý" bật theo `canResolve` của backend. */
function TransferAction({ transfer, onResolve }: { transfer: UnmatchedTransfer; onResolve: ListProps["onResolve"] }) {
    if (transfer.refundAtOrder && transfer.orderCode) {
        return (
            <Link
                href={staffOrderHref(transfer.orderCode)}
                className="inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-xl bg-[#FFF0DF] px-3 text-sm font-semibold text-[#B45309] hover:bg-[#FFE4C4]"
                title="Hoàn tiền bằng nút “Đã hoàn tiền” ở chi tiết đơn">
                <ExternalLink size={15} aria-hidden="true" /> Mở đơn
            </Link>
        );
    }
    return (
        <button
            type="button"
            disabled={!transfer.canResolve}
            onClick={() => onResolve(transfer)}
            title={transfer.canResolve ? undefined : "Khoản này không cần thao tác"}
            className="inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-xl bg-[#E8F9EE] px-3 text-sm font-semibold text-[#168A42] hover:bg-[#D3F3DF] disabled:cursor-not-allowed disabled:bg-[#F3F4F6] disabled:text-[#9CA3AF]">
            <CheckCircle2 size={15} aria-hidden="true" /> Xử lý
        </button>
    );
}

/** Mã đơn đã gắn (link sang trang đơn của nhân viên) kèm trạng thái đơn; chưa gắn thì hiện mã đọc được trong nội dung. */
function RelatedOrder({ transfer }: { transfer: UnmatchedTransfer }) {
    if (transfer.orderCode) {
        return (
            <div className="flex flex-col items-start gap-1">
                <Link
                    href={staffOrderHref(transfer.orderCode)}
                    className="font-semibold text-[#B14063] underline-offset-2 hover:underline">
                    {transfer.orderCode}
                </Link>
                {transfer.orderStatus ? <OrderStatusBadge status={transfer.orderStatus} /> : null}
                {transfer.orderRefundRequired ? (
                    <span className="text-xs font-semibold text-amber-700">Đơn đang cần hoàn tiền</span>
                ) : null}
            </div>
        );
    }
    if (transfer.code) {
        return <span className="text-xs text-[#7A6A70]">Mã trong nội dung: {transfer.code}</span>;
    }
    return <span className="text-[#7A6A70]">--</span>;
}

function ReferenceCode({ value }: { value?: string }) {
    if (!value) return <span className="text-[#7A6A70]">--</span>;
    return (
        <span className="inline-flex items-center gap-2">
            <span className="break-all font-mono text-xs text-[#2B1B24] md:whitespace-nowrap md:break-normal">{value}</span>
            <CopyButton value={value} label="mã tham chiếu ngân hàng" compact />
        </span>
    );
}

function IssueCell({ transfer }: { transfer: UnmatchedTransfer }) {
    return (
        <div className="space-y-1">
            <p className="break-words">{transfer.issueLabel || "--"}</p>
            {transfer.excessAmount ? (
                <p className="text-xs text-[#B14063]">Thừa {formatMoney(transfer.excessAmount)}</p>
            ) : null}
            {transfer.resolvedNote ? (
                <p className="break-words text-xs text-[#7A6A70]">Ghi chú: {transfer.resolvedNote}</p>
            ) : null}
        </div>
    );
}

export default function ReconcileTransferList({ transfers, loading, emptyText, onResolve }: ListProps) {
    if (loading || !transfers.length) {
        return (
            <p className="px-5 py-12 text-center text-sm text-[#7A6A70]">
                {loading ? "Đang tải danh sách tiền về..." : emptyText}
            </p>
        );
    }

    return (
        <>
            {/* Điện thoại: mỗi khoản một thẻ; màn hình rộng: bảng. */}
            <ul className="divide-y divide-[#F5E5EC] md:hidden">
                {transfers.map((transfer) => {
                    const meta = statusMeta(transfer.status);
                    return (
                        <li key={transfer._id} className="space-y-3 p-4 text-sm">
                            <div className="flex items-start justify-between gap-3">
                                <div>
                                    <p className="text-lg font-bold text-[#D84478]">{formatMoney(transfer.transferAmount)}</p>
                                    <p className="text-xs text-[#7A6A70]">
                                        {formatDateTime(transfer.transactionDate || transfer.createdAt)}
                                        {transfer.gateway ? ` · ${transfer.gateway}` : ""}
                                    </p>
                                </div>
                                <StatusBadge tone={meta.tone}>{meta.label}</StatusBadge>
                            </div>
                            <p className="break-words text-[#2B1B24]">{transfer.content || "Không có nội dung"}</p>
                            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 text-sm">
                                <dt className="text-[#7A6A70]">Mã tham chiếu</dt>
                                <dd className="min-w-0"><ReferenceCode value={transfer.referenceCode} /></dd>
                                <dt className="text-[#7A6A70]">Lý do</dt>
                                <dd className="min-w-0"><IssueCell transfer={transfer} /></dd>
                                <dt className="text-[#7A6A70]">Đơn liên quan</dt>
                                <dd className="min-w-0"><RelatedOrder transfer={transfer} /></dd>
                            </dl>
                            <div className="flex justify-end">
                                <TransferAction transfer={transfer} onResolve={onResolve} />
                            </div>
                        </li>
                    );
                })}
            </ul>

            <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[1100px] text-left text-sm">
                    <thead className="bg-[#FFF7FA] text-xs uppercase text-[#7A6A70]">
                        <tr>
                            <th className="px-4 py-4">Thời gian</th>
                            <th className="px-4 py-4">Số tiền</th>
                            <th className="px-4 py-4">Nội dung chuyển khoản</th>
                            <th className="px-4 py-4">Mã tham chiếu ngân hàng</th>
                            <th className="px-4 py-4">Lý do</th>
                            <th className="px-4 py-4">Đơn liên quan</th>
                            <th className="px-4 py-4">Trạng thái</th>
                            <th className="px-4 py-4 text-right">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F5E5EC] align-top">
                        {transfers.map((transfer) => {
                            const meta = statusMeta(transfer.status);
                            return (
                                <tr key={transfer._id} className="hover:bg-[#FFF9FB]">
                                    <td className="whitespace-nowrap px-4 py-4">
                                        <p>{formatDateTime(transfer.transactionDate || transfer.createdAt)}</p>
                                        <p className="mt-1 text-xs text-[#7A6A70]">
                                            {[transfer.gateway, transfer.accountNumber].filter(Boolean).join(" · ") || "--"}
                                        </p>
                                    </td>
                                    <td className="whitespace-nowrap px-4 py-4 font-bold text-[#D84478]">
                                        {formatMoney(transfer.transferAmount)}
                                    </td>
                                    <td className="px-4 py-4">
                                        <p className="max-w-[220px] break-words text-[#2B1B24]">{transfer.content || "--"}</p>
                                    </td>
                                    <td className="px-4 py-4">
                                        <ReferenceCode value={transfer.referenceCode} />
                                    </td>
                                    <td className="px-4 py-4">
                                        <div className="max-w-[220px]"><IssueCell transfer={transfer} /></div>
                                    </td>
                                    <td className="px-4 py-4"><RelatedOrder transfer={transfer} /></td>
                                    <td className="whitespace-nowrap px-4 py-4">
                                        <StatusBadge tone={meta.tone}>{meta.label}</StatusBadge>
                                    </td>
                                    <td className="px-4 py-4">
                                        <div className="flex justify-end">
                                            <TransferAction transfer={transfer} onResolve={onResolve} />
                                        </div>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </>
    );
}
