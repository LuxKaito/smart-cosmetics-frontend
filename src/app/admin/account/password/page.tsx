import type { Metadata } from "next";
import ChangePasswordForm from "../../../../components/account/ChangePasswordForm";

export const metadata: Metadata = { title: "Đổi mật khẩu" };

// Layout /admin đã chặn người không phải quản trị viên / nhân viên; đổi mật khẩu chỉ cần đăng nhập nên không kiểm thêm quyền.
// Tiêu đề và mô tả nằm ở dải đầu khung (`adminNav.ts`); /staff/account/password cũ chuyển 308 về đây.
export default function AdminChangePasswordPage() {
    return (
        <div className="min-w-0 space-y-6">
            <section className="rounded-[20px] border border-[#FFE3EC] bg-white p-5 shadow-[0_16px_38px_rgba(43,27,36,0.04)] sm:p-6">
                <ChangePasswordForm className="max-w-xl" />
            </section>
        </div>
    );
}
