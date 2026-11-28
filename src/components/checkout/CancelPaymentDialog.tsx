"use client";

import { useId, useRef } from "react";
import { createPortal } from "react-dom";
import { useModalDialog } from "../../hooks/useModalDialog";

/** Hộp xác nhận "Huỷ thanh toán" ở trang mã QR: huỷ đơn chuyển khoản khi cửa hàng chưa nhận đồng nào. */
export default function CancelPaymentDialog({
    open,
    orderCode,
    submitting,
    error,
    onClose,
    onConfirm,
}: {
    open: boolean;
    orderCode: string;
    submitting: boolean;
    error: string;
    onClose: () => void;
    onConfirm: () => void;
}) {
    const dialogRef = useRef<HTMLDivElement>(null);
    const titleId = useId();
    const descriptionId = useId();
    const close = () => {
        if (!submitting) onClose();
    };
    useModalDialog(open, close, dialogRef);

    if (!open || typeof document === "undefined") return null;

    return createPortal(
        <div className="fixed inset-0 z-[1600] grid place-items-center bg-[#2B1B24]/40 p-4" onClick={close}>
            <div
                ref={dialogRef}
                role="alertdialog"
                aria-modal="true"
                aria-labelledby={titleId}
                aria-describedby={descriptionId}
                tabIndex={-1}
                onClick={(event) => event.stopPropagation()}
                className="w-full max-w-sm rounded-[24px] bg-white p-6 shadow-[0_28px_80px_rgba(43,27,36,0.25)] outline-none">
                <h2 id={titleId} className="text-lg font-bold text-[#2B1B24]">
                    Huỷ thanh toán đơn {orderCode}?
                </h2>
                <p id={descriptionId} className="mt-2 text-sm leading-6 text-[#5F5056]">
                    Đơn hàng sẽ bị huỷ và sản phẩm được trả lại kho. Nếu bạn đã chuyển khoản, đừng huỷ: hệ thống sẽ tự
                    xác nhận khi tiền về.
                </p>
                {error ? (
                    <p role="alert" className="mt-3 rounded-xl bg-[#FFF1F2] px-3 py-2 text-sm text-[#BE123C]">
                        {error}
                    </p>
                ) : null}
                <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                    <button
                        type="button"
                        onClick={close}
                        disabled={submitting}
                        data-autofocus
                        className="rounded-xl bg-[#B14063] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#9C3757] disabled:opacity-60">
                        Tiếp tục thanh toán
                    </button>
                    <button
                        type="button"
                        onClick={onConfirm}
                        disabled={submitting}
                        className="rounded-xl border border-[#EADDE2] px-4 py-2.5 text-sm font-semibold text-[#BE123C] hover:bg-[#FFF1F2] disabled:opacity-60">
                        {submitting ? "Đang huỷ..." : "Huỷ thanh toán"}
                    </button>
                </div>
            </div>
        </div>,
        document.body,
    );
}
