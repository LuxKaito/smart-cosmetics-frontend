"use client";

import AccountLayout from "./AccountLayout";
import ChangePasswordForm from "./ChangePasswordForm";

export default function ChangePasswordPage() {
    return (
        <AccountLayout
            title="Đổi mật khẩu"
            subtitle="Sử dụng mật khẩu mạnh và không dùng lại mật khẩu ở dịch vụ khác.">
            {/* Form dùng chung với trang đổi mật khẩu của quản trị và nhân viên. */}
            <ChangePasswordForm />
        </AccountLayout>
    );
}
