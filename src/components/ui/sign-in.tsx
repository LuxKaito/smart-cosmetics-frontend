import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import Header from "../layout/Header";
import Footer from "../layout/Footer";

export function LightLogin({
    children,
    title = "Chào mừng bạn trở lại",
    description = "Đăng nhập để tiếp tục vào tài khoản của bạn.",
}: {
    children: ReactNode;
    title?: string;
    description?: string;
}) {
    return (
        <div className="min-h-screen bg-white">
            <Header />
            <main className="flex justify-center bg-white px-4 py-8 text-gray-900 sm:py-12">
                <section
                    aria-labelledby="auth-title"
                    className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-5 shadow-[0_16px_48px_rgba(0,0,0,0.06)] sm:p-8">
                    <div className="mb-7 text-center">
                        <Link
                            href="/"
                            aria-label="LuxBerry Beauty, trang chủ"
                            className="mx-auto mb-5 block w-fit rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lux-pink">
                            <Image src="/Logo_LuxBerry.png" alt="LuxBerry Beauty" width={180} height={49} className="h-auto max-w-full" />
                        </Link>
                        <h1 id="auth-title" className="font-serif text-2xl font-bold sm:text-3xl">
                            {title}
                        </h1>
                        <p className="mt-2 text-sm text-gray-600">
                            {description}
                        </p>
                    </div>
                    {children}
                </section>
            </main>
            <Footer />
        </div>
    );
}
