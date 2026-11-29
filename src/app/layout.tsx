import "./globals.css";
import "../styles/legacy.css";
import "../styles/motion.css";
import "../styles/typography.css";
import "../styles/palette.css";
import "../styles/tactile-button.css";

import type { ReactNode } from "react";
import type { Metadata } from "next";
import { Nunito, Vollkorn, Barlow_Condensed } from "next/font/google";
import AppProviders from "../providers/AppProviders";
import SiteMotion from "../components/layout/SiteMotion";
import ChatbotWidget from "../app/chatbot/ChatbotWidget";
import { ChatProvider } from "../components/chatbot/ChatProvider";

// Chỉ tải sẵn (preload) font của chữ nội dung — chữ màn hình đầu. `subsets` của next/font chỉ quyết định file nào
// được preload (CSS vẫn khai báo mọi bảng chữ); tiếng Việt cần cả "latin" (a–z) lẫn "vietnamese" (dấu).
const siteFont = Nunito({
    subsets: ["latin", "vietnamese"],
    display: "swap",
    variable: "--font-site",
});

// Font tiêu đề (h1, h2) và font chiến dịch: không preload để nhường băng thông cho ảnh LCP; trình duyệt tải khi cần,
// trong lúc chờ hiện font dự phòng (display: swap).
const headingFont = Vollkorn({
    subsets: ["vietnamese"],
    display: "swap",
    preload: false,
    variable: "--font-editorial",
});

const displayFont = Barlow_Condensed({
    subsets: ["vietnamese"],
    weight: ["400", "600", "700"],
    display: "swap",
    preload: false,
    variable: "--font-display",
});

export const metadata: Metadata = {
    // Trang con chỉ đặt phần đầu tiêu đề (ví dụ "Tin tức"); trang không đặt thì dùng tiêu đề mặc định.
    title: {
        default: "LuxBerry Beauty - Mỹ phẩm chính hãng",
        template: "%s | LuxBerry",
    },
    description: "Giao diện trang chủ mỹ phẩm",
    // Địa chỉ website công khai (link tuyệt đối của ảnh/OG); nhúng lúc build qua NEXT_PUBLIC_SITE_URL.
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
};

export default function RootLayout({ children }: { children: ReactNode }) {
    return (
        <html lang="vi" className={`${siteFont.variable} ${headingFont.variable} ${displayFont.variable}`} suppressHydrationWarning>
            <body className="font-sans antialiased" suppressHydrationWarning>
                <AppProviders>
                    {/* Một cuộc trò chuyện chung cho khung chat nổi và trang /chatbot. */}
                    <ChatProvider>
                        {children}
                        <SiteMotion />
                        <ChatbotWidget />
                    </ChatProvider>
                </AppProviders>
            </body>
        </html>
    );
}
