"use client";
export const dynamic = "force-dynamic";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import Header from "../../components/layout/Header";
import Footer from "../../components/layout/Footer";
import TactileButton from "../../components/ui/TactileButton";
import PasswordStrengthMeter from "../../components/auth/PasswordStrengthMeter";
import { resetPassword } from "../../services/authService";
import { getApiErrorInfo, getErrorMessage } from "../../lib/errors";
import { newPasswordField } from "../../lib/passwordRules";

const resetSchema = z
    .object({
        newPassword: newPasswordField,
        confirmPassword: z.string().min(1, "Vui lòng nhập lại mật khẩu."),
    })
    .refine((data) => data.newPassword === data.confirmPassword, {
        path: ["confirmPassword"],
        message: "Mật khẩu xác nhận chưa khớp.",
    });

type PageState = "checking" | "form" | "invalid";

export default function ResetPasswordPage() {
    const router = useRouter();
    const [token, setToken] = useState("");
    const [pageState, setPageState] = useState<PageState>("checking");
    const [errorMessage, setErrorMessage] = useState("");

    const {
        register,
        handleSubmit,
        watch,
        formState: { errors, isSubmitting },
    } = useForm<z.infer<typeof resetSchema>>({
        resolver: zodResolver(resetSchema),
        defaultValues: { newPassword: "", confirmPassword: "" },
    });
    const newPassword = watch("newPassword");

    useEffect(() => {
        if (typeof window === "undefined") return;
        const tokenParam =
            new URLSearchParams(window.location.search).get("token") || "";
        setToken(tokenParam.trim());
        setPageState(tokenParam.trim() ? "form" : "invalid");
    }, []);

    const onSubmit = async (values: z.infer<typeof resetSchema>) => {
        setErrorMessage("");
        try {
            await resetPassword({ token, newPassword: values.newPassword });
            toast.success("Đã đổi mật khẩu, mời đăng nhập lại");
            router.replace("/login?reset=1");
        } catch (error) {
            // Link sai, hết hạn hoặc đã dùng: một mã lỗi chung, khách cần xin link mới.
            if (getApiErrorInfo(error).code === "RESET_TOKEN_INVALID") {
                setPageState("invalid");
                return;
            }
            // Lỗi khác (mạng, máy chủ tạm lỗi): giữ form để thử lại, link vẫn còn dùng được.
            const message = getErrorMessage(
                error,
                "Không đổi được mật khẩu. Vui lòng thử lại.",
            );
            setErrorMessage(message);
            toast.error(message);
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
                            Đặt lại mật khẩu
                        </h1>

                        {pageState === "invalid" ? (
                            <div className="mt-6 space-y-4">
                                <div
                                    role="alert"
                                    className="rounded-2xl border border-[#f0a3b6] bg-[#fff3f7] px-4 py-4 text-sm text-[#b14063]">
                                    <p className="font-semibold">
                                        Link đặt lại mật khẩu không còn dùng
                                        được.
                                    </p>
                                    <p className="mt-2">
                                        Link có thể đã hết hạn (sau 30 phút),
                                        đã được dùng, hoặc đã có link mới hơn
                                        được gửi tới email của bạn. Mỗi link
                                        chỉ dùng được một lần, hãy yêu cầu một
                                        link mới.
                                    </p>
                                </div>
                                <TactileButton href="/forgot-password" fullWidth>
                                    Gửi lại link
                                </TactileButton>
                            </div>
                        ) : (
                            <>
                                <p className="mt-2 text-sm text-[#7A6A70]">
                                    Đặt mật khẩu mới cho tài khoản của bạn. Sau
                                    khi đổi, mọi thiết bị đang đăng nhập sẽ
                                    được đăng xuất.
                                </p>
                                <form
                                    className="mt-6 space-y-4"
                                    noValidate
                                    onSubmit={handleSubmit(onSubmit)}>
                                    <FormField
                                        label="Mật khẩu mới"
                                        error={errors.newPassword?.message}>
                                        <input
                                            {...register("newPassword")}
                                            type="password"
                                            autoComplete="new-password"
                                            placeholder="Nhập mật khẩu mới"
                                            aria-invalid={Boolean(
                                                errors.newPassword,
                                            )}
                                            className="h-12 w-full rounded-2xl border border-[#FFD4E1] bg-white px-4 outline-none focus:border-[#F999B7]"
                                        />
                                        <PasswordStrengthMeter
                                            value={newPassword}
                                        />
                                    </FormField>

                                    <FormField
                                        label="Nhập lại mật khẩu mới"
                                        error={errors.confirmPassword?.message}>
                                        <input
                                            {...register("confirmPassword")}
                                            type="password"
                                            autoComplete="new-password"
                                            placeholder="Nhập lại mật khẩu mới"
                                            aria-invalid={Boolean(
                                                errors.confirmPassword,
                                            )}
                                            className="h-12 w-full rounded-2xl border border-[#FFD4E1] bg-white px-4 outline-none focus:border-[#F999B7]"
                                        />
                                    </FormField>

                                    {errorMessage ? (
                                        <div className="rounded-2xl border border-[#f0a3b6] bg-[#fff3f7] px-4 py-3 text-sm text-[#b14063]">
                                            {errorMessage}
                                        </div>
                                    ) : null}

                                    <TactileButton
                                        type="submit"
                                        disabled={
                                            isSubmitting ||
                                            pageState === "checking"
                                        }
                                        fullWidth>
                                        {isSubmitting
                                            ? "Đang xử lý..."
                                            : "Đổi mật khẩu"}
                                    </TactileButton>
                                </form>
                            </>
                        )}

                        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 text-sm text-[#7A6A70]">
                            <Link
                                href="/login"
                                className="hover:text-[#F999B7]">
                                Quay lại đăng nhập
                            </Link>
                            <Link
                                href="/forgot-password"
                                className="font-semibold text-[#F999B7]">
                                Quên mật khẩu?
                            </Link>
                        </div>
                    </div>
                </section>
            </main>
            <Footer />
        </div>
    );
}

function FormField({
    label,
    error,
    children,
}: {
    label: string;
    error?: string;
    children: ReactNode;
}) {
    return (
        <label className="block">
            <span className="mb-2 block text-sm font-medium">{label}</span>
            {children}
            {error ? (
                <span className="mt-1 block text-xs text-[#b14063]">
                    {error}
                </span>
            ) : null}
        </label>
    );
}
