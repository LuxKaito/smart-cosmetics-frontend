"use client";

import { useState } from "react";
import { Bot, CalendarCheck2 } from "lucide-react";
import type {
    ChatPendingAction,
    ChatbotProduct,
} from "../../services/chatbotService";
import ChatMarkdown from "../../app/chatbot/ChatMarkdown";
import ProductCard from "../ui/ProductCard";
import { toShopProduct } from "../../lib/chatbot/chatProduct";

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

/**
 * Thẻ sản phẩm trợ lý gợi ý, dùng chung thẻ ProductCard của trang chủ (thương hiệu, giá gạch, % giảm, đánh giá, đã bán,
 * yêu thích, thêm giỏ). `rail`: hàng ngang cuộn được (khung chat nhỏ); `grid`: lưới nhiều cột (chế độ toàn màn hình).
 */
export function ProductRail({
    products,
    layout = "rail",
}: {
    products: ChatbotProduct[];
    layout?: "rail" | "grid";
}) {
    const visibleProducts = products.slice(0, layout === "grid" ? 8 : 4);
    if (!visibleProducts.length) return null;

    const listClass =
        layout === "grid"
            ? "grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4"
            : "-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-3 [scrollbar-width:thin]";
    const itemClass = layout === "grid" ? "min-w-0" : "w-[188px] shrink-0 snap-start";

    return (
        <div className="mt-3 w-full">
            <div className={listClass}>
                {visibleProducts.map((product, index) => (
                    <div key={`${product.product_id ?? product.name}-${index}`} className={itemClass}>
                        <ProductCard item={toShopProduct(product)} realDataOnly showOfficialBadge sizes="188px" />
                    </div>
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
