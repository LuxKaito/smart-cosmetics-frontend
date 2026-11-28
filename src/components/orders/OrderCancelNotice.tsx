import type { ReactNode } from "react";
import { AlertTriangle, CircleCheck } from "lucide-react";
import type { TimelineViewer } from "./orderStatus";

const formatDateTime = (value?: string | null) =>
    value
        ? new Intl.DateTimeFormat("vi-VN", {
              dateStyle: "medium",
              timeStyle: "short",
          }).format(new Date(value))
        : "";

const formatDate = (value?: string | null) =>
    value ? new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium" }).format(new Date(value)) : "";

const formatMoney = (value: number) => `${value.toLocaleString("vi-VN")} đ`;

/**
 * Lý do huỷ và tình trạng hoàn tiền tay của đơn:
 * - `refundRequired`: đơn đã nhận tiền rồi bị huỷ (hoàn toàn bộ), hoặc khách chuyển thừa (hoàn phần thừa, đơn vẫn chạy);
 * - `refundedAt`: cửa hàng đã ghi nhận hoàn tiền (nút "Đã hoàn tiền" ở chi tiết đơn của nhân viên).
 * `action`: nút "Đã hoàn tiền" (chỉ trang nhân viên, khi có quyền) đặt trong khối cảnh báo.
 */
export default function OrderCancelNotice({
    order,
    viewer,
    action,
}: {
    order: {
        orderStatus: string;
        cancelReason?: string | null;
        cancelledAt?: string | null;
        refundRequired?: boolean;
        refundedAt?: string | null;
        refundedBy?: string | null;
        refundReference?: string | null;
        refundNote?: string | null;
        totalAmount?: number;
        payment?: { paidAmount?: number } | null;
    };
    viewer: TimelineViewer;
    action?: ReactNode;
}) {
    const cancelled = order.orderStatus === "CANCELLED";
    const refunded = Boolean(order.refundedAt);
    if (!cancelled && !order.refundRequired && !refunded) return null;

    // Số cần hoàn: đơn huỷ thì toàn bộ số đã nhận; đơn còn chạy thì phần chuyển thừa.
    const paidAmount = Number(order.payment?.paidAmount || 0);
    const refundAmount = cancelled ? paidAmount : paidAmount - Number(order.totalAmount || 0);

    return (
        <div className="space-y-3">
            {order.refundRequired ? (
                <div
                    role="status"
                    className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 sm:flex-row sm:items-center">
                    <div className="flex flex-1 gap-3">
                        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                        <p>
                            {viewer === "staff" ? (
                                <>
                                    <strong>{cancelled ? "Cần hoàn tiền tay." : "Cần hoàn phần chuyển thừa."}</strong>{" "}
                                    {cancelled
                                        ? "Đơn đã nhận tiền rồi bị hủy; hệ thống không tự hoàn tiền."
                                        : "Khách chuyển nhiều hơn số phải trả; đơn vẫn xử lý bình thường."}
                                    {refundAmount > 0 ? <> Số cần hoàn: <strong>{formatMoney(refundAmount)}</strong>.</> : null}{" "}
                                    {action
                                        ? "Chuyển trả khách rồi bấm “Đã hoàn tiền” để ghi mã tham chiếu lệnh chuyển."
                                        : "Người có quyền đối soát thanh toán ghi nhận “Đã hoàn tiền” sau khi chuyển trả khách."}
                                </>
                            ) : (
                                <>
                                    <strong>Đang chờ hoàn tiền.</strong>{" "}
                                    {cancelled
                                        ? "Đơn đã nhận tiền trước khi hủy; cửa hàng sẽ chuyển trả lại cho bạn."
                                        : "Bạn đã chuyển nhiều hơn số tiền của đơn; cửa hàng sẽ hoàn phần thừa cho bạn."}
                                    {refundAmount > 0 ? <> Số tiền hoàn: <strong>{formatMoney(refundAmount)}</strong>.</> : null}
                                </>
                            )}
                        </p>
                    </div>
                    {action ? <div className="shrink-0 sm:pl-2">{action}</div> : null}
                </div>
            ) : null}
            {refunded ? (
                <div
                    role="status"
                    className="flex gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                    <CircleCheck className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                    <div className="min-w-0">
                        <p className="break-words">
                            {viewer === "staff" ? (
                                <>
                                    <strong>Đã hoàn tiền</strong> lúc {formatDateTime(order.refundedAt)}
                                    {order.refundedBy ? <> bởi {order.refundedBy}</> : null}
                                </>
                            ) : (
                                <>
                                    <strong>Đã hoàn tiền</strong> ngày {formatDate(order.refundedAt)}
                                </>
                            )}
                            {order.refundReference ? (
                                <>
                                    {" "}· mã tham chiếu <span className="font-mono font-semibold">{order.refundReference}</span>
                                </>
                            ) : null}
                        </p>
                        {viewer === "staff" && order.refundNote ? (
                            <p className="mt-1 break-words">Ghi chú: {order.refundNote}</p>
                        ) : null}
                    </div>
                </div>
            ) : null}
            {cancelled ? (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                    <p className="font-semibold">
                        Đơn đã hủy{order.cancelledAt ? ` lúc ${formatDateTime(order.cancelledAt)}` : ""}
                    </p>
                    {order.cancelReason ? <p className="mt-1">Lý do: {order.cancelReason}</p> : null}
                </div>
            ) : null}
        </div>
    );
}
