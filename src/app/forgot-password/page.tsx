"use client";
export const dynamic = "force-dynamic";

import Link from "next/link";
import { useEffect, useState } from "react";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import Header from "../../components/layout/Header";
import Footer from "../../components/layout/Footer";
import TactileButton from "../../components/ui/TactileButton";
import { requestPasswordReset } from "../../services/authService";
import { getErrorMessage } from "../../lib/errors";

/** Câu trả lời chung của BFF; dùng khi phản hồi không có message. */
const SENT_MESSAGE =
    "Nếu email có tài khoản, chúng tôi đã gửi link đặt lại mật khẩu";
/** Cùng khoảng cách tối thiểu giữa hai thư mà máy chủ áp cho một email. */
const RESEND_SECONDS = 60;

const forgotSchema = z.object({
    email: z
        .string()
        .trim()
        .min(1, "Vui lòng nhập email.")
        .email("Email không hợp lệ."),
});

export default function ForgotPasswordPage() {
    const [sentTo, setSentTo] = useState("");
    const [sentMessage, setSentMessage] = useState("");
    const [errorMessage, setErrorMessage] = useState("");
    const [cooldown, setCooldown] = useState(0);
    const [isResending, setIsResending] = useState(false);

    const {
        register,
        handleSubmit,
        formState: { errors, isSubmitting },
    } = useForm<z.infer<typeof forgotSchema>>({
        resolver: zodResolver(forgotSchema),
        defaultValues: { email: "" },
    });

    useEffect(() => {
        if (cooldown <= 0) return;
        const timer = window.setTimeout(() => setCooldown((s) => s - 1), 1000);
        return () => window.clearTimeout(timer);
    }, [cooldown]);

    const send = async (email: string) => {
        setErrorMessage("");
        try {
            const response = await requestPasswordReset({ email });
            const message = response?.message || SENT_MESSAGE;
            setSentTo(email);
            setSentMessage(message);
            setCooldown(RESEND_SECONDS);
            toast.success(message);
        } catch (error) {
            const message = getErrorMessage(
                error,
                "Không gửi được yêu cầu. Vui lòng thử lại.",
            );
            setErrorMessage(message);
            toast.error(message);
        }
    };

    const onSubmit = (values: z.infer<typeof forgotSchema>) =>
        send(values.email.trim().toLowerCase());

    const handleResend = async () => {
        if (!sentTo || cooldown > 0) return;
        setIsResending(true);
        try {
            await send(sentTo);
        } finally {
            setIsResending(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#FFF7FA] text-[#2B1B24]">
            <Header />
            <main className="mx-auto max-w-3xl px-4 py-8 md:py-12">
                <section className="rounded-[28px] bg-white p-5 shadow-[0_10px_30px_rgba(249,153,183,0.15)] sm:p-8 md:p-10">
                    <div className="mx-auto max-w-md">
                        <p className="text-sm font-semibold text-[#7A6A70]">
                            LuxBerry Beauty
                        </p>
                        <h1 className="mt-2 text-3xl font-bold">
                            Quên mật khẩu
                        </h1>
                        <p className="mt-2 text-sm text-[#7A6A70]">
                            Nhập email bạn dùng để đăng nhập. Chúng tôi sẽ gửi
                            một link để bạn đặt mật khẩu mới, link có hiệu lực
                            trong 30 phút.
                        </p>

                        {sentTo ? (
                            <div className="mt-6 space-y-4">
                                <div
                                    role="status"
                                    className="rounded-2xl border border-[#FFD4E1] bg-[#FFF7FA] px-4 py-4 text-sm text-[#2B1B24]">
                                    <p className="font-semibold">
                                        {sentMessage}
                                    </p>
                                    <p className="mt-2 text-[#7A6A70]">
                                        Hãy kiểm tra hộp thư của{" "}
                                        <span className="break-all font-semibold text-[#2B1B24]">
                                            {sentTo}
                                        </span>
                                        , kể cả mục Spam hoặc Quảng cáo.
                                    </p>
                                </div>

                                {errorMessage ? (
                                    <div className="rounded-2xl border border-[#f0a3b6] bg-[#fff3f7] px-4 py-3 text-sm text-[#b14063]">
                                        {errorMessage}
                                    </div>
                                ) : null}

                                <button
                                    type="button"
                                    onClick={handleResend}
                                    disabled={cooldown > 0 || isResending}
                                    className="h-12 w-full rounded-2xl border border-[#FFD4E1] bg-white px-4 text-sm font-semibold text-[#2B1B24] transition hover:border-[#F999B7] disabled:cursor-not-allowed disabled:opacity-60">
                                    {isResending
                                        ? "Đang gửi lại..."
                                        : cooldown > 0
                                          ? `Gửi lại (${cooldown} giây)`
                                          : "Gửi lại"}
                                </button>

                                <button
                                    type="button"
                                    onClick={() => {
                                        setSentTo("");
                                        setSentMessage("");
                                        setErrorMessage("");
                                    }}
                                    className="w-full text-center text-sm text-[#7A6A70] hover:text-[#F999B7]">
                                    Dùng email khác
                                </button>
                            </div>
                        ) : (
                            <form
                                className="mt-6 space-y-4"
                                noValidate
                                onSubmit={handleSubmit(onSubmit)}>
                                <label className="block">
                                    <span className="mb-2 block text-sm font-medium">
                                        Email
                                    </span>
                                    <input
                                        {...register("email")}
                                        type="email"
                                        autoComplete="email"
                                        placeholder="Nhập email"
                                        aria-invalid={Boolean(errors.email)}
                                        className="h-12 w-full rounded-2xl border border-[#FFD4E1] bg-white px-4 outline-none focus:border-[#F999B7]"
                                    />
                                    {errors.email?.message ? (
                                        <span className="mt-1 block text-xs text-[#b14063]">
                                            {errors.email.message}
                                        </span>
                                    ) : null}
                                </label>

                                {errorMessage ? (
                                    <div className="rounded-2xl border border-[#f0a3b6] bg-[#fff3f7] px-4 py-3 text-sm text-[#b14063]">
                                        {errorMessage}
                                    </div>
                                ) : null}

                                <TactileButton
                                    type="submit"
                                    disabled={isSubmitting}
                                    fullWidth>
                                    {isSubmitting
                                        ? "Đang gửi..."
                                        : "Gửi link đặt lại mật khẩu"}
                                </TactileButton>
                            </form>
                        )}

                        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 text-sm text-[#7A6A70]">
                            <Link
                                href="/login"
                                className="hover:text-[#F999B7]">
                                Quay lại đăng nhập
                            </Link>
                            <Link
                                href="/register"
                                className="font-semibold text-[#F999B7]">
                                Đăng ký tài khoản
                            </Link>
                        </div>
                    </div>
                </section>
            </main>
            <Footer />
        </div>
    );
}
