"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useShopInfo } from "../../hooks/useShopInfo";
import { useModalDialog } from "../../hooks/useModalDialog";
import {
    appointmentWhen,
    longDateLabel,
    shiftDate,
    vietnamToday,
    vnDateOf,
    vnTimeOf,
} from "../../lib/bookingTime";
import {
    APPOINTMENT_REASON_MAX,
    APPOINTMENT_REASON_MIN,
    type Appointment,
    type BookingSlot,
} from "../../types/booking";
import BookingDatePicker from "./BookingDatePicker";
import BookingSlotGrid from "./BookingSlotGrid";

interface RescheduleDialogProps {
    appointment: Appointment | null;
    /** Nhân viên đổi giờ: bắt buộc lý do 3 – 300 ký tự. Khách đổi giờ: không có ô lý do. */
    requireReason?: boolean;
    submitting?: boolean;
    /** Lỗi từ API (đã dịch sang tiếng Việt). */
    error?: string;
    onClose: () => void;
    onSubmit: (startsAt: string, reason?: string) => void;
}

/**
 * Đổi giờ một lịch hẹn: dùng lại dải ngày và lưới giờ của trang đặt lịch (/appointments/new).
 * Giữ nguyên mã lịch; backend kiểm như đặt mới.
 */
export default function RescheduleDialog({
    appointment,
    requireReason = false,
    submitting = false,
    error = "",
    onClose,
    onSubmit,
}: RescheduleDialogProps) {
    const open = Boolean(appointment);
    const dialogRef = useRef<HTMLDivElement>(null);
    const titleId = useId();
    const reasonId = useId();
    const { data: shopInfo, isError: shopError } = useShopInfo();
    const today = vietnamToday();
    const maxDaysAhead = shopInfo?.booking.maxDaysAhead ?? 0;
    const maxDate = maxDaysAhead ? shiftDate(today, maxDaysAhead) : today;

    const [date, setDate] = useState("");
    const [slot, setSlot] = useState<BookingSlot | null>(null);
    const [reason, setReason] = useState("");
    const [localError, setLocalError] = useState("");

    useEffect(() => {
        if (!appointment) return;
        const current = vnDateOf(appointment.startsAt);
        setDate(current && current >= today ? current : today);
        setSlot(null);
        setReason("");
        setLocalError("");
    }, [appointment, today]);

    useModalDialog(open, () => {
        if (!submitting) onClose();
    }, dialogRef);

    if (!appointment || typeof document === "undefined") return null;

    const submit = () => {
        if (!slot) {
            setLocalError("Chọn giờ mới cho lịch hẹn.");
            return;
        }
        if (slot.startsAt === appointment.startsAt) {
            setLocalError("Giờ mới đang trùng giờ cũ. Hãy chọn giờ khác.");
            return;
        }
        const trimmed = reason.trim();
        if (requireReason && trimmed.length < APPOINTMENT_REASON_MIN) {
            setLocalError(`Nhập lý do đổi giờ (ít nhất ${APPOINTMENT_REASON_MIN} ký tự).`);
            return;
        }
        setLocalError("");
        onSubmit(slot.startsAt, requireReason ? trimmed : undefined);
    };

    const shownError = localError || error;

    return createPortal(
        <div
            className="fixed inset-0 z-[1600] flex items-end justify-center bg-[#2B1B24]/40 sm:items-center sm:p-4"
            onClick={() => {
                if (!submitting) onClose();
            }}>
            <div
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                tabIndex={-1}
                onClick={(event) => event.stopPropagation()}
                className="flex max-h-[92vh] w-full max-w-2xl flex-col rounded-t-[24px] bg-white shadow-[0_28px_80px_rgba(43,27,36,0.25)] outline-none sm:rounded-[24px]">
                <header className="flex items-start justify-between gap-3 border-b border-[#FFE3EC] px-5 py-4">
                    <div className="min-w-0">
                        <h2 id={titleId} className="text-base font-bold text-[#2B1B24]">
                            Đổi giờ lịch {appointment.code}
                        </h2>
                        <p className="mt-1 text-sm text-[#7A6A70]">
                            {appointment.serviceName} · Giờ cũ: {appointmentWhen(appointment.startsAt, appointment.endsAt)}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={submitting}
                        aria-label="Đóng"
                        className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-[#7A6A70] outline-none hover:bg-[#FFF0F5] focus-visible:ring-2 focus-visible:ring-[#F06C98] disabled:opacity-60">
                        <X className="h-5 w-5" aria-hidden="true" />
                    </button>
                </header>

                <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4">
                    {shopError ? (
                        <p className="rounded-xl bg-[#FFF1F2] px-4 py-3 text-sm text-[#BE123C]">
                            Chưa tải được cài đặt lịch của cửa hàng. Bạn đóng hộp thoại và thử lại sau nhé.
                        </p>
                    ) : !maxDaysAhead ? (
                        <div className="h-20 rounded-2xl bg-[#FBF1F5] motion-safe:animate-pulse" aria-busy="true" />
                    ) : (
                        <>
                            <div>
                                <p className="mb-2 text-sm font-bold text-[#2B1B24]">Chọn ngày mới</p>
                                <BookingDatePicker
                                    value={date}
                                    onChange={(next) => {
                                        setDate(next);
                                        setSlot(null);
                                    }}
                                    today={today}
                                    maxDate={maxDate}
                                    variant="strip"
                                />
                            </div>
                            <div>
                                <p className="mb-2 text-sm font-bold text-[#2B1B24]">
                                    Chọn giờ · <span className="font-normal text-[#7A6A70]">{longDateLabel(date, today)}</span>
                                </p>
                                {date ? (
                                    <BookingSlotGrid
                                        service={appointment.serviceCode}
                                        date={date}
                                        today={today}
                                        maxDate={maxDate}
                                        selected={slot?.startsAt}
                                        onSelect={(next) => {
                                            setSlot(next);
                                            setLocalError("");
                                        }}
                                        onPickDate={(next) => {
                                            setDate(next);
                                            setSlot(null);
                                        }}
                                    />
                                ) : null}
                            </div>
                        </>
                    )}

                    {requireReason ? (
                        <div>
                            <label htmlFor={reasonId} className="text-sm font-bold text-[#2B1B24]">
                                Lý do đổi giờ <span className="text-[#E11D48]">*</span>
                            </label>
                            <textarea
                                id={reasonId}
                                value={reason}
                                onChange={(event) => setReason(event.target.value)}
                                maxLength={APPOINTMENT_REASON_MAX}
                                rows={2}
                                disabled={submitting}
                                placeholder="Ví dụ: chuyên viên bận đột xuất, đã gọi báo khách"
                                className="mt-2 w-full resize-none rounded-xl border border-[#EADDE2] px-3 py-2 text-sm outline-none focus:border-[#F999B7] focus-visible:ring-2 focus-visible:ring-[#FFD4E1]"
                            />
                            <p className="text-right text-xs text-[#7A6A70]">
                                {reason.length}/{APPOINTMENT_REASON_MAX}
                            </p>
                        </div>
                    ) : null}

                    {shownError ? (
                        <p role="alert" className="rounded-xl bg-[#FFF1F2] px-4 py-3 text-sm text-[#BE123C]">
                            {shownError}
                        </p>
                    ) : null}
                </div>

                <footer className="flex flex-wrap items-center justify-end gap-3 border-t border-[#FFE3EC] px-5 py-4 pb-[max(16px,env(safe-area-inset-bottom))]">
                    <p className="mr-auto text-sm text-[#7A6A70]">
                        {slot ? (
                            <>
                                Giờ mới: <strong className="text-[#2B1B24]">{vnTimeOf(slot.startsAt)}</strong>,{" "}
                                {longDateLabel(vnDateOf(slot.startsAt), today)}
                            </>
                        ) : (
                            "Chưa chọn giờ mới"
                        )}
                    </p>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={submitting}
                        className="h-11 rounded-xl border border-[#EADDE2] px-4 text-sm font-semibold text-[#2B1B24] outline-none focus-visible:ring-2 focus-visible:ring-[#F06C98] disabled:opacity-60">
                        Quay lại
                    </button>
                    <button
                        type="button"
                        onClick={submit}
                        disabled={submitting || !slot}
                        aria-busy={submitting}
                        className="h-11 rounded-xl bg-[#F06C98] px-5 text-sm font-bold text-white outline-none hover:bg-[#D84478] focus-visible:ring-2 focus-visible:ring-[#F06C98] focus-visible:ring-offset-2 disabled:bg-[#E6C9D3]">
                        {submitting ? "Đang đổi giờ…" : "Xác nhận đổi giờ"}
                    </button>
                </footer>
            </div>
        </div>,
        document.body,
    );
}
