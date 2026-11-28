"use client";

import Header from "../../components/layout/Header";
import Footer from "../../components/layout/Footer";
import ChatbotWidget from "./ChatbotWidget";

export default function ChatbotPage() {
    return (
        <div className="page-shell bg-[#FFF7FA]">
            <Header />
            <main className="container grid gap-4 py-6">
                <section className="max-w-2xl">
                    <p className="text-sm font-bold uppercase tracking-[0.12em] text-[#F999B7]">
                        Trợ lý AI
                    </p>
                    <h1 className="mt-2 text-3xl font-bold text-[#2B1B24]">
                        LuxBerry Assistant
                    </h1>
                    <p className="mt-2 text-sm text-[#7A6A70]">
                        Hỏi về sản phẩm, loại da, đơn hàng hay đặt lịch tư vấn. Trợ lý dùng đúng tài
                        khoản bạn đang đăng nhập ở cửa hàng.
                    </p>
                </section>
                <ChatbotWidget variant="page" />
            </main>
            <Footer />
        </div>
    );
}
