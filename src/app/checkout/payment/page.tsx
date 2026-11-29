"use client";
export const dynamic = "force-dynamic";

import Link from "next/link";
import { ALL_PRODUCTS_HREF } from "../../../lib/catalogLinks";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Clock3, LockKeyhole, PhoneCall, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import Header from "../../../components/layout/Header";
import Footer from "../../../components/layout/Footer";
import CancelPaymentDialog from "../../../components/checkout/CancelPaymentDialog";
import CopyButton from "../../../components/ui/CopyButton";
import {
    cancelOrderPayment,
    fetchOrderById,
    fetchOrderPayment,
    type OrderPaymentInfo,
} from "../../../services/orderService";
import { isPaymentExpired } from "../../../components/orders/orderStatus";
import { useShopInfo } from "../../../hooks/useShopInfo";
import { toTelHref } from "../../../services/shopService";
import { ApiError, getApiErrorInfo, getErrorMessage } from "../../../lib/errors";

const POLL_INTERVAL_MS = 3000;
// Sau khi đồng hồ về 0, hỏi thêm một lúc để nhận kết luận của máy chủ (tiền có thể về sát giờ).
const EXPIRED_GRACE_MS = 60_000;
// Còn dưới mốc này thì đồng hồ đổi sang màu cảnh báo.
const COUNTDOWN_WARNING_MS = 2 * 60_000;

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

