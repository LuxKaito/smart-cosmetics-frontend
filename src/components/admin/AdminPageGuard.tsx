"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { LayoutDashboard, ShieldOff } from "lucide-react";
import { canOpenAdminPage } from "./adminNav";

/**
 * Chặn trang mà tài khoản không có quyền (gõ thẳng địa chỉ, link cũ, bookmark); menu đã ẩn mục đó. Trang con không được
 * dựng nên cũng không gọi API; dù vậy API vẫn tự chặn (BFF kiểm quyền), lớp này chỉ để người dùng thấy lời giải thích
 * thay vì trang lỗi hay 404.
 */
export default function AdminPageGuard({ permissions, children }: { permissions: string[]; children: ReactNode }) {
    const pathname = usePathname() ?? "";
    if (canOpenAdminPage(permissions, pathname)) return <>{children}</>;

    return (
        <section
            aria-labelledby="admin-forbidden-title"
            className="mx-auto mt-6 flex max-w-lg flex-col items-center rounded-2xl border border-[#F6DCE6] bg-white px-6 py-10 text-center shadow-[0_16px_38px_rgba(43,27,36,0.04)]">
            <span className="flex size-14 items-center justify-center rounded-full bg-[#FFF0F5] text-[#B14063]">
                <ShieldOff size={26} aria-hidden="true" />
            </span>
            <h2 id="admin-forbidden-title" className="mt-4 text-lg font-bold text-[#2B1B24]">
                Bạn không có quyền xem mục này
            </h2>
            <p className="mt-2 text-sm text-[#6B5A62]">
                Tài khoản của bạn chưa được cấp quyền cho trang này. Liên hệ quản trị viên nếu bạn cần dùng.
            </p>
            <Link
                href="/admin"
                className="mt-6 inline-flex h-11 items-center gap-2 rounded-xl bg-[#B14063] px-5 text-sm font-semibold text-white outline-none transition-colors hover:bg-[#962F51] focus-visible:ring-2 focus-visible:ring-[#F06C98] focus-visible:ring-offset-2">
                <LayoutDashboard size={17} aria-hidden="true" />
                Về Tổng quan
            </Link>
        </section>
    );
}
