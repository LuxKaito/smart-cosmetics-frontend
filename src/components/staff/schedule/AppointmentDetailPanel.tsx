"use client";

import { useEffect, useId, useRef } from "react";
import { MousePointerClick, X } from "lucide-react";
import type { StaffAppointment } from "../../../types/booking";
import AppointmentDetails, { type DetailAction } from "./AppointmentDetails";

interface AppointmentDetailPanelProps {
    item: StaffAppointment | null;
    now: number;
    busy: boolean;
    related: StaffAppointment[];
    onSelect: (code: string) => void;
    onAction: (action: DetailAction, item: StaffAppointment) => void;
    onClose: () => void;
}

/**
 * Panel chi tiết bên phải lưới (màn hình ≥ 1024px). Chưa chọn lịch thì hiện hướng dẫn. Có `sticky`, nhưng `html`/`body`
 * toàn site đang `overflow-x: hidden` nên chưa dính thật; lưới cuộn trong khung riêng nên trang hầu như không cuộn.
 */
export default function AppointmentDetailPanel({ item, now, busy, related, onSelect, onAction, onClose }: AppointmentDetailPanelProps) {
    const titleId = useId();
    const ref = useRef<HTMLElement>(null);

    // Chọn lịch khác: đọc lại từ đầu panel.
    useEffect(() => {
        if (item) ref.current?.scrollTo({ top: 0 });
    }, [item?.code]); // eslint-disable-line react-hooks/exhaustive-deps

    return (
        <aside
            ref={ref}
            aria-labelledby={item ? titleId : undefined}
            aria-label={item ? undefined : "Chi tiết lịch hẹn"}
            aria-live="polite"
            className="sticky top-[88px] max-h-[calc(100vh-104px)] overflow-y-auto rounded-[14px] border border-[#F3DCE4] bg-white p-4">
            {item ? (
                <>
                    <div className="float-right -mr-1 -mt-1 ml-2">
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label="Đóng chi tiết"
                            className="grid h-8 w-8 place-items-center rounded-full text-[#6E5D65] outline-none hover:bg-[#FFF0F5] focus-visible:ring-2 focus-visible:ring-[#B14063]">
                            <X size={18} aria-hidden="true" />
                        </button>
                    </div>
                    <AppointmentDetails
                        item={item}
                        now={now}
                        busy={busy}
                        related={related}
                        onSelect={onSelect}
                        onAction={onAction}
                        titleId={titleId}
                    />
                </>
            ) : (
                <div className="py-8 text-center text-sm text-[#6E5D65]">
                    <MousePointerClick className="mx-auto mb-3 h-8 w-8 text-[#F2A6BF]" aria-hidden="true" />
                    <p className="font-semibold text-[#2B1B24]">Chọn một ô trên lịch</p>
                    <p className="mt-1">Bấm vào lịch để xem chi tiết và thao tác, hoặc bấm ô trống để đặt hộ khách.</p>
                </div>
            )}
        </aside>
    );
}
