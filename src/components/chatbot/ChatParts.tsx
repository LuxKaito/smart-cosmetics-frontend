"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { Bot, CalendarCheck2, Droplet, Plus, Sparkles } from "lucide-react";
import type {
    ChatPendingAction,
    ChatbotProduct,
} from "../../services/chatbotService";
import ChatMarkdown from "../../app/chatbot/ChatMarkdown";

export const formatPrice = (value?: number | null) => {
    if (!value) return "Liên hệ";
    return `${value.toLocaleString("vi-VN")}đ`;
};

export const formatThreadDate = (value?: string | null) => {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return new Intl.DateTimeFormat("vi-VN", {
        timeZone: "Asia/Ho_Chi_Minh",
        dateStyle: "short",
        timeStyle: "short",
    }).format(date);
};

export const formatTime = (value?: string) => {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return new Intl.DateTimeFormat("vi-VN", {
        timeZone: "Asia/Ho_Chi_Minh",
        hour: "2-digit",
        minute: "2-digit",
    }).format(date);
};

export function AssistantAvatar({ small = false }: { small?: boolean }) {
    return (
        <div
            className={`grid shrink-0 place-items-center rounded-full bg-white shadow-[0_10px_24px_rgba(249,153,183,0.25)] ring-1 ring-white/70 ${
                small ? "h-8 w-8" : "h-12 w-12"
            }`}>
            <div
                className={`grid place-items-center rounded-full bg-gradient-to-br from-[#FFF7FA] to-[#FFD4E1] text-[#F999B7] ${
                    small ? "h-7 w-7" : "h-10 w-10"
                }`}>
                <Bot className={small ? "h-4 w-4" : "h-5 w-5"} />
            </div>
        </div>
    );
}

function ProductImage({
    product,
    index,
}: {
    product: ChatbotProduct;
    index: number;
}) {
    if (product.image_url) {
        return (
            <div
                className="h-[128px] w-full rounded-[18px] bg-[#FFF7FA] bg-contain bg-center bg-no-repeat transition duration-200 group-hover:scale-[1.02]"
                style={{ backgroundImage: `url(${product.image_url})` }}
                role="img"
                aria-label={product.name}
            />
        );
    }

    return (
        <div className="grid h-[128px] w-full place-items-center rounded-[18px] bg-gradient-to-br from-[#FFF7FA] via-white to-[#FFD4E1] transition duration-200 group-hover:scale-[1.02]">
            {index % 2 === 0 ? (
                <Sparkles className="h-9 w-9 text-[#F999B7]" />
            ) : (
                <Droplet className="h-9 w-9 text-[#F999B7]" />
            )}
        </div>
    );
}

// Liên kết luôn là trang sản phẩm của cửa hàng (/products/{slug}, hoặc /products/SP… rồi tự chuyển hướng), dựng trong
// chatbotService từ product_url của chatbot hoặc mã sản phẩm.
function ProductLink({
    product,
    children,
    className,
}: {
    product: ChatbotProduct;
    children: ReactNode;
    className?: string;
}) {
    if (!product.product_url) {
        return <div className={className}>{children}</div>;
    }

    return (
        <Link
            href={product.product_url}
            className={className}
            aria-label={`Xem chi tiết ${product.name}`}>
            {children}
        </Link>
    );
}

/**
 * Thẻ sản phẩm trợ lý gợi ý. `rail`: hàng ngang cuộn được (khung chat nhỏ);
 * `grid`: lưới nhiều cột (chế độ toàn màn hình).
 */
