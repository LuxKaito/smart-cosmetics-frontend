"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

const REASON_MAX_LENGTH = 500;

interface OrderReasonDialogProps {
    open: boolean;
    title: string;
    description?: string;
    confirmLabel: string;
    // Nhân viên huỷ / từ chối: backend bắt buộc lý do. Khách tự huỷ: lý do không bắt buộc.
    reasonRequired: boolean;
    submitting?: boolean;
    // Lỗi từ API, hiện ngay trong hộp thoại.
    error?: string;
    /** Độ dài lý do (mặc định 0 – 500); lịch hẹn dùng 3 – 300 như backend. */
    minLength?: number;
    maxLength?: number;
    placeholder?: string;
    onClose: () => void;
    onSubmit: (reason: string) => void;
}

/** Hộp thoại xác nhận huỷ / từ chối đơn kèm ô nhập lý do: role="dialog", Esc để đóng, giữ tiêu điểm bên trong, khoá cuộn trang. */
export default function OrderReasonDialog({
    open,
    title,
    description,
    confirmLabel,
    reasonRequired,
    submitting = false,
    error = "",
    minLength = 0,
    maxLength = REASON_MAX_LENGTH,
    placeholder,
    onClose,
    onSubmit,
}: OrderReasonDialogProps) {
    const [reason, setReason] = useState("");
    const [validationError, setValidationError] = useState("");
    const dialogRef = useRef<HTMLDivElement>(null);
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const titleId = useId();
    const descriptionId = useId();
    const reasonId = useId();
    const errorId = useId();

    useEffect(() => {
        if (!open) return;
        setReason("");
        setValidationError("");
        const previousFocus = document.activeElement as HTMLElement | null;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        textareaRef.current?.focus();
        return () => {
            document.body.style.overflow = previousOverflow;
            previousFocus?.focus?.();
        };
    }, [open]);

    // Lỗi từ API về sau khi gửi (lúc gửi các ô bị khoá nên tiêu điểm đã rơi ra ngoài): đưa tiêu điểm về ô lý do.
    useEffect(() => {
        if (open && !submitting && error) textareaRef.current?.focus();
    }, [open, submitting, error]);

    // Nghe phím ở window (như MemoryDialog) để Esc và Tab vẫn chạy khi tiêu điểm đã rơi ra ngoài hộp thoại.
    useEffect(() => {
        if (!open) return;
        const onKey = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                event.stopPropagation();
                if (!submitting) onClose();
                return;
            }
            if (event.key !== "Tab" || !dialogRef.current) return;
            const focusable = Array.from(
                dialogRef.current.querySelectorAll<HTMLElement>("button:not([disabled]), textarea:not([disabled])"),
            );
            if (!focusable.length) {
                event.preventDefault();
                return;
            }
            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            const active = document.activeElement as HTMLElement | null;
            if (!active || !dialogRef.current.contains(active)) {
                event.preventDefault();
                (event.shiftKey ? last : first).focus();
            } else if (event.shiftKey && active === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && active === last) {
                event.preventDefault();
                first.focus();
            }
        };
        window.addEventListener("keydown", onKey, true);
        return () => window.removeEventListener("keydown", onKey, true);
    }, [open, submitting, onClose]);

    if (!open || typeof document === "undefined") return null;

    const close = () => {
        if (!submitting) onClose();
    };

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const trimmed = reason.trim();
        if (reasonRequired && !trimmed) {
            setValidationError("Vui lòng nhập lý do.");
            textareaRef.current?.focus();
            return;
        }
        if (trimmed && trimmed.length < minLength) {
            setValidationError(`Lý do cần ít nhất ${minLength} ký tự.`);
            textareaRef.current?.focus();
            return;
        }
        setValidationError("");
        onSubmit(trimmed);
    };

    const shownError = validationError || error;

    // Gắn vào body để khung cố định không lệch khi phần tử cha có transform (hiệu ứng của SiteMotion).
    return createPortal(
        <div
            className="fixed inset-0 z-[1600] grid place-items-center bg-[#2B1B24]/35 p-4"
            onClick={close}>
            <div
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                aria-describedby={description ? descriptionId : undefined}
                tabIndex={-1}
                onClick={(event) => event.stopPropagation()}
                className="w-full max-w-md rounded-[24px] bg-white shadow-[0_28px_80px_rgba(43,27,36,0.25)] outline-none">
                <form onSubmit={handleSubmit} noValidate>
                    <header className="flex items-start justify-between gap-3 border-b border-[#FFE3EC] px-5 py-4">
                        <div>
                            <h2 id={titleId} className="text-base font-bold text-[#2B1B24]">
                                {title}
                            </h2>
                            {description ? (
                                <p id={descriptionId} className="mt-1 text-sm leading-5 text-[#7A6A70]">
                                    {description}
                                </p>
                            ) : null}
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
                    <div className="px-5 py-4">
                        <label htmlFor={reasonId} className="text-sm font-semibold text-[#2B1B24]">
                            Lý do{reasonRequired ? <span className="text-[#E11D48]"> *</span> : " (không bắt buộc)"}
                        </label>
                        <textarea
                            id={reasonId}
                            ref={textareaRef}
                            value={reason}
                            onChange={(event) => {
                                setReason(event.target.value);
                                if (validationError) setValidationError("");
                            }}
                            maxLength={maxLength}
                            rows={4}
                            required={reasonRequired}
                            aria-required={reasonRequired}
                            aria-invalid={Boolean(validationError)}
                            aria-describedby={shownError ? errorId : undefined}
                            disabled={submitting}
                            className="mt-2 w-full resize-none rounded-xl border border-[#EADDE2] px-3 py-2 text-sm text-[#2B1B24] outline-none focus:border-[#F999B7] disabled:opacity-60"
                            placeholder={
                                placeholder ??
                                (reasonRequired ? "Nhập lý do để lưu vào lịch sử đơn hàng" : "Cho cửa hàng biết lý do (nếu muốn)")
                            }
                        />
                        <p className="mt-1 text-right text-xs text-[#7A6A70]">
                            {reason.length}/{maxLength}
                        </p>
                        {shownError ? (
                            <p id={errorId} role="alert" className="mt-2 rounded-xl bg-[#FFF1F2] px-3 py-2 text-sm text-[#BE123C]">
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
                            className="rounded-xl bg-[#BE123C] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
                            {submitting ? "Đang xử lý..." : confirmLabel}
                        </button>
                    </footer>
                </form>
            </div>
        </div>,
        document.body,
    );
}
