"use client";
export const dynamic = "force-dynamic";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Check, Clock3, Copy } from "lucide-react";
import { toast } from "sonner";
import Header from "../../../components/layout/Header";
import Footer from "../../../components/layout/Footer";
import {
    fetchOrderById,
    fetchOrderPayment,
    type OrderPaymentInfo,
} from "../../../services/orderService";
import { isPaymentExpired } from "../../../components/orders/orderStatus";
import { ApiError, getErrorMessage } from "../../../lib/errors";

const POLL_INTERVAL_MS = 3000;
// Sau khi đồng hồ về 0, hỏi thêm một lúc để nhận kết luận của máy chủ (tiền có thể về sát giờ).
const EXPIRED_GRACE_MS = 60_000;

type PageState = "loading" | "waiting" | "paid" | "closed" | "error";

const formatCurrency = (value?: number) =>
    `${Number(value || 0).toLocaleString("vi-VN")} đ`;

const formatCountdown = (ms: number) => {
    const totalSeconds = Math.max(0, Math.floor(ms / 1000));
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    const pad = (value: number) => String(value).padStart(2, "0");
    return hours > 0
        ? `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`
        : `${pad(minutes)}:${pad(seconds)}`;
};

// Đơn không còn nhận tiền: thanh toán bị huỷ/thất bại hoặc đơn đã bị huỷ.
// Backend không có trạng thái EXPIRED: hết hạn là FAILED kèm paymentFailureReason = PAYMENT_EXPIRED.
const isClosedPayment = (payment: OrderPaymentInfo) =>
    ["CANCELLED", "FAILED"].includes(payment.status) ||
    payment.orderStatus === "CANCELLED";

// API thông tin thanh toán không trả lý do thất bại; đọc lý do ở chi tiết đơn để báo đúng "hết hạn".
const closedPaymentMessage = async (payment: OrderPaymentInfo, orderCode: string) => {
    if (payment.status !== "FAILED") return "Đơn hàng đã bị hủy.";
    try {
        const order = await fetchOrderById(payment.orderCode || orderCode);
        return isPaymentExpired(order.paymentStatus, order.paymentFailureReason)
            ? "Đơn hàng đã hết hạn thanh toán và đã được hủy tự động."
            : "Thanh toán thất bại, đơn hàng đã bị hủy.";
    } catch {
        return "Đơn hàng đã hết hạn thanh toán hoặc thanh toán thất bại.";
    }
};

