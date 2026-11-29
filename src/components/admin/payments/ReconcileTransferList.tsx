"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { CheckCircle2, ExternalLink } from "lucide-react";
import StatusBadge from "../StatusBadge";
import IconActionButton, { RowActions } from "../ui/IconActionButton";
import { CELL_SUB, ROW, TD, TH } from "../ui/ListTable";
import CopyButton from "../../ui/CopyButton";
import OrderStatusBadge from "../../orders/OrderStatusBadge";
import type { UnmatchedTransfer } from "../../../types/content";
import { TRANSFER_STATUS_META, formatDateTime, formatMoney, staffOrderHref } from "./reconcile";

type ListProps = {
    id?: string;
    transfers: UnmatchedTransfer[];
    loading: boolean;
    busy?: boolean;
    emptyText: string;
    onResolve: (transfer: UnmatchedTransfer) => void;
    /** Phân trang, dưới bảng / thẻ. */
    footer?: ReactNode;
};

const statusMeta = (status: string) => TRANSFER_STATUS_META[status] || { label: status, tone: "gray" as const };

/** Thẻ điện thoại: "Mở đơn" khi khoản được hoàn ở đơn, còn lại nút "Xử lý" bật theo `canResolve` của backend. */
function TransferAction({ transfer, onResolve }: { transfer: UnmatchedTransfer; onResolve: ListProps["onResolve"] }) {
    if (transfer.refundAtOrder && transfer.orderCode) {
        return (
            <Link
                href={staffOrderHref(transfer.orderCode)}
                className="inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-xl bg-[#FFF0DF] px-3 text-sm font-semibold text-[#B45309] outline-none hover:bg-[#FFE4C4] focus-visible:ring-2 focus-visible:ring-[#B45309]"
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
            className="inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-xl bg-[#E8F9EE] px-3 text-sm font-semibold text-[#168A42] outline-none hover:bg-[#D3F3DF] focus-visible:ring-2 focus-visible:ring-[#15803D] disabled:cursor-not-allowed disabled:bg-[#F3F4F6] disabled:text-[#9CA3AF]">
            <CheckCircle2 size={15} aria-hidden="true" /> Xử lý
        </button>
    );
}

/** Cột thao tác của bảng: chỉ biểu tượng, nhãn ở tooltip; nút khoá kèm lý do. */
function TransferIconAction({ transfer, onResolve }: { transfer: UnmatchedTransfer; onResolve: ListProps["onResolve"] }) {
    if (transfer.refundAtOrder && transfer.orderCode) {
        return (
            <IconActionButton
                label={`Mở đơn ${transfer.orderCode} để hoàn tiền`}
                icon={ExternalLink}
                href={staffOrderHref(transfer.orderCode)}
            />
        );
    }
    return (
        <IconActionButton
            label="Xử lý khoản tiền"
            icon={CheckCircle2}
            tone="success"
            onClick={() => onResolve(transfer)}
            disabled={!transfer.canResolve}
            disabledReason="Khoản này không cần thao tác"
        />
    );
}

/** Mã đơn đã gắn (link sang trang đơn của nhân viên) kèm trạng thái đơn; chưa gắn thì hiện mã đọc được trong nội dung. */
function RelatedOrder({ transfer }: { transfer: UnmatchedTransfer }) {
    if (transfer.orderCode) {
        return (
            <div className="flex min-w-0 flex-col items-start gap-1">
                <Link
                    href={staffOrderHref(transfer.orderCode)}
                    className="rounded font-semibold text-[#B14063] underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-[#F06C98]">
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
        return <span className="text-xs text-[#6B5A62]">Mã trong nội dung: {transfer.code}</span>;
    }
    return <span className="text-[#6B5A62]">--</span>;
}

function ReferenceCode({ value }: { value?: string }) {
    if (!value) return <span className="text-xs text-[#6B5A62]">Không có mã tham chiếu</span>;
    return (
        <span className="inline-flex min-w-0 max-w-full items-center gap-1.5">
            <span className="truncate font-mono text-xs text-[#2B1B24]" title={value}>
                {value}
            </span>
            <CopyButton value={value} label="mã tham chiếu ngân hàng" compact />
        </span>
    );
}

function IssueCell({ transfer }: { transfer: UnmatchedTransfer }) {
    return (
        <div className="min-w-0 space-y-1">
            <p className="break-words">{transfer.issueLabel || "--"}</p>
            {transfer.excessAmount ? (
                <p className="text-xs text-[#B14063]">Thừa {formatMoney(transfer.excessAmount)}</p>
            ) : null}
            {transfer.resolvedNote ? (
                <p className="line-clamp-2 break-words text-xs text-[#6B5A62]" title={transfer.resolvedNote}>
                    Ghi chú: {transfer.resolvedNote}
                </p>
            ) : null}
        </div>
    );
}

const COLUMNS = ["14%", "11%", "24%", "17%", "14%", "11%", 64];

export default function ReconcileTransferList({ id, transfers, loading, busy = false, emptyText, onResolve, footer }: ListProps) {
    const empty = loading || !transfers.length;

    return (
        <section
            id={id}
            aria-label="Khoản tiền SePay báo về"
            aria-busy={busy}
            className="overflow-hidden rounded-2xl border border-[#F3E3EA] bg-white shadow-[0_8px_24px_rgba(43,27,36,0.04)]">
            {empty ? (
                <p className="px-5 py-12 text-center text-sm text-[#6B5A62]">{loading ? "Đang tải danh sách tiền về..." : emptyText}</p>
            ) : (
                <>
                    {/* Điện thoại: mỗi khoản một thẻ; từ md: bảng vừa khung (từ 1024px không cuộn ngang). */}
                    <ul className="divide-y divide-[#F5E5EC] md:hidden">
                        {transfers.map((transfer) => {
                            const meta = statusMeta(transfer.status);
                            return (
                                <li key={transfer._id} className="space-y-3 p-4 text-sm">
                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <p className="text-lg font-bold text-[#B14063]">{formatMoney(transfer.transferAmount)}</p>
                                            <p className="text-xs text-[#6B5A62]">
                                                {formatDateTime(transfer.transactionDate || transfer.createdAt)}
                                                {transfer.gateway ? ` · ${transfer.gateway}` : ""}
                                            </p>
                                        </div>
                                        <StatusBadge tone={meta.tone}>{meta.label}</StatusBadge>
                                    </div>
                                    <p className="break-words text-[#2B1B24]">{transfer.content || "Không có nội dung"}</p>
                                    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 text-sm">
                                        <dt className="text-[#6B5A62]">Mã tham chiếu</dt>
                                        <dd className="min-w-0">
                                            <ReferenceCode value={transfer.referenceCode} />
                                        </dd>
                                        <dt className="text-[#6B5A62]">Lý do</dt>
                                        <dd className="min-w-0">
                                            <IssueCell transfer={transfer} />
                                        </dd>
                                        <dt className="text-[#6B5A62]">Đơn liên quan</dt>
                                        <dd className="min-w-0">
                                            <RelatedOrder transfer={transfer} />
                                        </dd>
                                    </dl>
                                    <div className="flex justify-end">
                                        <TransferAction transfer={transfer} onResolve={onResolve} />
                                    </div>
                                </li>
                            );
                        })}
                    </ul>

                    <div className="hidden overflow-x-auto md:block">
                        <table className="w-full min-w-[820px] table-fixed text-left text-sm lg:min-w-0">
                            <colgroup>
                                {COLUMNS.map((width, index) => (
                                    <col key={index} style={{ width: typeof width === "number" ? `${width}px` : width }} />
                                ))}
                            </colgroup>
                            <thead className="bg-[#FFF7FA] text-xs uppercase tracking-wide text-[#6B5A62]">
                                <tr>
                                    <th className={TH}>Thời gian</th>
                                    <th className={`${TH} text-right`}>Số tiền</th>
                                    <th className={TH}>Nội dung · mã tham chiếu</th>
                                    <th className={TH}>Lý do</th>
                                    <th className={TH}>Đơn liên quan</th>
                                    <th className={TH}>Trạng thái</th>
                                    <th className={`${TH} text-right`}>
                                        <span className="sr-only">Thao tác</span>
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#F5E5EC]">
                                {transfers.map((transfer) => {
                                    const meta = statusMeta(transfer.status);
                                    const source = [transfer.gateway, transfer.accountNumber].filter(Boolean).join(" · ");
                                    return (
                                        <tr key={transfer._id} className={`${ROW} [&>td]:align-top`}>
                                            <td className={TD}>
                                                <span className="block text-[#2B1B24]">
                                                    {formatDateTime(transfer.transactionDate || transfer.createdAt)}
                                                </span>
                                                <span className={CELL_SUB} title={source || undefined}>
                                                    {source || "--"}
                                                </span>
                                            </td>
                                            <td className={`${TD} text-right font-bold tabular-nums text-[#B14063]`}>
                                                {formatMoney(transfer.transferAmount)}
                                            </td>
                                            <td className={TD}>
                                                <p className="line-clamp-2 break-words text-[#2B1B24]" title={transfer.content || undefined}>
                                                    {transfer.content || "Không có nội dung"}
                                                </p>
                                                <div className="mt-1">
                                                    <ReferenceCode value={transfer.referenceCode} />
                                                </div>
                                            </td>
                                            <td className={TD}>
                                                <IssueCell transfer={transfer} />
                                            </td>
                                            <td className={TD}>
                                                <RelatedOrder transfer={transfer} />
                                            </td>
                                            <td className={TD}>
                                                <StatusBadge tone={meta.tone}>{meta.label}</StatusBadge>
                                            </td>
                                            <td className={TD}>
                                                <RowActions>
                                                    <TransferIconAction transfer={transfer} onResolve={onResolve} />
                                                </RowActions>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </>
            )}
            {footer}
        </section>
    );
}
