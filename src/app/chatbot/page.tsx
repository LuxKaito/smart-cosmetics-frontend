"use client";

import Header from "../../components/layout/Header";
import ChatbotWidget from "./ChatbotWidget";

/**
 * Trang trợ lý dạng ứng dụng: cao đúng một màn hình (header cửa hàng ở trên, phần còn lại là khung chat), không có
 * footer để ô nhập tin luôn nằm sát đáy. Nút phóng to của khung chat nổi dẫn tới đây, tiếp tục đúng cuộc trò chuyện.
 */
export default function ChatbotPage() {
    return (
        <div className="flex h-dvh flex-col overflow-hidden bg-[#FFF7FA]">
            <Header />
            <main className="flex min-h-0 flex-1 flex-col sm:px-4 sm:pb-4 sm:pt-3">
                <ChatbotWidget variant="page" />
            </main>
        </div>
    );
}