export default function CheckoutPaymentPage() {
    const router = useRouter();
    const [orderCode, setOrderCode] = useState("");
    const [codeChecked, setCodeChecked] = useState(false);
    const [payment, setPayment] = useState<OrderPaymentInfo | null>(null);
    const [state, setState] = useState<PageState>("loading");
    const [message, setMessage] = useState("");
    const [pollWarning, setPollWarning] = useState("");
    const [now, setNow] = useState(() => Date.now());
    const hasLoadedRef = useRef(false);

    useEffect(() => {
        if (typeof window === "undefined") return;
        const id =
            new URLSearchParams(window.location.search).get("orderId") || "";
        setOrderCode(id.trim());
        setCodeChecked(true);
    }, []);

    useEffect(() => {
        if (!codeChecked) return;
        if (!orderCode) {
            setState("error");
            setMessage("Thiếu mã đơn hàng cần thanh toán.");
            return;
        }

        // Hỏi lại mỗi 3 giây; dừng khi rời trang hoặc khi đơn đã có kết luận.
        let active = true;
        let timer: ReturnType<typeof setTimeout> | undefined;
        let failures = 0;
        let expiredSince = 0;

        const poll = async () => {
            try {
                const info = await fetchOrderPayment(orderCode);
                if (!active) return;
                failures = 0;
                hasLoadedRef.current = true;
                setPayment(info);
                setPollWarning("");

                if (info.status === "PAID") {
                    setState("paid");
                    router.replace(
                        `/checkout/success?orderId=${encodeURIComponent(info.orderCode || orderCode)}`,
                    );
                    return;
                }
                if (isClosedPayment(info)) {
                    setState("closed");
                    setMessage("Đơn hàng không còn chờ thanh toán.");
                    const closedMessage = await closedPaymentMessage(info, orderCode);
                    if (active) setMessage(closedMessage);
                    return;
                }
                if (info.method && info.method !== "SEPAY") {
                    setState("closed");
                    setMessage(
                        "Đơn hàng này không thanh toán bằng chuyển khoản.",
                    );
                    return;
                }

                setState("waiting");
                const dueTime = info.dueAt ? new Date(info.dueAt).getTime() : 0;
                if (dueTime && Date.now() > dueTime) {
                    expiredSince = expiredSince || Date.now();
                    if (Date.now() - expiredSince > EXPIRED_GRACE_MS) {
                        setState("closed");
                        setMessage("Đơn hàng đã hết hạn thanh toán.");
                        return;
                    }
                } else {
                    expiredSince = 0;
                }
            } catch (error) {
                if (!active) return;
                const status = error instanceof ApiError ? error.status : 0;
                if (status === 401) {
                    router.replace(
                        `/login?redirect=${encodeURIComponent(`/checkout/payment?orderId=${orderCode}`)}`,
                    );
                    return;
                }
                // Lỗi của chính yêu cầu (không có đơn, không phải chủ đơn) thì dừng; lỗi mạng tạm thời thì hỏi tiếp.
                if (status === 400 || status === 403 || status === 404) {
                    setState("error");
                    setMessage(
                        getErrorMessage(
                            error,
                            "Không tải được thông tin thanh toán.",
                        ),
                    );
                    return;
                }
                failures += 1;
                if (!hasLoadedRef.current && failures >= 3) {
                    setState("error");
                    setMessage(
                        getErrorMessage(
                            error,
                            "Không tải được thông tin thanh toán.",
                        ),
                    );
                    return;
                }
                if (failures >= 3) {
                    setPollWarning(
                        "Đang mất kết nối với máy chủ, hệ thống sẽ tự kiểm tra lại.",
                    );
                }
            }
            if (active) timer = setTimeout(poll, POLL_INTERVAL_MS);
        };

        void poll();
        return () => {
            active = false;
            if (timer) clearTimeout(timer);
        };
    }, [codeChecked, orderCode, router]);

    useEffect(() => {
        if (state !== "waiting") return;
        const interval = window.setInterval(() => setNow(Date.now()), 1000);
        return () => window.clearInterval(interval);
    }, [state]);

    const dueTime = payment?.dueAt ? new Date(payment.dueAt).getTime() : 0;
    const remainingMs = dueTime ? dueTime - now : 0;
    const isOverdue = Boolean(dueTime) && remainingMs <= 0;
    // Đã chuyển một phần: khách chỉ cần chuyển nốt phần còn thiếu (đúng số trong mã QR).
    const paidAmount = Number(payment?.paidAmount || 0);
    const remainingAmount = Number(payment?.remainingAmount ?? 0);
    const isPartlyPaid =
        paidAmount > 0 && remainingAmount > 0 && remainingAmount < (payment?.amount || 0);
    const amountToPay = isPartlyPaid ? remainingAmount : payment?.amount || 0;
    const orderHref = orderCode
        ? `/account/orders/${encodeURIComponent(orderCode)}`
        : "/account/orders";

    return (
        <div className="min-h-screen bg-[#FFF7FA] text-[#2B1B24]">
            <Header />
            <main className="mx-auto max-w-5xl px-4 py-8">
                <section className="rounded-[28px] bg-white p-6 shadow-[0_10px_30px_rgba(249,153,183,0.15)] md:p-8">
                    <h1 className="text-center text-3xl font-bold">
                        Thanh toán chuyển khoản
                    </h1>
                    <p className="mt-2 text-center text-sm text-[#7A6A70]">
                        Quét mã QR bằng ứng dụng ngân hàng hoặc chuyển khoản
                        theo thông tin bên dưới. Đơn hàng được xác nhận tự động
                        khi tiền về.
                    </p>

                    {state === "loading" ? (
                        <div className="mx-auto mt-6 max-w-xl rounded-2xl border border-dashed border-[#FFD4E1] bg-[#FFF7FA] p-6 text-center text-sm text-[#7A6A70]">
                            Đang tải thông tin thanh toán...
                        </div>
                    ) : null}

                    {state === "paid" ? (
                        <div className="mx-auto mt-6 max-w-xl rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center text-sm text-emerald-700">
                            Đã nhận được thanh toán. Đang chuyển sang trang xác
                            nhận đơn hàng...
                        </div>
                    ) : null}

                    {state === "error" || state === "closed" ? (
                        <div className="mx-auto mt-6 max-w-xl">
                            <div className="rounded-2xl border border-[#f0a3b6] bg-[#fff3f7] px-4 py-3 text-center text-sm text-[#b14063]">
                                {message}
                            </div>
                            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                                <Link
                                    href={
                                        state === "closed"
                                            ? orderHref
                                            : "/account/orders"
                                    }
                                    className="rounded-2xl bg-[#F999B7] px-5 py-3 text-sm font-semibold text-white">
                                    Xem đơn hàng
                                </Link>
                                <Link
                                    href="/products"
                                    className="rounded-2xl border border-[#FFD4E1] px-5 py-3 text-sm font-semibold text-[#2B1B24]">
                                    Tiếp tục mua sắm
                                </Link>
                            </div>
                        </div>
                    ) : null}

                    {state === "waiting" && payment ? (
                        <>
                            <div
                                className={`mx-auto mt-6 flex max-w-xl items-center justify-center gap-2 rounded-2xl border px-4 py-3 text-sm font-semibold ${
                                    isOverdue
                                        ? "border-[#f0a3b6] bg-[#fff3f7] text-[#b14063]"
                                        : "border-amber-200 bg-amber-50 text-amber-700"
                                }`}
                                role="timer"
                                aria-live="off">
                                <Clock3 className="h-4 w-4" />
                                {!dueTime
                                    ? "Đang chờ thanh toán"
                                    : isOverdue
                                      ? "Đã quá hạn thanh toán, hệ thống đang kiểm tra lần cuối..."
                                      : `Thời gian còn lại: ${formatCountdown(remainingMs)}`}
                            </div>

                            {pollWarning ? (
                                <p className="mx-auto mt-3 max-w-xl text-center text-xs text-[#7A6A70]">
                                    {pollWarning}
                                </p>
                            ) : null}

                            <div className="mt-6 grid gap-6 md:grid-cols-[280px_1fr]">
                                <div className="flex flex-col items-center rounded-2xl border border-[#FFD4E1] bg-[#FFF7FA] p-4">
                                    {payment.qrUrl ? (
                                        // eslint-disable-next-line @next/next/no-img-element
                                        <img
                                            src={payment.qrUrl}
                                            alt={`Mã QR chuyển khoản cho đơn ${payment.orderCode}`}
                                            className="h-[240px] w-[240px] rounded-xl bg-white object-contain"
                                        />
                                    ) : (
                                        <div className="grid h-[240px] w-[240px] place-items-center rounded-xl bg-white text-center text-sm text-[#7A6A70]">
                                            Chưa có mã QR, vui lòng chuyển
                                            khoản theo thông tin bên cạnh.
                                        </div>
                                    )}
                                    <p className="mt-3 text-center text-xs text-[#7A6A70]">
                                        Mở ứng dụng ngân hàng và quét mã để
                                        điền sẵn số tiền, nội dung.
                                    </p>
                                </div>

                                <dl className="space-y-3">
                                    <PaymentRow
                                        label="Ngân hàng"
                                        value={
                                            payment.bankName ||
                                            payment.bankCode ||
                                            "--"
                                        }
                                    />
                                    <PaymentRow
                                        label="Số tài khoản"
                                        value={payment.accountNumber || "--"}
                                        copyValue={payment.accountNumber || ""}
                                    />
                                    <PaymentRow
                                        label="Tên tài khoản"
                                        value={payment.accountName || "--"}
                                    />
                                    {isPartlyPaid ? (
                                        <PaymentRow
                                            label="Đã nhận"
                                            value={`${formatCurrency(paidAmount)} / ${formatCurrency(payment.amount)}`}
                                        />
                                    ) : null}
                                    <PaymentRow
                                        label={
                                            isPartlyPaid
                                                ? "Số tiền còn thiếu"
                                                : "Số tiền"
                                        }
                                        value={formatCurrency(amountToPay)}
                                        copyValue={String(amountToPay || "")}
                                        highlight
                                    />
                                    <PaymentRow
                                        label="Nội dung chuyển khoản"
                                        value={
                                            payment.transferContent ||
                                            payment.orderCode
                                        }
                                        copyValue={
                                            payment.transferContent ||
                                            payment.orderCode
                                        }
                                        highlight
                                    />
                                    <p className="text-xs leading-5 text-[#7A6A70]">
                                        Vui lòng nhập đúng số tiền và nội dung
                                        chuyển khoản để đơn hàng được ghi nhận
                                        tự động. Trang này tự cập nhật, bạn
                                        không cần tải lại.
                                    </p>
                                </dl>
                            </div>

                            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                                <Link
                                    href={orderHref}
                                    className="rounded-2xl border border-[#FFD4E1] px-5 py-3 text-sm font-semibold text-[#2B1B24]">
                                    Xem đơn hàng
                                </Link>
                                <Link
                                    href="/products"
                                    className="rounded-2xl border border-[#FFD4E1] px-5 py-3 text-sm font-semibold text-[#2B1B24]">
                                    Tiếp tục mua sắm
                                </Link>
                            </div>
                        </>
                    ) : null}
                </section>
            </main>
            <Footer />
        </div>
    );
}

