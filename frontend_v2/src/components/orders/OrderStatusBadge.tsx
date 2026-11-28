import {
    STATUS_TONE_CLASS,
    formatOrderStatus,
    formatPaymentStatus,
    getOrderStatusTone,
    getPaymentStatusTone,
} from "./orderStatus";

// Badge trạng thái đơn / thanh toán dùng chung cho trang khách, nhân viên và quản trị (nhãn, màu lấy từ orderStatus.ts).
export default function OrderStatusBadge({
    status,
    type = "order",
    failureReason,
}: {
    status?: string;
    type?: "order" | "payment";
    // Chỉ với type="payment": FAILED kèm PAYMENT_EXPIRED hiện "Hết hạn thanh toán".
    failureReason?: string | null;
}) {
    const label =
        type === "payment"
            ? formatPaymentStatus(status, failureReason)
            : formatOrderStatus(status);
    const tone =
        type === "payment" ? getPaymentStatusTone(status) : getOrderStatusTone(status);

    return (
        <span
            className={`inline-flex whitespace-nowrap rounded-full border px-3 py-1 text-xs font-semibold ${STATUS_TONE_CLASS[tone]}`}>
            {label}
        </span>
    );
}
