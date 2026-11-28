"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import OrderReasonDialog from "../orders/OrderReasonDialog";
import RescheduleDialog from "./RescheduleDialog";
import { bookingQueryKeys } from "../../hooks/useBooking";
import { appointmentWhen } from "../../lib/bookingTime";
import { bookingErrorMessage, bookingService, isSlotGoneError } from "../../services/bookingService";
import { APPOINTMENT_REASON_MAX, APPOINTMENT_REASON_MIN, type Appointment } from "../../types/booking";

/**
 * Đổi giờ / huỷ lịch của khách (trang Lịch hẹn tư vấn và trang chi tiết dùng chung): mở hộp thoại, gọi API,
 * cập nhật cache. Trả về hàm mở hộp thoại và phần tử hộp thoại để đặt vào trang.
 */
export function useCustomerAppointmentDialogs() {
    const queryClient = useQueryClient();
    const [rescheduling, setRescheduling] = useState<Appointment | null>(null);
    const [cancelling, setCancelling] = useState<Appointment | null>(null);
    const [rescheduleError, setRescheduleError] = useState("");
    const [cancelError, setCancelError] = useState("");

    const applyUpdate = (updated: Appointment) => {
        queryClient.setQueryData(bookingQueryKeys.appointment(updated.code), updated);
        queryClient.setQueryData<Appointment[]>(bookingQueryKeys.my, (list) =>
            list?.map((item) => (item.code === updated.code ? updated : item)),
        );
        void queryClient.invalidateQueries({ queryKey: bookingQueryKeys.my });
        void queryClient.invalidateQueries({ queryKey: bookingQueryKeys.slotsAll });
    };

    const rescheduleMutation = useMutation({
        mutationFn: ({ code, startsAt }: { code: string; startsAt: string }) => bookingService.reschedule(code, startsAt),
        onSuccess: (updated) => {
            applyUpdate(updated);
            setRescheduling(null);
            toast.success(`Đã đổi giờ lịch ${updated.code} sang ${appointmentWhen(updated.startsAt, updated.endsAt)}.`);
        },
        onError: (error) => {
            if (isSlotGoneError(error)) void queryClient.invalidateQueries({ queryKey: bookingQueryKeys.slotsAll });
            setRescheduleError(bookingErrorMessage(error, "Chưa đổi được giờ. Bạn thử lại nhé."));
        },
    });

    const cancelMutation = useMutation({
        mutationFn: ({ code, reason }: { code: string; reason: string }) => bookingService.cancel(code, reason),
        onSuccess: (updated) => {
            applyUpdate(updated);
            setCancelling(null);
            toast.success(`Đã huỷ lịch ${updated.code}.`);
        },
        onError: (error) => setCancelError(bookingErrorMessage(error, "Chưa huỷ được lịch. Bạn thử lại nhé.")),
    });

    const openReschedule = (appointment: Appointment) => {
        setRescheduleError("");
        setRescheduling(appointment);
    };
    const openCancel = (appointment: Appointment) => {
        setCancelError("");
        setCancelling(appointment);
    };

    const dialogs = (
        <>
            <RescheduleDialog
                appointment={rescheduling}
                submitting={rescheduleMutation.isPending}
                error={rescheduleError}
                onClose={() => setRescheduling(null)}
                onSubmit={(startsAt) => {
                    if (!rescheduling) return;
                    setRescheduleError("");
                    rescheduleMutation.mutate({ code: rescheduling.code, startsAt });
                }}
            />
            <OrderReasonDialog
                open={Boolean(cancelling)}
                title={cancelling ? `Huỷ lịch hẹn ${cancelling.code}?` : ""}
                description={
                    cancelling
                        ? `${cancelling.serviceName} · ${appointmentWhen(cancelling.startsAt, cancelling.endsAt)}. Huỷ rồi thì không khôi phục được, bạn cần đặt lịch mới.`
                        : undefined
                }
                confirmLabel="Huỷ lịch"
                reasonRequired
                minLength={APPOINTMENT_REASON_MIN}
                maxLength={APPOINTMENT_REASON_MAX}
                placeholder="Cho cửa hàng biết lý do huỷ (ít nhất 3 ký tự)"
                submitting={cancelMutation.isPending}
                error={cancelError}
                onClose={() => setCancelling(null)}
                onSubmit={(reason) => {
                    if (!cancelling) return;
                    setCancelError("");
                    cancelMutation.mutate({ code: cancelling.code, reason });
                }}
            />
        </>
    );

    return { openReschedule, openCancel, dialogs };
}
