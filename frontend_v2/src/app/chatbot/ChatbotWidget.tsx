"use client";

import ChatShell from "../../components/chatbot/ChatShell";

/**
 * Trợ lý LuxBerry. `floating` (mặc định, gắn ở layout gốc): nút tròn → khung nhỏ → toàn màn hình.
 * `page`: trang /chatbot, bố cục rộng nằm trong trang. Chi tiết: components/chatbot/ChatShell.tsx.
 */
export default function ChatbotWidget({
    variant = "floating",
}: {
    variant?: "floating" | "page";
}) {
    return <ChatShell variant={variant} />;
}
