"use client";

import { API_PREFIX } from "../../lib/config";

interface GoogleSignInButtonProps {
    text?: "signin_with" | "signup_with" | "continue_with" | "signin";
    // Đường dẫn trong frontend muốn quay về sau khi đăng nhập xong.
    redirect?: string;
    /** Lựa chọn "Ghi nhớ đăng nhập" của trang đăng nhập; bỏ trống thì backend giữ mặc định (ghi nhớ). */
    remember?: boolean;
    className?: string;
}

const labels: Record<NonNullable<GoogleSignInButtonProps["text"]>, string> = {
    signin_with: "Đăng nhập với Google",
    signup_with: "Đăng ký với Google",
    continue_with: "Tiếp tục với Google",
    signin: "Đăng nhập",
};

// Đăng nhập Google đi qua backend (Keycloak): trình duyệt chuyển hẳn sang ${API}/auth/google,
// backend đặt cookie phiên rồi chuyển về frontend. Frontend không còn giữ client id hay id token.
export default function GoogleSignInButton({
    text = "signin_with",
    redirect,
    remember,
    className = "",
}: GoogleSignInButtonProps) {
    const handleClick = () => {
        const target = new URL(`${API_PREFIX}/auth/google`);
        // Chỉ gửi đường dẫn nội bộ để tránh bị lợi dụng chuyển hướng ra trang khác.
        if (redirect && redirect.startsWith("/") && !redirect.startsWith("//")) {
            target.searchParams.set("redirect", redirect);
        }
        if (remember !== undefined) target.searchParams.set("remember", remember ? "1" : "0");
        window.location.href = target.toString();
    };

    return (
        <button
            type="button"
            onClick={handleClick}
            className={`mx-auto flex h-12 w-full max-w-[400px] items-center justify-center gap-3 rounded-2xl border border-[#FFD4E1] bg-white px-4 text-sm font-semibold text-[#2B1B24] transition hover:bg-[#FFF7FA] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD4E1] ${className}`}>
            <svg
                aria-hidden="true"
                viewBox="0 0 48 48"
                className="h-5 w-5 shrink-0">
                <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                />
                <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                />
                <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                />
                <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                />
            </svg>
            {labels[text]}
        </button>
    );
}
