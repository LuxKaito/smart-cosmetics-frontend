"use client";
export const dynamic = "force-dynamic";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Eye, EyeOff } from "lucide-react";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { LightLogin } from "../../components/ui/sign-in";
import GoogleSignInButton from "../../components/auth/GoogleSignInButton";
import {
    loginUser,
    resendVerificationEmail,
} from "../../services/authService";
import { getErrorMessage } from "../../lib/errors";
import { readRedirectParam } from "../../lib/safeRedirect";
import { readRememberedEmail, saveRememberedEmail } from "../../lib/auth/rememberedEmail";
import { useCartStore } from "../../stores/cartStore";

const loginSchema = z.object({
    email: z.string().email("Email không hợp lệ."),
    password: z.string().min(8, "Mật khẩu tối thiểu 8 ký tự."),
    rememberMe: z.boolean(),
});

export default function LoginPage() {
    const router = useRouter();
    const refreshCart = useCartStore((state) => state.refresh);
    const [redirect, setRedirect] = useState("/");
    const [status, setStatus] = useState<{
        type: "" | "error" | "success";
        message: string;
    }>({ type: "", message: "" });
    const [showResend, setShowResend] = useState(false);
    const [isResending, setIsResending] = useState(false);
    const [showPassword, setShowPassword] = useState(false);

    const {
        register,
        handleSubmit,
        watch,
        setValue,
        formState: { errors, isSubmitting },
    } = useForm<z.infer<typeof loginSchema>>({
        resolver: zodResolver(loginSchema),
        defaultValues: { email: "", password: "", rememberMe: false },
    });

    const emailValue = watch("email");
    const rememberMe = watch("rememberMe");

    // Lần trước có chọn "Ghi nhớ đăng nhập": điền sẵn email và giữ ô đã chọn (đọc sau khi gắn để không lệch với HTML server).
    useEffect(() => {
        const remembered = readRememberedEmail();
        if (!remembered) return;
        setValue("email", remembered);
        setValue("rememberMe", true);
    }, [setValue]);

    useEffect(() => {
        if (typeof window === "undefined") return;
        // `?next=` (trang đặt lịch, …) hoặc `?redirect=` (layout tài khoản, admin): chỉ nhận đường dẫn trong site.
        setRedirect(readRedirectParam(window.location.search));

        // Backend chuyển về /login?error=<mã lỗi> khi đăng nhập Google không thành công
        // (GOOGLE_LOGIN_FAILED, GOOGLE_LOGIN_UNAVAILABLE, USER_BLOCKED).
        const errorParam = new URLSearchParams(window.location.search).get(
            "error",
        );
        const errorMessages: Record<string, string> = {
            forbidden: "Tài khoản của bạn không có quyền truy cập trang này.",
            USER_BLOCKED:
                "Tài khoản đã bị khóa. Vui lòng liên hệ cửa hàng để được hỗ trợ.",
            GOOGLE_LOGIN_UNAVAILABLE:
                "Đăng nhập bằng Google chưa được cấu hình trên hệ thống.",
        };
        // Trang đặt lại mật khẩu chuyển về /login?reset=1 sau khi đổi thành công.
        if (new URLSearchParams(window.location.search).get("reset") === "1") {
            setStatus({
                type: "success",
                message: "Đã đổi mật khẩu, mời đăng nhập lại",
            });
        }
        if (errorParam && errorMessages[errorParam]) {
            setStatus({ type: "error", message: errorMessages[errorParam] });
        } else if (errorParam) {
            setStatus({
                type: "error",
                message:
                    "Đăng nhập Google không thành công. Vui lòng thử lại.",
            });
        }
    }, []);

    useEffect(() => {
        router.prefetch(redirect || "/");
    }, [redirect, router]);

    const resolvePostLoginPath = (role?: string) => {
        // Quản trị viên và nhân viên dùng chung khung /admin (trang Tổng quan hiện khối theo quyền).
        if (role === "admin" || role === "staff") return "/admin";
        return redirect || "/";
    };

    const onSubmit = async (values: z.infer<typeof loginSchema>) => {
        setStatus({ type: "", message: "" });
        setShowResend(false);
        try {
            const email = values.email.trim();
            const result = await loginUser({
                email,
                password: values.password,
                rememberMe: values.rememberMe,
            });
            saveRememberedEmail(values.rememberMe ? email : null);

            toast.success(result?.message || "Đăng nhập thành công.");
            await refreshCart();
            router.replace(resolvePostLoginPath(result?.user?.role));
        } catch (error) {
            const message = getErrorMessage(error, "Đăng nhập thất bại.");
            const needVerify = /xác thực email|xac thuc email/i.test(message);
            setShowResend(needVerify);
            setStatus({ type: "error", message });
            toast.error(message);
        }
    };

    const handleResend = async () => {
        if (!emailValue) {
            setStatus({
                type: "error",
                message: "Vui lòng nhập email trước khi gửi lại xác thực.",
            });
            return;
        }

        setIsResending(true);
        try {
            const response = await resendVerificationEmail({
                email: emailValue.trim(),
            });
            const message =
                response?.message ||
                "Vui lòng kiểm tra email để xác thực tài khoản.";
            setStatus({ type: "success", message });
            toast.success(message);
        } catch (error) {
            const message = getErrorMessage(
                error,
                "Không gửi lại được email xác thực.",
            );
            setStatus({ type: "error", message });
            toast.error(message);
        } finally {
            setIsResending(false);
        }
    };

    return (
        <LightLogin>
            <form className="relative space-y-5" onSubmit={handleSubmit(onSubmit)}>
                <FormField id="login-email" label="Email" error={errors.email?.message}>
                    <input
                        {...register("email")}
                        id="login-email"
                        aria-describedby={errors.email ? "login-email-error" : undefined}
                        type="email"
                        autoComplete="username"
                        aria-invalid={Boolean(errors.email)}
                        placeholder="ten@example.com"
                        className="h-12 w-full rounded-lg border border-gray-200 bg-gray-50 px-4 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 hover:border-gray-300 focus:border-gray-400 focus:bg-white focus:ring-4 focus:ring-lux-pinkLight"
                    />
                </FormField>

                <FormField
                    id="login-password"
                    label="Mật khẩu"
                    error={errors.password?.message}
                    action={
                        <Link
                            href="/forgot-password"
                            className="rounded-sm text-xs font-semibold text-gray-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lux-pink">
                            Quên mật khẩu?
                        </Link>
                    }>
                    <div className="relative">
                        <input
                            {...register("password")}
                            id="login-password"
                            aria-describedby={errors.password ? "login-password-error" : undefined}
                            type={showPassword ? "text" : "password"}
                            autoComplete="current-password"
                            aria-invalid={Boolean(errors.password)}
                            placeholder="Nhập mật khẩu của bạn"
                            className="h-12 w-full rounded-lg border border-gray-200 bg-gray-50 px-4 pr-12 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 hover:border-gray-300 focus:border-gray-400 focus:bg-white focus:ring-4 focus:ring-lux-pinkLight"
                        />
                        <button
                            type="button"
                            onClick={() => setShowPassword((visible) => !visible)}
                            aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                            aria-pressed={showPassword}
                            className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-gray-500 transition hover:text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#F999B7]">
                            {showPassword ? <EyeOff aria-hidden="true" size={18} /> : <Eye aria-hidden="true" size={18} />}
                        </button>
                    </div>
                </FormField>

                <label
                    htmlFor="login-remember"
                    className="flex w-fit cursor-pointer items-center gap-2.5 text-sm text-gray-700">
                    <input
                        {...register("rememberMe")}
                        id="login-remember"
                        type="checkbox"
                        aria-describedby="login-remember-hint"
                        className="size-4 cursor-pointer rounded border-gray-300 accent-[#D9487A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lux-pink focus-visible:ring-offset-2"
                    />
                    Ghi nhớ đăng nhập
                </label>
                <p id="login-remember-hint" className="-mt-3 text-xs text-gray-500">
                    {rememberMe
                        ? "Giữ đăng nhập tối đa 30 ngày và nhớ email trên máy này."
                        : "Không nên chọn trên máy dùng chung: đóng trình duyệt là tự đăng xuất."}
                </p>

                {status.message ? (
                    <div
                        role={status.type === "error" ? "alert" : "status"}
                        className={`rounded-xl border px-4 py-3 text-sm leading-5 ${
                            status.type === "error"
                                ? "border-red-200 bg-red-50 text-red-700"
                                : "border-gray-200 bg-gray-50 text-gray-700"
                        }`}>
                        {status.message}
                    </div>
                ) : null}

                {showResend ? (
                    <button
                        type="button"
                        onClick={handleResend}
                        disabled={isResending}
                        className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60">
                        {isResending
                            ? "Đang gửi lại email xác thực..."
                            : "Gửi lại email xác thực"}
                    </button>
                ) : null}

                <button
                    type="submit"
                    disabled={isSubmitting}
                    className="h-12 w-full rounded-lg bg-lux-pinkLight text-sm font-bold text-gray-900 shadow-sm transition hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lux-pink focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60">
                    {isSubmitting ? "Đang xử lý..." : "Đăng nhập"}
                </button>

                <p className="pt-1 text-center text-sm text-gray-500">
                    Chưa có tài khoản?{" "}
                    <Link
                        href={redirect && redirect !== "/" ? `/register?redirect=${encodeURIComponent(redirect)}` : "/register"}
                        className="font-bold text-gray-700 transition hover:text-gray-900 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F999B7]">
                        Đăng ký ngay
                    </Link>
                </p>

                <div className="flex items-center gap-3 text-xs font-medium text-gray-500">
                    <span aria-hidden="true" className="h-px flex-1 bg-gray-200" />
                    hoặc
                    <span aria-hidden="true" className="h-px flex-1 bg-gray-200" />
                </div>

                <GoogleSignInButton
                    text="signin_with"
                    redirect={redirect}
                    remember={rememberMe}
                    className="!rounded-lg !border-gray-200 !bg-white !text-gray-700 hover:!bg-gray-50"
                />

                <p className="text-center text-xs leading-5 text-gray-500">
                    Khi tiếp tục, bạn đồng ý với{" "}
                    <Link
                        href="/policies/privacy"
                        className="font-semibold text-gray-700 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F999B7]">
                        Chính sách bảo mật
                    </Link>
                    .
                </p>
            </form>
        </LightLogin>
    );
}

function FormField({
    id,
    label,
    error,
    action,
    children,
}: {
    id: string;
    label: string;
    error?: string;
    action?: ReactNode;
    children: ReactNode;
}) {
    return (
        <div className="space-y-1.5">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <label htmlFor={id} className="text-sm font-semibold text-gray-700">{label}</label>
                {action}
            </div>
            {children}
            {error ? <p id={id + "-error"} className="text-xs text-red-600">{error}</p> : null}
        </div>
    );
}