export function ProductRail({
    products,
    onProductAction,
    layout = "rail",
}: {
    products: ChatbotProduct[];
    onProductAction: (product: ChatbotProduct) => void;
    layout?: "rail" | "grid";
}) {
    const visibleProducts = products.slice(0, layout === "grid" ? 8 : 4);
    if (!visibleProducts.length) return null;

    const listClass =
        layout === "grid"
            ? "grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4"
            : "-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-3 [scrollbar-width:thin]";
    const cardClass =
        layout === "grid"
            ? "flex h-full min-h-[340px] flex-col"
            : "flex h-[376px] min-w-[174px] max-w-[174px] snap-start flex-col sm:min-w-[188px] sm:max-w-[188px]";

    return (
        <div className="mt-3 w-full">
            <div className={listClass}>
                {visibleProducts.map((product, index) => (
                    <article
                        key={`${product.product_id ?? product.name}-${index}`}
                        className={`${cardClass} rounded-[20px] border border-[#FFD4E1] bg-white p-2.5 shadow-[0_12px_28px_rgba(249,153,183,0.12)]`}>
                        <div className="relative overflow-hidden rounded-[18px]">
                            <ProductLink
                                product={product}
                                className="group block outline-none focus-visible:ring-2 focus-visible:ring-[#F999B7]">
                                <ProductImage product={product} index={index} />
                            </ProductLink>
                            {product.badge ? (
                                <span className="absolute left-2 top-2 rounded-full bg-[#F999B7] px-2.5 py-1 text-[9px] font-bold text-white shadow-sm">
                                    {product.badge}
                                </span>
                            ) : null}
                        </div>
                        <div className="mt-3 flex min-h-0 flex-1 flex-col">
                            <ProductLink
                                product={product}
                                className="line-clamp-3 min-h-[54px] text-[13px] font-semibold leading-[18px] text-[#2B1B24] transition hover:text-[#F999B7] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD4E1]">
                                {product.name}
                            </ProductLink>
                            <p className="mt-2 line-clamp-4 min-h-[64px] text-[11px] leading-4 text-[#7A6A70]">
                                {product.summary ||
                                    "LuxBerry sẽ tư vấn thêm nếu bạn cần lọc theo loại da."}
                            </p>
                            <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                                <strong className="text-[13px] text-[#2B1B24]">
                                    {formatPrice(product.price)}
                                </strong>
                                <button
                                    type="button"
                                    onClick={() => onProductAction(product)}
                                    className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#F999B7] text-white shadow-[0_10px_18px_rgba(249,153,183,0.35)] transition hover:scale-105 hover:bg-[#f27fa4] focus:outline-none focus:ring-2 focus:ring-[#FFD4E1]"
                                    aria-label={`Thêm ${product.name} vào giỏ`}>
                                    <Plus className="h-4 w-4" />
                                </button>
                            </div>
                        </div>
                    </article>
                ))}
            </div>
        </div>
    );
}

// Thẻ xác nhận cho thao tác ghi của trợ lý (đặt, đổi, huỷ lịch tư vấn): chỉ thực hiện khi khách đồng ý.
export function ConfirmCard({
    actions,
    busy,
    onDecide,
}: {
    actions: ChatPendingAction[];
    busy: boolean;
    onDecide: (decision: "approve" | "reject", message?: string) => void;
}) {
    const [rejecting, setRejecting] = useState(false);
    const [message, setMessage] = useState("");

    return (
        <section
            aria-label="Cần bạn xác nhận"
            className="rounded-[20px] border border-[#F999B7] bg-white p-4 shadow-[0_12px_28px_rgba(249,153,183,0.16)]">
            <div className="mb-2 flex items-center gap-2 text-sm font-bold text-[#B14063]">
                <CalendarCheck2 className="h-4 w-4" aria-hidden="true" />
                Cần bạn xác nhận
            </div>
            <div className="space-y-2 text-sm leading-relaxed text-[#2B1B24]">
                {actions.map((action, index) => (
                    <ChatMarkdown key={`${action.name}-${index}`}>
                        {action.description}
                    </ChatMarkdown>
                ))}
            </div>

            {rejecting ? (
                <form
                    className="mt-3 space-y-2"
                    onSubmit={(event) => {
                        event.preventDefault();
                        onDecide("reject", message);
                    }}>
                    <label
                        htmlFor="chatbot-reject-message"
                        className="block text-xs font-semibold text-[#7A6A70]">
                        Bạn muốn đổi điều gì?
                    </label>
                    <textarea
                        id="chatbot-reject-message"
                        rows={2}
                        maxLength={500}
                        value={message}
                        onChange={(event) => setMessage(event.target.value)}
                        placeholder="Ví dụ: đổi sang 15h, hoặc chọn ngày khác"
                        className="w-full rounded-xl border border-[#FFD4E1] bg-[#FFF7FA] px-3 py-2 text-sm text-[#2B1B24] outline-none focus:border-[#F999B7]"
                    />
                    <div className="flex flex-wrap gap-2">
                        <button
                            type="submit"
                            disabled={busy}
                            className="rounded-full bg-[#F999B7] px-4 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60">
                            Gửi yêu cầu đổi
                        </button>
                        <button
                            type="button"
                            disabled={busy}
                            onClick={() => setRejecting(false)}
                            className="rounded-full border border-[#FFD4E1] px-4 py-2 text-xs font-semibold text-[#2B1B24] disabled:opacity-60">
                            Quay lại
                        </button>
                    </div>
                </form>
            ) : (
                <div className="mt-3 flex flex-wrap gap-2">
                    <button
                        type="button"
                        disabled={busy}
                        onClick={() => onDecide("approve")}
                        className="rounded-full bg-[#F999B7] px-4 py-2 text-xs font-semibold text-white shadow-[0_10px_18px_rgba(249,153,183,0.35)] disabled:cursor-not-allowed disabled:opacity-60">
                        Xác nhận
                    </button>
                    <button
                        type="button"
                        disabled={busy}
                        onClick={() => setRejecting(true)}
                        className="rounded-full border border-[#FFD4E1] px-4 py-2 text-xs font-semibold text-[#2B1B24] disabled:opacity-60">
                        Chưa, để mình đổi
                    </button>
                </div>
            )}
        </section>
    );
}
