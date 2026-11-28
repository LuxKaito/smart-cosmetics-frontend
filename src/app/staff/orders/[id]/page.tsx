"use client";

import Link from "next/link";
import { ArrowLeft, Ban, CheckCircle2, PackageCheck, Truck, XCircle } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import OrderCancelNotice from "../../../../components/orders/OrderCancelNotice";
import OrderStatusBadge from "../../../../components/orders/OrderStatusBadge";
import OrderStatusTimeline from "../../../../components/orders/OrderStatusTimeline";
import StaffOrderReasonDialog, { type StaffReasonAction } from "../../../../components/staff/StaffOrderReasonDialog";
import { staffOrderService } from "../../../../services/staffOrderService";
import type { StaffOrder } from "../../../../types/staff";
import {
    STAFF_ORDER_ACTION_LABELS,
    formatPaymentMethod,
    formatPaymentStatus,
    getStaffOrderActions,
    staffActionNeedsReason,
    type StaffOrderAction,
} from "../../../../components/orders/orderStatus";
import { getErrorMessage } from "../../../../lib/errors";

const money = (value?: number) => `${Number(value || 0).toLocaleString("vi-VN")}đ`;

const ACTION_STYLE: Record<StaffOrderAction, { icon: LucideIcon; className: string }> = {
    confirm: { icon: CheckCircle2, className: "bg-[#E8F9EE] text-[#168A42]" },
    ship: { icon: Truck, className: "bg-[#EFF6FF] text-[#1D4ED8]" },
    deliver: { icon: PackageCheck, className: "bg-[#FAF5FF] text-[#7E22CE]" },
    reject: { icon: Ban, className: "bg-[#FFF1F2] text-[#BE123C]" },
    cancel: { icon: XCircle, className: "bg-[#FFF1F2] text-[#BE123C]" },
};