function PaymentRow({
    label,
    value,
    copyValue,
    highlight = false,
}: {
    label: string;
    value: string;
    copyValue?: string;
    highlight?: boolean;
}) {
    const [copied, setCopied] = useState(false);

    const handleCopy = async () => {
        if (!copyValue) return;
        try {
            await navigator.clipboard.writeText(copyValue);
            setCopied(true);
            toast.success(`Đã sao chép ${label.toLowerCase()}.`);
            window.setTimeout(() => setCopied(false), 2000);
        } catch {
            toast.error("Không sao chép được, bạn vui lòng chép tay.");
        }
    };

    return (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#FFD4E1] bg-[#FFF7FA] p-4">
            <div className="min-w-0">
                <dt className="text-sm text-[#7A6A70]">{label}</dt>
                <dd
                    className={`mt-1 break-words text-base font-semibold ${
                        highlight ? "text-[#B14063]" : ""
                    }`}>
                    {value}
                </dd>
            </div>
            {copyValue ? (
                <button
                    type="button"
                    onClick={() => void handleCopy()}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#FFD4E1] bg-white px-3 py-2 text-xs font-semibold text-[#B14063] transition hover:bg-[#FFF0F5]"
                    aria-label={`Sao chép ${label.toLowerCase()}`}>
                    {copied ? (
                        <Check className="h-4 w-4" />
                    ) : (
                        <Copy className="h-4 w-4" />
                    )}
                    {copied ? "Đã chép" : "Sao chép"}
                </button>
            ) : null}
        </div>
    );
}