const formatTime = (value: string) =>
    new Intl.DateTimeFormat("vi-VN", { timeStyle: "short", dateStyle: "short" }).format(new Date(value));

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
    const [cancelOpen, setCancelOpen] = useState(false);
    const [cancelling, setCancelling] = useState(false);
    const [cancelError, setCancelError] = useState("");
    // Backend báo đã nhận tiền (409): thôi hiện nút huỷ dù số đã nhận chưa kịp cập nhật trên trang.
    const [cancelBlocked, setCancelBlocked] = useState(false);
    const hasLoadedRef = useRef(false);
    // Đang huỷ hoặc đã huỷ xong: vòng hỏi không chuyển trang thay cho luồng huỷ.
    const cancellingRef = useRef(false);
    const { data: shopInfo } = useShopInfo();
    const hotline = shopInfo?.shop.hotline || "";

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
                    if (cancellingRef.current) return;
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
    const displayOrderCode = payment?.orderCode || orderCode;
    const transferContent = payment?.transferContent || payment?.orderCode || "";
    // Chỉ huỷ được khi cửa hàng chưa nhận đồng nào (backend trả 409 PAYMENT_CANNOT_BE_CANCELLED nếu đã nhận).
    const canCancel = paidAmount === 0 && !isOverdue && !cancelBlocked;
    const orderHref = orderCode
        ? `/account/orders/${encodeURIComponent(orderCode)}`
        : "/account/orders";

    const handleCancel = async () => {
        if (!displayOrderCode) return;
        setCancelling(true);
        setCancelError("");
        cancellingRef.current = true;
        try {
            await cancelOrderPayment(displayOrderCode);
            setCancelOpen(false);
            toast.success("Đã huỷ thanh toán, đơn hàng đã được huỷ.");
            router.replace(orderHref);
        } catch (error) {
            cancellingRef.current = false;
            const { code, status } = getApiErrorInfo(error);
            if (code === "PAYMENT_CANNOT_BE_CANCELLED") {
                setCancelBlocked(true);
                setCancelError(
                    "Cửa hàng đã nhận tiền cho đơn này nên không huỷ được. Trang sẽ tiếp tục cập nhật khi nhận đủ tiền.",
                );
            } else if (status === 404) {
                setCancelError("Không tìm thấy đơn hàng này trong tài khoản của bạn.");
            } else {
                setCancelError(getErrorMessage(error, "Không huỷ được thanh toán, vui lòng thử lại."));
            }
        } finally {
            setCancelling(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#FFF7FA] text-[#2B1B24]">
            <Header />
            <main className="mx-auto max-w-5xl px-4 py-6 md:py-8">
                <section className="rounded-[28px] bg-white p-5 shadow-[0_10px_30px_rgba(249,153,183,0.15)] md:p-8">
                    <h1 className="text-center text-2xl font-bold md:text-3xl">
                        Thanh toán chuyển khoản
                    </h1>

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
                                    className="rounded-2xl bg-[#B14063] px-5 py-3 text-sm font-semibold text-white">
                                    Xem đơn hàng
                                </Link>
                                <Link
                                    href={ALL_PRODUCTS_HREF}
                                    className="rounded-2xl border border-[#FFD4E1] px-5 py-3 text-sm font-semibold text-[#2B1B24]">
                                    Tiếp tục mua sắm
                                </Link>
                            </div>
                        </div>
                    ) : null}

                    {state === "waiting" && payment ? (
                        <>
                            {/* Trạng thái + đồng hồ: trang tự hỏi máy chủ mỗi 3 giây, không có nút "Tôi đã chuyển khoản". */}
                            <div className="mx-auto mt-5 flex max-w-3xl flex-col items-center gap-3 sm:flex-row sm:justify-between">
                                <p
                                    className="inline-flex items-center gap-2 text-sm font-semibold text-[#5F5056]"
                                    role="status"
                                    aria-live="polite">
                                    {isOverdue ? (
                                        <>
                                            <LockKeyhole className="h-4 w-4 text-[#B14063]" aria-hidden="true" />
                                            Đã hết thời gian thanh toán — đang kiểm tra lần cuối...
                                        </>
                                    ) : (
                                        <>
                                            <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
                                                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75 motion-reduce:animate-none" />
                                                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
                                            </span>
                                            Đang chờ thanh toán — trang tự cập nhật khi tiền về
                                        </>
                                    )}
                                </p>
                                {dueTime && !isOverdue ? (
                                    <div
                                        className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm font-semibold ${
                                            remainingMs <= COUNTDOWN_WARNING_MS
                                                ? "border-rose-200 bg-rose-50 text-rose-700"
                                                : "border-amber-200 bg-amber-50 text-amber-800"
                                        }`}
                                        role="timer"
                                        aria-live="off"
                                        aria-label={`Thời gian còn lại ${formatCountdown(remainingMs)}`}>
                                        <Clock3 className="h-4 w-4" aria-hidden="true" />
                                        Còn lại
                                        <span className="font-mono text-base tabular-nums">{formatCountdown(remainingMs)}</span>
                                    </div>
                                ) : null}
                            </div>

                            {pollWarning ? (
                                <p className="mx-auto mt-3 max-w-xl text-center text-xs text-[#7A6A70]">
                                    {pollWarning}
                                </p>
                            ) : null}

                            <div className="mx-auto mt-5 grid max-w-3xl gap-5 md:grid-cols-[300px_1fr] md:gap-6">
                                <div className="flex flex-col items-center self-start rounded-2xl border border-[#FFD4E1] bg-[#FFF7FA] p-4">
                                    <div className="relative h-[240px] w-[240px] overflow-hidden rounded-xl bg-white">
                                        {payment.qrUrl ? (
                                            // eslint-disable-next-line @next/next/no-img-element
                                            <img
                                                src={payment.qrUrl}
                                                alt={`Mã QR chuyển khoản ${formatCurrency(amountToPay)} cho đơn ${displayOrderCode}`}
                                                className={`h-full w-full object-contain transition ${isOverdue ? "scale-95 opacity-20 blur-sm" : ""}`}
                                                aria-hidden={isOverdue}
                                            />
                                        ) : (
                                            <div className="grid h-full w-full place-items-center p-4 text-center text-sm text-[#7A6A70]">
                                                Chưa có mã QR, vui lòng chuyển khoản theo thông tin bên cạnh.
                                            </div>
                                        )}
                                        {isOverdue ? (
                                            <div className="absolute inset-0 grid place-items-center bg-white/70 p-4 text-center">
                                                <div>
                                                    <LockKeyhole className="mx-auto h-8 w-8 text-[#B14063]" aria-hidden="true" />
                                                    <p className="mt-2 text-sm font-bold text-[#B14063]">Mã QR đã hết hạn</p>
                                                    <p className="mt-1 text-xs text-[#5F5056]">
                                                        Vui lòng không chuyển khoản theo mã này nữa.
                                                    </p>
                                                </div>
                                            </div>
                                        ) : null}
                                    </div>
                                    <p className="mt-3 text-center text-xs text-[#7A6A70]">
                                        {isOverdue
                                            ? "Nếu bạn vừa chuyển, hệ thống vẫn đang kiểm tra trong ít phút."
                                            : "Mở ứng dụng ngân hàng và quét mã để điền sẵn số tiền, nội dung."}
                                    </p>
                                    <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                                        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                                        Xác nhận tự động khi tiền về
                                    </p>
                                </div>

                                <div className="space-y-3">
                                    <div className="grid grid-cols-2 gap-3">
                                        <div className="rounded-2xl border border-[#FFD4E1] bg-[#FFF7FA] p-4">
                                            <p className="text-sm text-[#7A6A70]">Mã đơn</p>
                                            <p className="mt-1 font-mono text-base font-semibold">{displayOrderCode}</p>
                                        </div>
                                        <div className="rounded-2xl border border-[#FFD4E1] bg-[#FFF7FA] p-4">
                                            <p className="text-sm text-[#7A6A70]">Tổng tiền</p>
                                            <p className="mt-1 text-base font-semibold">{formatCurrency(payment.amount)}</p>
                                        </div>
                                    </div>
                                    {isPartlyPaid ? (
                                        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                                            <p className="font-semibold">Bạn đã chuyển một phần, vui lòng chuyển nốt phần còn thiếu.</p>
                                            <div className="mt-3 grid grid-cols-2 gap-3">
                                                <div>
                                                    <p className="text-xs">Đã nhận</p>
                                                    <p className="font-semibold text-emerald-700">{formatCurrency(paidAmount)}</p>
                                                </div>
                                                <div>
                                                    <p className="text-xs">Còn thiếu</p>
                                                    <p className="font-semibold text-[#B14063]">{formatCurrency(remainingAmount)}</p>
                                                </div>
                                            </div>
                                            <div
                                                className="mt-3 h-2 overflow-hidden rounded-full bg-white"
                                                role="progressbar"
                                                aria-label="Đã thanh toán"
                                                aria-valuemin={0}
                                                aria-valuemax={payment.amount}
                                                aria-valuenow={paidAmount}>
                                                <div
                                                    className="h-full rounded-full bg-emerald-500"
                                                    style={{ width: `${Math.min(100, (paidAmount / (payment.amount || 1)) * 100)}%` }}
                                                />
                                            </div>
                                        </div>
                                    ) : null}
                                    <dl className="space-y-3">
                                    <PaymentRow
                                        label={isPartlyPaid ? "Số tiền cần chuyển nốt" : "Số tiền cần chuyển"}
                                        value={formatCurrency(amountToPay)}
                                        copyValue={isOverdue ? "" : String(amountToPay || "")}
                                        copyLabel="số tiền"
                                        highlight
                                    />
                                    <PaymentRow
                                        label="Mã thanh toán (nội dung chuyển khoản)"
                                        value={transferContent}
                                        copyValue={isOverdue ? "" : transferContent}
                                        copyLabel="mã thanh toán"
                                        highlight
                                        mono
                                    />
                                    <PaymentRow
                                        label="Ngân hàng"
                                        value={payment.bankName || payment.bankCode || "--"}
                                    />
                                    <PaymentRow
                                        label="Số tài khoản"
                                        value={payment.accountNumber || "--"}
                                        copyValue={isOverdue ? "" : payment.accountNumber || ""}
                                        copyLabel="số tài khoản"
                                        mono
                                    />
                                    <PaymentRow
                                        label="Chủ tài khoản"
                                        value={payment.accountName || "--"}
                                    />
                                    </dl>
                                    <p className="text-xs leading-5 text-[#7A6A70]">
                                        Nhập đúng số tiền và mã thanh toán để đơn được ghi nhận tự động.
                                        {payment.dueAt ? ` Hạn thanh toán: ${formatTime(payment.dueAt)}.` : ""}
                                    </p>
                                </div>
                            </div>

                            {hotline ? (
                                <p className="mx-auto mt-5 flex max-w-3xl items-start gap-2 rounded-2xl bg-[#FFF7FA] px-4 py-3 text-sm text-[#5F5056]">
                                    <PhoneCall className="mt-0.5 h-4 w-4 shrink-0 text-[#B14063]" aria-hidden="true" />
                                    <span>
                                        Đã chuyển mà sau 5 phút chưa cập nhật? Gọi{" "}
                                        <a href={toTelHref(hotline)} className="font-semibold text-[#B14063] underline underline-offset-2">
                                            {hotline}
                                        </a>{" "}
                                        kèm mã đơn <strong className="font-mono">{displayOrderCode}</strong>.
                                    </span>
                                </p>
                            ) : null}

                            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                                <Link
                                    href={orderHref}
                                    className="rounded-2xl border border-[#FFD4E1] px-5 py-3 text-sm font-semibold text-[#2B1B24] hover:bg-[#FFF7FA]">
                                    Xem đơn hàng
                                </Link>
                                {canCancel ? (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setCancelError("");
                                            setCancelOpen(true);
                                        }}
                                        className="rounded-2xl px-5 py-3 text-sm font-semibold text-[#BE123C] hover:bg-[#FFF1F2]">
                                        Huỷ thanh toán
                                    </button>
                                ) : null}
                            </div>
                        </>
                    ) : null}
                </section>
            </main>
            <Footer />
            <CancelPaymentDialog
                open={cancelOpen}
                orderCode={displayOrderCode}
                submitting={cancelling}
                error={cancelError}
                onClose={() => setCancelOpen(false)}
                onConfirm={() => void handleCancel()}
            />
        </div>
    );
}

function PaymentRow({
    label,
    value,
    copyValue,
    copyLabel,
    highlight = false,
    mono = false,
}: {
    label: string;
    value: string;
    copyValue?: string;
    copyLabel?: string;
    highlight?: boolean;
    mono?: boolean;
}) {
    return (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#FFD4E1] bg-[#FFF7FA] p-4">
            <div className="min-w-0">
                <dt className="text-sm text-[#7A6A70]">{label}</dt>
                <dd
                    className={`mt-1 break-words font-semibold ${highlight ? "text-lg text-[#B14063]" : "text-base"} ${
                        mono ? "font-mono tracking-wide" : ""
                    }`}>
                    {value}
                </dd>
            </div>
            {copyValue ? <CopyButton value={copyValue} label={copyLabel || label.toLowerCase()} /> : null}
        </div>
    );
}
