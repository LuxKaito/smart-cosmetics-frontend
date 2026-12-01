"use client";

import { useId, useRef, type ReactNode } from "react";
import { useModalDialog } from "../../hooks/useModalDialog";

interface ConfirmDialogProps {
    open: boolean;
    title: string;
    description?: string;
    confirmLabel?: string;
    cancelLabel?: string;
    danger?: boolean;
    isLoading?: boolean;
    extraContent?: ReactNode;
    /**
     * Giữ tiêu điểm trong hộp (Tab xoay vòng), Esc để đóng, trả tiêu điểm về chỗ cũ khi đóng (`useModalDialog`). Mở trên
     * một hộp thoại khác (form quản trị) thì nên bật: hộp mở sau cùng mới nhận Esc / Tab, hộp bên dưới không bị đóng theo.
     */
    trapFocus?: boolean;
    onConfirm: () => void;
    onClose: () => void;
}

export default function ConfirmDialog({
    open,
    title,
    description,
    confirmLabel = "Xác nhận",
    cancelLabel = "Hủy",
    danger = false,
    isLoading = false,
    extraContent,
    trapFocus = false,
    onConfirm,
    onClose,
}: ConfirmDialogProps) {
    const dialogRef = useRef<HTMLDivElement>(null);
    const titleId = useId();
    const descriptionId = useId();
    useModalDialog(open && trapFocus, () => {
        if (!isLoading) onClose();
    }, dialogRef);

    if (!open) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2B1B24]/35 p-4">
            <div
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                aria-describedby={description ? descriptionId : undefined}
                tabIndex={-1}
                className="w-full max-w-md rounded-3xl border border-[#FFD4E1] bg-white p-6 shadow-[0_24px_52px_rgba(43,27,36,0.22)] outline-none">
                <h3 id={titleId} className="text-xl font-semibold text-[#2B1B24]">{title}</h3>
                {description ? (
                    <p id={descriptionId} className="mt-2 text-sm leading-6 text-[#7A6A70]">
                        {description}
                    </p>
                ) : null}
                {extraContent ? <div className="mt-4">{extraContent}</div> : null}

                <div className="mt-6 flex justify-end gap-3">
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={isLoading}
                        className="rounded-xl border border-[#FFD4E1] px-4 py-2 text-sm font-semibold text-[#2B1B24] outline-none focus-visible:ring-2 focus-visible:ring-[#F06C98] disabled:cursor-not-allowed disabled:opacity-60">
                        {cancelLabel}
                    </button>
                    <button
                        type="button"
                        onClick={onConfirm}
                        disabled={isLoading}
                        className={`rounded-xl px-4 py-2 text-sm font-semibold text-white outline-none focus-visible:ring-2 focus-visible:ring-[#B14063] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-65 ${
                            danger
                                ? "bg-[#f27098] hover:bg-[#e85b89]"
                                : "bg-[#F999B7] hover:bg-[#f784a8]"
                        }`}>
                        {isLoading ? "Đang xử lý..." : confirmLabel}
                    </button>
                </div>
            </div>
        </div>
    );
}
