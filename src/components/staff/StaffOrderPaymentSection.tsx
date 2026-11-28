import type { ReactNode } from "react";
import CopyButton from "../ui/CopyButton";
import type { BankTransferStatus, PaymentRecordStatus, StaffOrderPayment } from "../../types/staff";

const money = (value?: number | null) => `${Number(value || 0).toLocaleString("vi-VN")}đ`;

const formatDateTime = (value?: string | null) => {
    if (!value) return "--";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString("vi-VN");
};

const RECORD_STATUS: Record<PaymentRecordStatus, { label: string; className: string }> = {
    PENDING: { label: "Chờ thanh toán", className: "bg-amber-50 text-amber-700 border-amber-200" },
    PAID: { label: "Đã thanh toán", className: "bg-emerald-50 text-emerald-700 border-emerald-200" },
    EXPIRED: { label: "Hết hạn", className: "bg-rose-50 text-rose-700 border-rose-200" },
    CANCELLED: { label: "Đã hủy", className: "bg-slate-50 text-slate-600 border-slate-200" },
};

const TRANSFER_STATUS: Record<BankTransferStatus, string> = {
    MATCHED: "Đã ghi vào đơn",
    UNMATCHED: "Chưa khớp",
    IGNORED: "Đã bỏ qua",
    RESOLVED: "Đã xử lý tay",
};

// Mã lý do của khoản tiền (BANK_TRANSFER_ISSUE_LABELS của backend, rút gọn cho ô nhỏ).
const TRANSFER_ISSUE: Record<string, string> = {
    UNDERPAID: "Chuyển thiếu",
    OVERPAID: "Chuyển thừa",
    ORDER_CANCELLED: "Về sau khi đơn huỷ",
    ORDER_EXPIRED: "Về sau khi hết hạn",
    ORDER_ALREADY_PAID: "Đơn đã trả đủ trước đó",
};

function Field({ label, children, className = "" }: { label: string; children: ReactNode; className?: string }) {
    return (
        <div className={`min-w-0 ${className}`}>
            <dt className="text-xs text-[#7A6A70]">{label}</dt>
            <dd className="mt-0.5 break-words font-semibold text-[#2B1B24]">{children}</dd>
        </div>
    );
}

/**
 * Khối thanh toán chuyển khoản ở chi tiết đơn của nhân viên: mã thanh toán in trên QR, số đã nhận / còn thiếu, hạn,
 * và từng khoản tiền SePay báo về (mã tham chiếu ngân hàng để đối chiếu sao kê, mã giao dịch bên SePay).
 */
export default function StaffOrderPaymentSection({ payment }: { payment: StaffOrderPayment }) {
    const status = RECORD_STATUS[payment.status] || { label: payment.status, className: "bg-slate-50 text-slate-600 border-slate-200" };
    const overpaid = payment.paidAmount - payment.amount;

    return (
        <section className="rounded-[20px] border border-[#FFE3EC] bg-white p-5 text-sm" aria-labelledby="staff-payment-heading">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 id="staff-payment-heading" className="text-lg font-bold">Thanh toán chuyển khoản</h2>
                <span className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold ${status.className}`}>
                    {status.label}
                </span>
            </div>

            {payment.transferContent ? (
                <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-[#FFD4E1] bg-[#FFF7FA] px-4 py-3">
                    <div className="min-w-0">
                        <p className="text-xs text-[#7A6A70]">Mã thanh toán (nội dung chuyển khoản)</p>
                        <p className="mt-0.5 font-mono text-lg font-bold tracking-wide text-[#B14063]">{payment.transferContent}</p>
                    </div>
                    <CopyButton value={payment.transferContent} label="mã thanh toán" />
                </div>
            ) : null}

            <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
                <Field label="Số tiền phải trả">{money(payment.amount)}</Field>
                <Field label="Đã nhận">
                    <span className={payment.paidAmount > 0 ? "text-emerald-700" : ""}>{money(payment.paidAmount)}</span>
                </Field>
                <Field label={overpaid > 0 ? "Chuyển thừa" : "Còn thiếu"}>
                    {overpaid > 0 ? (
                        <span className="text-amber-700">{money(overpaid)}</span>
                    ) : (
                        <span className={payment.remaining > 0 ? "text-[#B14063]" : ""}>{money(payment.remaining)}</span>
                    )}
                </Field>
                <Field label="Hạn thanh toán">{formatDateTime(payment.dueAt)}</Field>
            </dl>

            <h3 className="mt-5 text-sm font-bold text-[#2B1B24]">
                Khoản tiền đã nhận {payment.transfers.length ? `(${payment.transfers.length})` : ""}
            </h3>
            {payment.transfers.length ? (
                <ul className="mt-3 space-y-3">
                    {payment.transfers.map((transfer) => (
                        <li key={transfer.sepayId} className="rounded-2xl border border-[#F5E5EC] p-4">
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                                <p className="text-base font-bold text-[#D84478]">{money(transfer.amount)}</p>
                                <p className="text-xs text-[#5F5056]">
                                    {TRANSFER_STATUS[transfer.status] || transfer.status}
                                    {transfer.issue ? ` · ${TRANSFER_ISSUE[transfer.issue] || transfer.issue}` : ""}
                                </p>
                            </div>
                            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3">
                                <Field label="Mã tham chiếu ngân hàng" className="col-span-2 sm:col-span-1">
                                    {transfer.referenceCode ? (
                                        <span className="inline-flex items-center gap-2">
                                            <span className="break-all font-mono">{transfer.referenceCode}</span>
                                            <CopyButton value={transfer.referenceCode} label="mã tham chiếu ngân hàng" compact />
                                        </span>
                                    ) : (
                                        "--"
                                    )}
                                </Field>
                                <Field label="Mã bên cổng thanh toán" className="col-span-2 sm:col-span-1">
                                    <span className="inline-flex items-center gap-2">
                                        <span className="break-all font-mono">{transfer.sepayId}</span>
                                        <CopyButton value={transfer.sepayId} label="mã bên cổng thanh toán" compact />
                                    </span>
                                </Field>
                                <Field label="Ngân hàng">{transfer.gateway || "--"}</Field>
                                <Field label="Thời gian">{formatDateTime(transfer.transactionDate)}</Field>
                            </dl>
                        </li>
                    ))}
                </ul>
            ) : (
                <p className="mt-2 text-[#7A6A70]">Chưa nhận khoản tiền nào cho đơn này.</p>
            )}
        </section>
    );
}
