"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { useModalDialog } from "../../../hooks/useModalDialog";
import { getApiErrorInfo, getErrorMessage } from "../../../lib/errors";
import { adminPaymentService } from "../../../services/adminPaymentService";
import type { UnmatchedResolveAction, UnmatchedTransfer } from "../../../types/content";
import {
    ORDER_OR_PAYMENT_CODE_PATTERN,
    RESOLVE_ACTION_META,
    formatMoney,
    suggestOrderCode,
} from "./reconcile";

const inputClass =
    "w-full rounded-2xl border border-[#FFD4E1] bg-[#FFF7FA] px-4 text-sm text-[#2B1B24] outline-none placeholder:text-[#b59aa4] focus:border-[#F999B7]";

/**
 * Hộp "Xử lý tiền về": chỉ hiện các thao tác backend cho phép (`transfer.actions`).
 * Khoản đã đổi trạng thái giữa chừng (409 INVALID_TRANSFER_ACTION / BANK_TRANSFER_ALREADY_RESOLVED) thì báo và
 * để trang nạp lại danh sách.
 */
export default function ResolveTransferDialog({
    transfer,
    onClose,
    onResolved,
    onStale,
}: {
    transfer: UnmatchedTransfer | null;
    onClose: () => void;
    onResolved: () => Promise<void> | void;
    onStale: () => void;
}) {
    const [action, setAction] = useState<UnmatchedResolveAction | null>(null);
    const [orderCode, setOrderCode] = useState("");
    const [note, setNote] = useState("");
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const dialogRef = useRef<HTMLDivElement>(null);

    useModalDialog(Boolean(transfer), () => {
        if (!saving) onClose();
    }, dialogRef);

    useEffect(() => {
        if (!transfer) return;
        // Mặc định "Gắn vào đơn" nếu được phép (việc thường gặp nhất), không thì thao tác đầu tiên backend trả.
        setAction(transfer.actions.includes("MATCH") ? "MATCH" : transfer.actions[0] ?? null);
        setOrderCode(suggestOrderCode(transfer));
        setNote("");
        setError("");
    }, [transfer]);

    if (!transfer || typeof document === "undefined") return null;

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!action) return;
        const code = orderCode.trim().toUpperCase();
        if (action === "MATCH" && !ORDER_OR_PAYMENT_CODE_PATTERN.test(code)) {
            setError("Nhập mã đơn (DH001430) hoặc mã thanh toán (LB001430) cần gắn khoản tiền này.");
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
            const { code: errorCode } = getApiErrorInfo(requestError);
            if (errorCode === "INVALID_TRANSFER_ACTION" || errorCode === "BANK_TRANSFER_ALREADY_RESOLVED") {
                setError(
                    "Khoản tiền này vừa thay đổi trạng thái nên không còn áp dụng thao tác đã chọn. Danh sách đã được tải lại.",
                );
                onStale();
            } else {
                setError(getErrorMessage(requestError, "Không xử lý được khoản tiền này."));
            }
        } finally {
            setSaving(false);
        }
    };

    // Gắn vào body để khung cố định không lệch khi phần tử cha có transform (hiệu ứng của SiteMotion).
    return createPortal(
        <div className="fixed inset-0 z-[1600] flex items-center justify-center bg-[#2B1B24]/35 p-4">
            <div
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby="resolve-transfer-title"
                tabIndex={-1}
                className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-[#FFD4E1] bg-white p-6 shadow-[0_25px_60px_rgba(43,27,36,0.22)]">
                <h3 id="resolve-transfer-title" className="text-2xl font-semibold text-[#2B1B24]">
                    Xử lý tiền về
                </h3>
                <p className="mt-2 break-words text-sm text-[#7A6A70]">
                    <strong className="text-[#B14063]">{formatMoney(transfer.transferAmount)}</strong> ·{" "}
                    {transfer.content || "Không có nội dung"}
                </p>
                {transfer.issueLabel ? (
                    <p className="mt-1 text-sm text-[#5F5056]">Lý do: {transfer.issueLabel}</p>
                ) : null}
                <form className="mt-5 space-y-4" onSubmit={handleSubmit}>
                    <fieldset className="space-y-2">
                        <legend className="mb-1 text-sm font-semibold text-[#2B1B24]">Cách xử lý</legend>
                        {transfer.actions.map((value) => (
                            <label
                                key={value}
                                className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3 ${
                                    action === value ? "border-[#F999B7] bg-[#FFF7FA]" : "border-[#FFD4E1]"
                                }`}>
                                <input
                                    type="radio"
                                    name="resolve-action"
                                    className="mt-1 accent-[#D84478]"
                                    checked={action === value}
                                    onChange={() => {
                                        setAction(value);
                                        setError("");
                                    }}
                                />
                                <span>
                                    <span className="block text-sm font-semibold text-[#2B1B24]">
                                        {RESOLVE_ACTION_META[value].label}
                                    </span>
                                    <span className="block text-xs text-[#7A6A70]">{RESOLVE_ACTION_META[value].hint}</span>
                                </span>
                            </label>
                        ))}
                    </fieldset>
                    {action === "MATCH" ? (
                        <label className="block">
                            <span className="mb-1 block text-sm font-semibold text-[#2B1B24]">Gắn vào đơn</span>
                            <input
                                value={orderCode}
                                onChange={(event) => setOrderCode(event.target.value)}
                                className={`${inputClass} h-11 uppercase`}
                                placeholder="DH001430 hoặc LB001430"
                                autoComplete="off"
                                spellCheck={false}
                                maxLength={20}
                                data-autofocus
                            />
                            <span className="mt-1 block text-xs text-[#7A6A70]">
                                Nhận mã đơn (DH…) hoặc mã thanh toán (LB…) in trên mã QR; hai mã có cùng chữ số.
                            </span>
                        </label>
                    ) : null}
                    <label className="block">
                        <span className="mb-1 block text-sm font-semibold text-[#2B1B24]">Ghi chú</span>
                        <textarea
                            value={note}
                            onChange={(event) => setNote(event.target.value)}
                            rows={3}
                            maxLength={500}
                            className={`${inputClass} py-3`}
                            placeholder={
                                action === "REFUNDED"
                                    ? "Mã tham chiếu lệnh chuyển hoàn tiền, ngân hàng..."
                                    : "Lý do hoặc thông tin đối chiếu (không bắt buộc)"
                            }
                        />
                    </label>

                    {error ? (
                        <p role="alert" className="rounded-2xl border border-[#FFD4E1] bg-[#FFF7FA] px-4 py-3 text-sm text-[#B14063]">
                            {error}
                        </p>
                    ) : null}

                    <div className="flex justify-end gap-3 pt-2">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={saving}
                            className="rounded-xl border border-[#FFD4E1] px-4 py-2 text-sm font-semibold text-[#2B1B24] disabled:opacity-60">
                            Đóng
                        </button>
                        <button
                            type="submit"
                            disabled={saving || !action}
                            className="rounded-xl bg-[#B14063] px-5 py-2 text-sm font-semibold text-white hover:bg-[#9C3757] disabled:opacity-65">
                            {saving ? "Đang lưu..." : "Xác nhận"}
                        </button>
                    </div>
                </form>
            </div>
        </div>,
        document.body,
    );
}
