import type { Metadata } from "next";
import ChangePasswordForm from "../../../../components/account/ChangePasswordForm";

export const metadata: Metadata = { title: "Đổi mật khẩu" };

// Layout /admin đã chặn người không phải admin; đổi mật khẩu chỉ cần đăng nhập nên không kiểm thêm quyền.
export default function AdminChangePasswordPage() {
    return (
        <div className="min-w-0 space-y-6">
            <div>
                <h1 className="text-3xl font-bold text-[#2B1B24]">Đổi mật khẩu</h1>
                <p className="mt-2 text-sm text-[#7A6A70]">
                    Đổi mật khẩu đăng nhập của tài khoản quản trị. Dùng mật khẩu mạnh và không dùng lại ở dịch vụ khác.
                </p>
            </div>
            <section className="rounded-[20px] border border-[#FFE3EC] bg-white p-5 shadow-[0_16px_38px_rgba(43,27,36,0.04)] sm:p-6">
                <ChangePasswordForm className="max-w-xl" />
            </section>
        </div>
    );
}
