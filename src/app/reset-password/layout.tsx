import type { Metadata } from "next";
import type { ReactNode } from "react";

// Link trên thanh địa chỉ chứa mã đặt lại mật khẩu: không gửi kèm địa chỉ trang (Referer) khi tải ảnh, font, trang khác.
export const metadata: Metadata = {
    title: "Đặt lại mật khẩu",
    referrer: "no-referrer",
    robots: { index: false, follow: false },
};

export default function ResetPasswordLayout({ children }: { children: ReactNode }) {
    return children;
}
