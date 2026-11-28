import { redirect } from "next/navigation";

// Trang cũ: đổi mật khẩu nằm ở /account/change-password.
export default function LegacyChangePasswordPage() {
    redirect("/account/change-password");
}
