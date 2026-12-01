"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import Header from "../layout/Header";
import Footer from "../layout/Footer";
import { useAuthStore } from "../../stores/authStore";
import LoginPromptButton from "./LoginPromptButton";
import { type LoginReason, useLoginPromptOnGuest } from "./LoginPromptProvider";

const accountReasons = new Map<string, LoginReason>([
    ["orders", "orders"],
    ["appointments", "appointmentHistory"],
    ["vouchers", "voucher"],
]);

export default function ProtectedPage({ reason, children }: { reason: LoginReason; children: ReactNode }) {
    const pathname = usePathname();
    const accountSection = pathname?.split("/")[2];
    const loginReason = reason === "account" && accountSection
        ? accountReasons.get(accountSection) ?? reason
        : reason;
    const { user, sessionChecked } = useLoginPromptOnGuest(loginReason);
    // Vừa bấm Đăng xuất ở trang này, đang về trang chủ: không mời đăng nhập.
    const signingOut = useAuthStore((state) => state.signOutFrom === pathname);

    if (sessionChecked && user) return children;

    return (
        <div className="page-shell">
            <Header />
            <main className="main-content container py-8">
                {signingOut ? (
                    <p role="status">Đang đăng xuất…</p>
                ) : sessionChecked ? (
                    <section className="catalog-hero">
                        <h1>Bạn cần đăng nhập để tiếp tục</h1>
                        <LoginPromptButton reason={loginReason} className="mt-3 font-semibold text-[#B14063] underline" />
                    </section>
                ) : (
                    <p role="status">Đang kiểm tra phiên đăng nhập…</p>
                )}
            </main>
            <Footer />
        </div>
    );
}
