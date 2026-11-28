"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useModalDialog } from "../../hooks/useModalDialog";

// Giới hạn như MarkRefundedDto của backend (REFUND_REFERENCE_MIN/MAX, REFUND_NOTE_MAX).
const REFERENCE_MIN = 3;
const REFERENCE_MAX = 64;
const NOTE_MAX = 500;

/**
 * Hộp "Đã hoàn tiền" (PATCH /staff/orders/:id/mark-refunded): nhân viên nhập mã tham chiếu lệnh chuyển trả khách
 * (3 – 64 ký tự, in trên biên lai chuyển khoản của ngân hàng) và ghi chú.
 */
export default function StaffMarkRefundedDialog({
    open,
    orderCode,
    refundAmountText,
    submitting,
    error,
    onClose,
    onSubmit,
}: {
    open: boolean;
    orderCode: string;
    // Ví dụ "120.000đ": số cần hoàn, hiện trong mô tả nếu biết.
    refundAmountText?: string;
    submitting: boolean;
    error: string;
    onClose: () => void;
    onSubmit: (payload: { bankReference: string; note?: string }) => void;
}) {
    const [reference, setReference] = useState("");
    const [note, setNote] = useState("");
    const [validationError, setValidationError] = useState("");
    const dialogRef = useRef<HTMLDivElement>(null);
    const referenceRef = useRef<HTMLInputElement>(null);
    const titleId = useId();
    const referenceId = useId();
    const noteId = useId();
    const errorId = useId();

    const close = () => {
        if (!submitting) onClose();
    };
    useModalDialog(open, close, dialogRef);

    useEffect(() => {
        if (!open) return;
        setReference("");
        setNote("");
        setValidationError("");
    }, [open]);

    if (!open || typeof document === "undefined") return null;

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const bankReference = reference.trim();
        if (bankReference.length < REFERENCE_MIN || bankReference.length > REFERENCE_MAX) {
            setValidationError(`Mã tham chiếu cần từ ${REFERENCE_MIN} đến ${REFERENCE_MAX} ký tự.`);
            referenceRef.current?.focus();
            return;
        }
        setValidationError("");
        onSubmit({ bankReference, note: note.trim() || undefined });
    };

    const shownError = validationError || error;

    return createPortal(
        <div className="fixed inset-0 z-[1600] grid place-items-center bg-[#2B1B24]/35 p-4" onClick={close}>
            <div
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                tabIndex={-1}
                onClick={(event) => event.stopPropagation()}
                className="w-full max-w-md rounded-[24px] bg-white shadow-[0_28px_80px_rgba(43,27,36,0.25)] outline-none">
                <form onSubmit={handleSubmit} noValidate>
                    <header className="flex items-start justify-between gap-3 border-b border-[#FFE3EC] px-5 py-4">
                        <div>
                            <h2 id={titleId} className="text-base font-bold text-[#2B1B24]">
                                Ghi nhận đã hoàn tiền · {orderCode}
                            </h2>
                            <p className="mt-1 text-sm leading-5 text-[#7A6A70]">
                                Chỉ bấm sau khi đã chuyển trả{refundAmountText ? ` ${refundAmountText}` : ""} cho khách.
                                Mã tham chiếu và ghi chú được lưu vào lịch sử đơn; khách thấy mã tham chiếu.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={close}
                            disabled={submitting}
                            className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-[#7A6A70] hover:bg-[#FFF0F5] disabled:opacity-60"
                            aria-label="Đóng">
                            <X className="h-5 w-5" />
                        </button>
                    </header>
                    <div className="space-y-4 px-5 py-4">
                        <div>
                            <label htmlFor={referenceId} className="text-sm font-semibold text-[#2B1B24]">
                                Mã tham chiếu lệnh chuyển <span className="text-[#E11D48]">*</span>
                            </label>
                            <input
                                id={referenceId}
                                ref={referenceRef}
                                value={reference}
                                onChange={(event) => {
                                    setReference(event.target.value);
                                    if (validationError) setValidationError("");
                                }}
                                minLength={REFERENCE_MIN}
                                maxLength={REFERENCE_MAX}
                                required
                                aria-required
                                aria-invalid={Boolean(validationError)}
                                aria-describedby={shownError ? errorId : undefined}
                                disabled={submitting}
                                autoComplete="off"
                                spellCheck={false}
                                data-autofocus
                                className="mt-2 h-11 w-full rounded-xl border border-[#EADDE2] px-3 font-mono text-sm text-[#2B1B24] outline-none focus:border-[#F999B7] disabled:opacity-60"
                                placeholder="Ví dụ: FT26333123456789"
                            />
                            <p className="mt-1 text-xs text-[#7A6A70]">Lấy trên biên lai hoặc sao kê của lệnh chuyển trả khách.</p>
                        </div>
                        <div>
                            <label htmlFor={noteId} className="text-sm font-semibold text-[#2B1B24]">
                                Ghi chú (không bắt buộc)
                            </label>
                            <textarea
                                id={noteId}
                                value={note}
                                onChange={(event) => setNote(event.target.value)}
                                maxLength={NOTE_MAX}
                                rows={3}
                                disabled={submitting}
                                className="mt-2 w-full resize-none rounded-xl border border-[#EADDE2] px-3 py-2 text-sm text-[#2B1B24] outline-none focus:border-[#F999B7] disabled:opacity-60"
                                placeholder="Ngân hàng, tài khoản nhận, người duyệt..."
                            />
                            <p className="mt-1 text-right text-xs text-[#7A6A70]">
                                {note.length}/{NOTE_MAX}
                            </p>
                        </div>
                        {shownError ? (
                            <p id={errorId} role="alert" className="rounded-xl bg-[#FFF1F2] px-3 py-2 text-sm text-[#BE123C]">
                                {shownError}
                            </p>
                        ) : null}
                    </div>
                    <footer className="flex justify-end gap-3 border-t border-[#FFE3EC] px-5 py-4">
                        <button
                            type="button"
                            onClick={close}
                            disabled={submitting}
                            className="rounded-xl border border-[#EADDE2] px-4 py-2 text-sm font-semibold text-[#2B1B24] disabled:opacity-60">
                            Quay lại
                        </button>
                        <button
                            type="submit"
                            disabled={submitting}
                            className="rounded-xl bg-[#168A42] px-4 py-2 text-sm font-semibold text-white hover:bg-[#127436] disabled:opacity-60">
                            {submitting ? "Đang lưu..." : "Xác nhận đã hoàn tiền"}
                        </button>
                    </footer>
                </form>
            </div>
        </div>,
        document.body,
    );
}
