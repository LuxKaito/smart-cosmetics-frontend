"use client";

import { useId, useRef, useState, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useModalDialog } from "../../../hooks/useModalDialog";
import type { StaffAppointment } from "../../../types/booking";
import AppointmentDetails, { type DetailAction } from "./AppointmentDetails";

interface AppointmentDetailSheetProps {
    item: StaffAppointment | null;
    now: number;
    busy: boolean;
    related: StaffAppointment[];
    /** Đang mở hộp thoại con (đổi giờ, huỷ, xác nhận): tạm tắt bẫy tiêu điểm / Esc của sheet để hai hộp không giành nhau. */
    suspended: boolean;
    onSelect: (code: string) => void;
    onAction: (action: DetailAction, item: StaffAppointment) => void;
    onClose: () => void;
}

const DRAG_CLOSE_PX = 90;

/**
 * Bottom sheet chi tiết lịch (màn hình < 1024px): role="dialog", giữ tiêu điểm bên trong, Esc / nút đóng / chạm nền /
 * kéo thanh nắm xuống để đóng. z-40: dưới hộp xác nhận (z-50) và hộp đổi giờ / huỷ (z-[1600]).
 */
export default function AppointmentDetailSheet({
    item,
    now,
    busy,
    related,
    suspended,
    onSelect,
    onAction,
    onClose,
}: AppointmentDetailSheetProps) {
    const open = Boolean(item);
    const ref = useRef<HTMLDivElement>(null);
    const titleId = useId();
    const [drag, setDrag] = useState<{ startY: number; offset: number } | null>(null);

    useModalDialog(open && !suspended, onClose, ref);

    if (!item || typeof document === "undefined") return null;

    const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        setDrag({ startY: event.clientY, offset: 0 });
    };
    const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
        if (drag) setDrag({ ...drag, offset: Math.max(0, event.clientY - drag.startY) });
    };
    const onPointerUp = () => {
        if (drag && drag.offset > DRAG_CLOSE_PX) onClose();
        setDrag(null);
    };

    return createPortal(
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-[#2B1B24]/35" onClick={onClose}>
            <div
                ref={ref}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                tabIndex={-1}
                onClick={(event) => event.stopPropagation()}
                style={drag ? { transform: `translateY(${drag.offset}px)` } : undefined}
                className="flex max-h-[85vh] w-full max-w-xl flex-col rounded-t-[22px] bg-white shadow-[0_-18px_48px_rgba(43,27,36,0.22)] outline-none">
                <div className="flex items-center justify-between gap-2 px-4 pt-2">
                    <span className="w-9" />
                    <div
                        role="presentation"
                        onPointerDown={onPointerDown}
                        onPointerMove={onPointerMove}
                        onPointerUp={onPointerUp}
                        onPointerCancel={() => setDrag(null)}
                        className="flex h-6 flex-1 cursor-grab touch-none items-center justify-center">
                        <span className="h-1.5 w-12 rounded-full bg-[#EADDE2]" />
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Đóng chi tiết"
                        className="grid h-9 w-9 place-items-center rounded-full text-[#6E5D65] outline-none hover:bg-[#FFF0F5] focus-visible:ring-2 focus-visible:ring-[#B14063]">
                        <X size={20} aria-hidden="true" />
                    </button>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-1">
                    <AppointmentDetails
                        item={item}
                        now={now}
                        busy={busy}
                        related={related}
                        onSelect={onSelect}
                        onAction={onAction}
                        titleId={titleId}
                    />
                </div>
            </div>
        </div>,
        document.body,
    );
}