export default function StaffOrderDetailPage() {
    const params = useParams<{ id: string }>();
    const orderId = String(params.id || "");
    const [order, setOrder] = useState<StaffOrder | null>(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [reasonAction, setReasonAction] = useState<StaffReasonAction | null>(null);
    const [reasonError, setReasonError] = useState("");

    const loadOrder = useCallback(async () => {
        try {
            setError("");
            setOrder(await staffOrderService.detail(orderId));
        } catch (requestError) {
            setError(getErrorMessage(requestError, "Không tải được chi tiết đơn hàng."));
        } finally {
            setLoading(false);
        }
    }, [orderId]);

    useEffect(() => {
        setLoading(true);
        void loadOrder();
    }, [loadOrder]);

    // Các API thao tác không trả kèm lịch sử trạng thái, nên sau mỗi thao tác nạp lại chi tiết.
    const runAction = async (action: StaffOrderAction, reason = "") => {
        if (!order) return false;
        try {
            setSaving(true);
            setError("");
            await staffOrderService.runAction(order._id, action, reason);
            await loadOrder();
            return true;
        } catch (requestError) {
            const message = getErrorMessage(requestError, "Không cập nhật được đơn hàng.");
            if (staffActionNeedsReason(action)) setReasonError(message);
            else setError(message);
            return false;
        } finally {
            setSaving(false);
        }
    };

    if (loading) return <p className="text-sm text-[#7A6A70]">Đang tải chi tiết đơn hàng...</p>;
    if (!order) return <p className="rounded-2xl border border-[#FFD4E1] bg-white p-4 text-sm text-[#E11D48]">{error || "Không tìm thấy đơn hàng."}</p>;

    const actions = getStaffOrderActions(order.orderStatus);

    return (
        <div className="space-y-6">
            <Link href="/staff/orders" className="inline-flex items-center gap-2 text-sm font-semibold text-[#F999B7]">
                <ArrowLeft size={16} />
                Quay lại danh sách đơn
            </Link>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 className="text-3xl font-bold">Đơn hàng {order.orderCode || order._id}</h1>
                    <p className="mt-2 text-sm text-[#7A6A70]">
                        {order.createdAt ? new Date(order.createdAt).toLocaleString("vi-VN") : "--"}
                    </p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <OrderStatusBadge status={order.orderStatus} />
                    <OrderStatusBadge status={order.paymentStatus} type="payment" failureReason={order.paymentFailureReason} />
                </div>
            </div>
            {error ? <p className="rounded-2xl border border-[#FFD4E1] bg-white p-4 text-sm text-[#E11D48]">{error}</p> : null}
            <OrderCancelNotice order={order} viewer="staff" />
            {actions.length ? (
                <section className="flex flex-wrap gap-3 rounded-[20px] border border-[#FFE3EC] bg-white p-4">
                    {actions.map((action) => {
                        const { icon: Icon, className } = ACTION_STYLE[action];
                        return (
                            <button
                                key={action}
                                type="button"
                                disabled={saving}
                                onClick={() => {
                                    if (staffActionNeedsReason(action)) {
                                        setReasonError("");
                                        setReasonAction(action as StaffReasonAction);
                                    } else {
                                        void runAction(action);
                                    }
                                }}
                                className={`inline-flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold disabled:opacity-60 ${className}`}>
                                <Icon size={17} /> {STAFF_ORDER_ACTION_LABELS[action]}
                            </button>
                        );
                    })}
                </section>
            ) : order.orderStatus === "PENDING_PAYMENT" ? (
                <p className="rounded-[20px] border border-[#FFE3EC] bg-white p-4 text-sm text-[#7A6A70]">
                    Đơn đang chờ khách chuyển khoản. Hệ thống tự chuyển sang chờ xác nhận khi nhận đủ tiền, hoặc tự hủy khi
                    hết hạn thanh toán; nhân viên chưa cần thao tác.
                </p>
            ) : null}
            <div className="grid gap-5 lg:grid-cols-[1.45fr_0.8fr]">
                <div className="space-y-5">
                    <section className="rounded-[20px] border border-[#FFE3EC] bg-white p-5">
                        <h2 className="text-lg font-bold">Sản phẩm</h2>
                        <div className="mt-4 divide-y divide-[#F5E5EC]">
                            {order.items.map((item, index) => (
                                <div key={`${item.productNameSnapshot}-${index}`} className="flex justify-between gap-4 py-4 text-sm">
                                    <span>
                                        <strong className="block">{item.productNameSnapshot}</strong>
                                        <span className="text-[#7A6A70]">Số lượng: {item.quantity}</span>
                                    </span>
                                    <strong>{money(item.lineTotal)}</strong>
                                </div>
                            ))}
                        </div>
                    </section>
                    <section className="rounded-[20px] border border-[#FFE3EC] bg-white p-5">
                        <OrderStatusTimeline order={order} viewer="staff" title="Lịch sử trạng thái" />
                    </section>
                </div>
                <section className="space-y-5">
                    <div className="rounded-[20px] border border-[#FFE3EC] bg-white p-5 text-sm">
                        <h2 className="text-lg font-bold">Giao hàng</h2>
                        <p className="mt-4 font-semibold">{order.shippingAddress?.fullName || "--"}</p>
                        <p className="mt-1 text-[#7A6A70]">{order.shippingAddress?.phone || "--"}</p>
                        <p className="mt-2 leading-6 text-[#7A6A70]">
                            {[order.shippingAddress?.addressLine, order.shippingAddress?.ward, order.shippingAddress?.district, order.shippingAddress?.province].filter(Boolean).join(", ")}
                        </p>
                        {order.note ? (
                            <p className="mt-3 text-[#5F5056]">
                                <strong>Ghi chú:</strong> {order.note}
                            </p>
                        ) : null}
                    </div>
                    <div className="rounded-[20px] border border-[#FFE3EC] bg-white p-5 text-sm">
                        <h2 className="text-lg font-bold">Thanh toán</h2>
                        <p className="mt-4 flex justify-between gap-3"><span>Phương thức</span><strong className="text-right">{formatPaymentMethod(order.paymentMethod)}</strong></p>
                        <p className="mt-2 flex justify-between gap-3"><span>Trạng thái</span><strong className="text-right">{formatPaymentStatus(order.paymentStatus, order.paymentFailureReason)}</strong></p>
                        <p className="mt-2 flex justify-between"><span>Tạm tính</span><strong>{money(order.subtotal)}</strong></p>
                        <p className="mt-2 flex justify-between"><span>Giảm giá</span><strong>-{money(order.discount)}</strong></p>
                        <p className="mt-2 flex justify-between"><span>Vận chuyển</span><strong>{money(order.shippingFee)}</strong></p>
                        <p className="mt-4 flex justify-between border-t border-[#F5E5EC] pt-4 text-base"><span>Tổng tiền</span><strong className="text-[#F999B7]">{money(order.totalAmount)}</strong></p>
                        {order.invoiceUrl ? (
                            <a href={order.invoiceUrl} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex w-full justify-center rounded-xl border border-[#FFD4E1] px-4 py-2 text-sm font-semibold text-[#F999B7] hover:bg-[#FFF7FA]">
                                Tải hoá đơn (PDF)
                            </a>
                        ) : null}
                    </div>
                </section>
            </div>
            <StaffOrderReasonDialog
                action={reasonAction}
                orderCode={order.orderCode || order._id}
                submitting={saving}
                error={reasonError}
                onClose={() => setReasonAction(null)}
                onSubmit={(reason) => {
                    if (!reasonAction) return;
                    void runAction(reasonAction, reason).then((ok) => {
                        if (ok) setReasonAction(null);
                    });
                }}
            />
        </div>
    );
}
