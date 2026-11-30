"use client";
export const dynamic = "force-dynamic";

import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { LightLogin } from "../../components/ui/sign-in";
import GoogleSignInButton from "../../components/auth/GoogleSignInButton";
import { registerUser } from "../../services/authService";
import { getErrorMessage } from "../../lib/errors";
import { readRedirectParam } from "../../lib/safeRedirect";
import { newPasswordField } from "../../lib/passwordRules";
import PasswordStrengthMeter from "../../components/auth/PasswordStrengthMeter";

const registerSchema = z
    .object({
        name: z.string().min(2, "Vui lòng nhập họ và tên."),
        email: z.string().email("Email không hợp lệ."),
        password: newPasswordField,
        confirmPassword: z.string().min(8, "Vui lòng xác nhận mật khẩu."),
    })
    .refine((data) => data.password === data.confirmPassword, {
        path: ["confirmPassword"],
        message: "Mật khẩu xác nhận chưa khớp.",
    });

export default function RegisterPage() {
    const [redirect, setRedirect] = useState("/");
    const [statusMessage, setStatusMessage] = useState("");
    const [isRegistered, setIsRegistered] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const {
        register,
        handleSubmit,
        watch,
        formState: { errors, isSubmitting },
    } = useForm<z.infer<typeof registerSchema>>({
        resolver: zodResolver(registerSchema),
        defaultValues: {
            name: "",
            email: "",
            password: "",
            confirmPassword: "",
        },
    });

    const passwordValue = watch("password");

    useEffect(() => {
        if (typeof window === "undefined") return;
        setRedirect(readRedirectParam(window.location.search));
    }, []);

    const onSubmit = async (values: z.infer<typeof registerSchema>) => {
        setStatusMessage("");
        try {
            const response = await registerUser({
                name: values.name.trim(),
                email: values.email.trim(),
                password: values.password,
            });

            const message =
                response?.message ||
                "Đăng ký thành công. Vui lòng kiểm tra email để xác thực tài khoản.";
            setStatusMessage(message);
            setIsRegistered(true);
            toast.success(message);
        } catch (error) {
            const message = getErrorMessage(error, "Đăng ký thất bại.");
            setStatusMessage(message);
            setIsRegistered(false);
            toast.error(message);
        }
    };

    const loginHref = redirect === "/" ? "/login" : `/login?next=${encodeURIComponent(redirect)}`;

    return (
        <LightLogin title="Đăng ký tài khoản" description="Tạo tài khoản để mua sắm tại LuxBerry.">
            <form className="space-y-5" onSubmit={handleSubmit(onSubmit)}>
                <FormField id="register-name" label="Họ và tên" error={errors.name?.message}>
                    <input {...register("name")} id="register-name" autoComplete="name"
                        placeholder="Nhập họ và tên" className={inputClassName}
                        aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? "register-name-error" : undefined} />
                </FormField>

                <FormField id="register-email" label="Email" error={errors.email?.message}>
                    <input {...register("email")} id="register-email" type="email" autoComplete="email"
                        placeholder="ten@example.com" className={inputClassName}
                        aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? "register-email-error" : undefined} />
                </FormField>

                <FormField id="register-password" label="Mật khẩu" error={errors.password?.message}>
                    <div className="relative">
                        <input {...register("password")} id="register-password"
                            type={showPassword ? "text" : "password"} autoComplete="new-password"
                            placeholder="Nhập mật khẩu" className={inputClassName + " pr-12"}
                            aria-invalid={Boolean(errors.password)} aria-describedby={errors.password ? "register-password-error" : undefined} />
                        <button
                            type="button"
                            aria-label="Hiện mật khẩu và mật khẩu xác nhận"
                            aria-pressed={showPassword}
                            onClick={() => setShowPassword((visible) => !visible)}
                            className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-r-lg text-gray-500 hover:text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-lux-pink">
                            {showPassword ? <EyeOff aria-hidden="true" size={18} /> : <Eye aria-hidden="true" size={18} />}
                        </button>
                    </div>
                    <PasswordStrengthMeter value={passwordValue} />
                </FormField>

                <FormField id="register-confirm-password" label="Xác nhận mật khẩu" error={errors.confirmPassword?.message}>
                    <input {...register("confirmPassword")} id="register-confirm-password"
                        type={showPassword ? "text" : "password"} autoComplete="new-password"
                        placeholder="Nhập lại mật khẩu" className={inputClassName}
                        aria-invalid={Boolean(errors.confirmPassword)}
                        aria-describedby={errors.confirmPassword ? "register-confirm-password-error" : undefined} />
                </FormField>

                {statusMessage ? (
                    <div role={isRegistered ? "status" : "alert"}
                        className={`rounded-xl border px-4 py-3 text-sm ${isRegistered ? "border-gray-200 bg-gray-50 text-gray-700" : "border-red-200 bg-red-50 text-red-700"}`}>
                        {statusMessage}
                    </div>
                ) : null}

                <button type="submit" disabled={isSubmitting}
                    className="h-12 w-full rounded-lg bg-lux-pinkLight text-sm font-bold text-gray-900 shadow-sm transition hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lux-pink focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60">
                    {isSubmitting ? "Đang xử lý..." : "Đăng ký"}
                </button>

                <p className="pt-1 text-center text-sm text-gray-500">
                    {isRegistered ? null : "Đã có tài khoản? "}
                    <Link href={loginHref} className="font-bold text-gray-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lux-pink">
                        {isRegistered ? "Chuyển sang đăng nhập" : "Đăng nhập"}
                    </Link>
                </p>

                <div className="flex items-center gap-3 text-xs font-medium text-gray-500">
                    <span aria-hidden="true" className="h-px flex-1 bg-gray-200" />
                    hoặc
                    <span aria-hidden="true" className="h-px flex-1 bg-gray-200" />
                </div>
                <GoogleSignInButton text="signup_with" redirect={redirect}
                    className="!rounded-lg !border-gray-200 !bg-white !text-gray-700 hover:!bg-gray-50" />

                <p className="text-center text-xs leading-5 text-gray-500">
                    Khi tiếp tục, bạn đồng ý với{" "}
                    <Link href="/policies/privacy" className="font-semibold text-gray-700 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lux-pink">
                        Chính sách bảo mật
                    </Link>
                    .
                </p>
            </form>
        </LightLogin>
    );
}

const inputClassName = "h-12 w-full rounded-lg border border-gray-200 bg-gray-50 px-4 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 hover:border-gray-300 focus:border-gray-400 focus:bg-white focus:ring-4 focus:ring-lux-pinkLight";

function FormField({ id, label, error, children }: {
    id: string;
    label: string;
    error?: string;
    children: ReactNode;
}) {
    return (
        <div className="space-y-1.5">
            <label htmlFor={id} className="block text-sm font-semibold text-gray-700">{label}</label>
            {children}
            {error ? <p id={id + "-error"} className="text-xs text-red-600">{error}</p> : null}
        </div>
    );
}
