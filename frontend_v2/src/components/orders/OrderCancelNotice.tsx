import { AlertTriangle } from "lucide-react";
import type { TimelineViewer } from "./orderStatus";

const formatDateTime = (value?: string | null) =>
    value
        ? new Intl.DateTimeFormat("vi-VN", {
              dateStyle: "medium",
              timeStyle: "short",
          }).format(new Date(value))
        : "";

// Lý do huỷ và cờ hoàn tiền tay (`refundRequired`: đơn đã nhận tiền, đủ hoặc một phần, rồi bị huỷ).
export default function OrderCancelNotice({
    order,
    viewer,
}: {
    order: {
        orderStatus: string;
        cancelReason?: string | null;
        cancelledAt?: string | null;
        refundRequired?: boolean;
    };
    viewer: TimelineViewer;
}) {
    const cancelled = order.orderStatus === "CANCELLED";
    if (!cancelled && !order.refundRequired) return null;

    return (
        <div className="space-y-3">
            {order.refundRequired ? (
                <div
                    role="status"
                    className="flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                    <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                    <p>
                        {viewer === "staff" ? (
                            <>
                                <strong>Cần hoàn tiền tay.</strong> Đơn đã nhận tiền rồi bị hủy; hệ thống không tự
                                hoàn tiền, hãy chuyển trả khách và ghi nhận ngoài hệ thống.
                            </>
                        ) : (
                            <>
                                <strong>Đơn đã nhận tiền trước khi hủy.</strong> Cửa hàng sẽ liên hệ để hoàn tiền
                                cho bạn.
                            </>
                        )}
                    </p>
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
