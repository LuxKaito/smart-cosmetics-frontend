import Link from "next/link";
import { productHref } from "../../lib/catalogLinks";
import { readLineVariant, variantLine } from "../../lib/variants";
import type { OrderItem } from "../../services/orderService";
import OrderCancelNotice from "./OrderCancelNotice";
import OrderStatusBadge from "./OrderStatusBadge";
import OrderStatusTimeline from "./OrderStatusTimeline";
import CopyButton from "../ui/CopyButton";
import FlashSaleTag from "../flash-sale/FlashSaleTag";
import {
    canCancelOrder,
    canPayOrder,
    formatPaymentMethod,
    getPaymentPagePath,
} from "./orderStatus";

const formatCurrency = (value?: number) =>
    `${Number(value || 0).toLocaleString("vi-VN")} đ`;

const formatDate = (value?: string) =>
    value
        ? new Intl.DateTimeFormat("vi-VN", {
              dateStyle: "medium",
              timeStyle: "short",
          }).format(new Date(value))
        : "--";

export default function OrderDetail({
    order,
    cancelling = false,
    onRequestCancel,
}: {
    order: OrderItem;
    cancelling?: boolean;
    // Có thì hiện nút "Hủy đơn" khi backend cho khách hủy (chờ thanh toán / chờ xác nhận, chưa thanh toán).
    onRequestCancel?: () => void;
}) {
    const address = order.shippingAddress;
    const orderId = order._id || order.id || "";

    return (
        <div className="space-y-5">
            <section className="rounded-[24px] bg-white p-5 shadow-[0_10px_30px_rgba(249,153,183,0.15)] md:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                        <Link
                            href="/account/orders"
                            className="text-sm font-semibold text-[#B14063]">
                            ← Đơn hàng của tôi
                        </Link>
                        <h1 className="mt-3 text-2xl font-bold">
                            Chi tiết đơn {order.orderCode || orderId}
                        </h1>
                        <p className="mt-1 text-sm text-[#7A6A70]">
                            Đặt lúc {formatDate(order.createdAt)}
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <OrderStatusBadge status={order.orderStatus} />
                        <OrderStatusBadge
                            status={order.paymentStatus}
                            type="payment"
                            failureReason={order.paymentFailureReason}
                        />
                    </div>
                </div>
                {onRequestCancel && canCancelOrder(order) ? (
                    <div className="mt-4">
                        <button
                            type="button"
                            disabled={cancelling}
                            onClick={onRequestCancel}
                            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 disabled:cursor-not-allowed disabled:opacity-60">
                            {cancelling ? "Đang hủy..." : "Hủy đơn"}
                        </button>
                    </div>
                ) : null}
                <div className="mt-4 empty:hidden">
                    <OrderCancelNotice order={order} viewer="customer" />
                </div>
            </section>

            <section
                id="tracking"
                className="scroll-mt-4 rounded-[24px] bg-white p-5 shadow-[0_10px_30px_rgba(249,153,183,0.15)] md:p-6">
                <OrderStatusTimeline order={order} viewer="customer" />
            </section>

            <section className="grid gap-5 lg:grid-cols-[1.4fr_0.8fr]">
                <div className="rounded-[24px] bg-white p-5 shadow-[0_10px_30px_rgba(249,153,183,0.15)] md:p-6">
                    <h2 className="text-lg font-bold">Sản phẩm</h2>
                    <div className="mt-4 divide-y divide-[#FFE5ED]">
                        {order.items.map((item, index) => {
                            const productId =
                                typeof item.productId === "string"
                                    ? item.productId
                                    : item.productId?._id || item.productId?.id;
                            // Dòng đơn chỉ có mã SP (đơn không lưu slug): /products/SP… tự chuyển hướng 308 sang slug.
                            const productLink = productHref(item.productId);
                            // Đơn cũ (trước khi có biến thể) không có tên biến thể: không hiện dòng phân loại. Nhãn chụp
                            // lúc đặt ("Dung tích: 50ml"); đơn trước khi có nhãn: "Phân loại: 50ml".
                            const lineVariant = readLineVariant(item);
                            const variantText = variantLine(lineVariant.variantTitle, lineVariant.variantLabel);
                            return (
                                <div
                                    key={`${item.productNameSnapshot}-${index}`}
                                    className="flex gap-4 py-4 first:pt-0 last:pb-0">
                                    <div
                                        className="h-16 w-16 shrink-0 rounded-xl bg-[#FFF7FA] bg-contain bg-center bg-no-repeat"
                                        style={{
                                            backgroundImage: item.imageSnapshot
                                                ? `url(${item.imageSnapshot})`
                                                : undefined,
                                        }}
                                    />
                                    <div className="min-w-0 flex-1">
                                        <h3 className="font-semibold">
                                            {item.productNameSnapshot}
                                        </h3>
                                        {variantText ? (
                                            <p className="mt-0.5 text-sm text-[#7A6A70]">{variantText}</p>
                                        ) : null}
                                        {item.flash_sale ? <FlashSaleTag className="mt-1" /> : null}
                                        <p className="mt-1 text-sm text-[#7A6A70]">
                                            {item.quantity} ×{" "}
                                            {formatCurrency(item.priceSnapshot)}
                                        </p>
                                        {order.orderStatus === "DELIVERED" && productId ? (
                                            <Link
                                                href={`${productLink}#reviews`}
                                                className="mt-2 inline-flex rounded-lg border border-[#FFD4E1] px-3 py-1.5 text-xs font-semibold text-[#B14063] transition hover:bg-[#FFF7FA]">
                                                Đánh giá sản phẩm
                                            </Link>
                                        ) : null}
                                    </div>
                                    <strong className="text-sm">
                                        {formatCurrency(item.lineTotal)}
                                    </strong>
                                </div>
                            );
                        })}
                    </div>
                </div>

                <div className="space-y-5">
                    <section className="rounded-[24px] bg-white p-5 shadow-[0_10px_30px_rgba(249,153,183,0.15)]">
                        <h2 className="text-lg font-bold">Giao hàng</h2>
                        {address ? (
                            <div className="mt-3 space-y-1 text-sm text-[#5F5056]">
                                <p className="font-semibold text-[#2B1B24]">
                                    {address.fullName}
                                </p>
                                <p>{address.phone}</p>
                                <p>
                                    {address.addressLine}, {address.ward},{" "}
                                    {address.district}, {address.province}
                                </p>
                            </div>
                        ) : (
                            <p className="mt-3 text-sm text-[#7A6A70]">
                                Chưa có địa chỉ giao hàng.
                            </p>
                        )}
                        {order.note ? (
                            <p className="mt-4 text-sm text-[#5F5056]">
                                <strong>Ghi chú:</strong> {order.note}
                            </p>
                        ) : null}
                    </section>

                    <section className="rounded-[24px] bg-white p-5 shadow-[0_10px_30px_rgba(249,153,183,0.15)]">
                        <h2 className="text-lg font-bold">Thanh toán</h2>
                        <dl className="mt-3 space-y-2 text-sm">
                            <div className="flex justify-between gap-3">
                                <dt>Phương thức</dt>
                                <dd className="font-semibold">
                                    {formatPaymentMethod(order.paymentMethod)}
                                </dd>
                            </div>
                            <div className="flex justify-between gap-3">
                                <dt>Tạm tính</dt>
                                <dd>{formatCurrency(order.subtotal)}</dd>
                            </div>
                            <div className="flex justify-between gap-3">
                                <dt>Giảm giá</dt>
                                <dd>-{formatCurrency(order.discount)}</dd>
                            </div>
                            <div className="flex justify-between gap-3">
                                <dt>Phí giao hàng</dt>
                                <dd>{formatCurrency(order.shippingFee)}</dd>
                            </div>
                            <div className="flex justify-between gap-3 border-t border-[#FFE5ED] pt-3 text-base font-bold">
                                <dt>Tổng cộng</dt>
                                <dd className="text-[#B14063]">
                                    {formatCurrency(order.totalAmount)}
                                </dd>
                            </div>
                        </dl>
                        {order.payment?.transferContent ? (
                            <OrderTransferSummary
                                payment={order.payment}
                                cancelled={order.orderStatus === "CANCELLED"}
                            />
                        ) : null}
                        {canPayOrder(order) ? (
                            <Link
                                href={getPaymentPagePath(
                                    order.orderCode || orderId,
                                )}
                                className="mt-4 inline-flex w-full justify-center rounded-xl bg-[#F999B7] px-4 py-2 text-sm font-semibold text-white">
                                Thanh toán
                            </Link>
                        ) : null}
                        {order.invoiceUrl ? (
                            <a
                                href={order.invoiceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="mt-3 inline-flex w-full justify-center rounded-xl border border-[#FFD4E1] px-4 py-2 text-sm font-semibold text-[#B14063] transition hover:bg-[#FFF7FA]">
                                Tải hoá đơn (PDF)
                            </a>
                        ) : null}
                    </section>
                </div>
            </section>
        </div>
    );
}

/**
 * Phần chuyển khoản ở chi tiết đơn của khách: mã thanh toán (nội dung chuyển khoản in trên QR), đã nhận / còn thiếu và
 * mã tham chiếu ngân hàng của từng khoản (khách dùng khi cần đối chiếu với cửa hàng).
 */
function OrderTransferSummary({
    payment,
    cancelled,
}: {
    payment: NonNullable<OrderItem["payment"]>;
    // Đơn đã huỷ: không còn "còn thiếu" (khách không phải chuyển thêm), chỉ hiện số đã nhận.
    cancelled: boolean;
}) {
    return (
        <div className="mt-4 space-y-3 border-t border-[#FFE5ED] pt-4 text-sm">
            <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                    <p className="text-[#7A6A70]">Mã thanh toán</p>
                    <p className="font-mono text-base font-bold tracking-wide text-[#B14063]">
                        {payment.transferContent}
                    </p>
                </div>
                <CopyButton value={payment.transferContent || ""} label="mã thanh toán" compact />
            </div>
            <dl className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-[#F3FBF6] px-3 py-2">
                    <dt className="text-xs text-[#5F5056]">Đã nhận</dt>
                    <dd className="font-semibold text-emerald-700">{formatCurrency(payment.paidAmount)}</dd>
                </div>
                {cancelled ? null : (
                    <div className="rounded-xl bg-[#FFF7FA] px-3 py-2">
                        <dt className="text-xs text-[#5F5056]">Còn thiếu</dt>
                        <dd className={`font-semibold ${payment.remaining > 0 ? "text-[#B14063]" : ""}`}>
                            {formatCurrency(payment.remaining)}
                        </dd>
                    </div>
                )}
            </dl>
            {payment.transfers.length ? (
                <div>
                    <p className="text-[#7A6A70]">Khoản đã chuyển</p>
                    <ul className="mt-2 space-y-2">
                        {payment.transfers.map((transfer, index) => (
                            <li
                                key={`${transfer.referenceCode || "transfer"}-${index}`}
                                className="rounded-xl border border-[#FFE5ED] px-3 py-2">
                                <div className="flex items-baseline justify-between gap-2">
                                    <strong>{formatCurrency(transfer.amount)}</strong>
                                    <span className="text-xs text-[#7A6A70]">
                                        {formatDate(transfer.transactionDate || undefined)}
                                    </span>
                                </div>
                                {transfer.referenceCode ? (
                                    <p className="mt-1 flex items-center justify-between gap-2 text-xs text-[#5F5056]">
                                        <span className="min-w-0">
                                            <span className="block">Mã tham chiếu ngân hàng</span>
                                            <span className="block break-all font-mono text-[#2B1B24]">
                                                {transfer.referenceCode}
                                            </span>
                                        </span>
                                        <CopyButton
                                            value={transfer.referenceCode}
                                            label="mã tham chiếu ngân hàng"
                                            compact
                                        />
                                    </p>
                                ) : null}
                            </li>
                        ))}
                    </ul>
                </div>
            ) : null}
        </div>
    );
}
