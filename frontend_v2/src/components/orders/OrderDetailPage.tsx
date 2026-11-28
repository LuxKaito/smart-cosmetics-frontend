"use client";

import { useCallback, useEffect, useState } from "react";
import { getErrorMessage } from "../../lib/errors";
import {
    cancelOrder,
    fetchOrderById,
    type OrderItem,
} from "../../services/orderService";
import OrderDetail from "./OrderDetail";
import OrderReasonDialog from "./OrderReasonDialog";
import AccountLayout from "../account/AccountLayout";

export default function OrderDetailPage({ orderId }: { orderId: string }) {
    const [order, setOrder] = useState<OrderItem | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState("");
    const [cancelOpen, setCancelOpen] = useState(false);
    const [cancelling, setCancelling] = useState(false);
    const [cancelError, setCancelError] = useState("");
    const [notice, setNotice] = useState("");

    // API chi tiết trả kèm lịch sử trạng thái; API huỷ thì không, nên sau khi huỷ nạp lại chi tiết.
    const loadOrder = useCallback(
        async (isMounted: () => boolean = () => true) => {
            setError("");
            try {
                const result = await fetchOrderById(orderId);
                if (isMounted()) setOrder(result);
            } catch (loadError) {
                if (isMounted()) {
                    setError(
                        getErrorMessage(
                            loadError,
                            "Không tải được chi tiết đơn hàng.",
                        ),
                    );
                }
            } finally {
                if (isMounted()) setIsLoading(false);
            }
        },
        [orderId],
    );

    useEffect(() => {
        let mounted = true;
        setIsLoading(true);
        void loadOrder(() => mounted);
        return () => {
            mounted = false;
        };
    }, [loadOrder]);

    const handleCancel = async (reason: string) => {
        if (!order) return;
        setCancelling(true);
        setCancelError("");
        try {
            await cancelOrder(order._id || order.id || orderId, reason || undefined);
            setCancelOpen(false);
            setNotice("Đã hủy đơn hàng.");
            await loadOrder();
        } catch (requestError) {
            setCancelError(getErrorMessage(requestError, "Không thể hủy đơn hàng."));
        } finally {
            setCancelling(false);
        }
    };

    return (
        <AccountLayout
            title="Chi tiết đơn hàng"
            subtitle="Theo dõi sản phẩm, thanh toán và tiến trình giao hàng.">
            {notice ? (
                <div className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                    {notice}
                </div>
            ) : null}
            {isLoading ? (
                <div className="animate-pulse space-y-5">
                    <div className="h-32 rounded-[24px] bg-[#FFF7FA]" />
                    <div className="h-44 rounded-[24px] bg-[#FFF7FA]" />
                    <div className="h-72 rounded-[24px] bg-[#FFF7FA]" />
                </div>
            ) : error ? (
                <div className="rounded-[24px] border border-rose-200 bg-white p-6 text-rose-700">
                    {error}
                </div>
            ) : order ? (
                <OrderDetail
                    order={order}
                    cancelling={cancelling}
                    onRequestCancel={() => {
                        setCancelError("");
                        setCancelOpen(true);
                    }}
                />
            ) : null}
            <OrderReasonDialog
                open={cancelOpen}
                title={`Hủy đơn ${order?.orderCode || orderId}?`}
                description="Đơn đã hủy không khôi phục được."
                confirmLabel="Hủy đơn"
                reasonRequired={false}
                submitting={cancelling}
                error={cancelError}
                onClose={() => setCancelOpen(false)}
                onSubmit={(reason) => void handleCancel(reason)}
            />
        </AccountLayout>
    );
}
