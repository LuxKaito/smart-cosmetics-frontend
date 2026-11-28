"use client";

import OrderReasonDialog from "../orders/OrderReasonDialog";

export type StaffReasonAction = "reject" | "cancel";

const COPY: Record<StaffReasonAction, { title: string; description: string; confirmLabel: string }> = {
    reject: {
        title: "Từ chối đơn",
        description:
            "Đơn chờ xác nhận sẽ chuyển sang Đã hủy. Lý do được lưu vào lịch sử đơn và khách hàng nhìn thấy.",
        confirmLabel: "Từ chối đơn",
    },
    cancel: {
        title: "Hủy đơn",
        description:
            "Đơn sẽ chuyển sang Đã hủy. Lý do được lưu vào lịch sử đơn; đơn đã nhận tiền sẽ được gắn cờ cần hoàn tiền tay.",
        confirmLabel: "Hủy đơn",
    },
};

// Hộp thoại lý do cho nhân viên: từ chối (PATCH /staff/orders/:id/reject) hoặc hủy (PATCH /staff/orders/:id/cancel).
// Backend bắt buộc lý do ở cả hai.
export default function StaffOrderReasonDialog({
    action,
    orderCode,
    submitting,
    error,
    onClose,
    onSubmit,
}: {
    action: StaffReasonAction | null;
    orderCode: string;
    submitting: boolean;
    error: string;
    onClose: () => void;
    onSubmit: (reason: string) => void;
}) {
    const copy = COPY[action || "cancel"];
    return (
        <OrderReasonDialog
            open={Boolean(action)}
            title={`${copy.title} ${orderCode}`}
            description={copy.description}
            confirmLabel={copy.confirmLabel}
            reasonRequired
            submitting={submitting}
            error={error}
            onClose={onClose}
            onSubmit={onSubmit}
        />
    );
}
