"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BellRing, Menu } from "lucide-react";
import type { User } from "../../types/auth";
import AdminAlertsBell from "./AdminAlertsBell";
import { ADMIN_MENU_BUTTON_ID } from "./AdminSidebar";
import { adminPageHeading } from "./adminNav";

/**
 * Dải đầu cột nội dung (theo `header.tsx` của CN1N, đổi sang tông hồng của LuxBerry): tiêu đề trang (h1 duy nhất của
 * trang) + mô tả ngắn bên trái, chuông "Cần xử lý" bên phải; dưới `lg` thêm hàng ☰ + logo. Tiêu đề lấy từ `adminNav`
 * theo đường dẫn nên server dựng sẵn được, không nhảy chữ khi tải trang. Dải này dính đầu trang và đổi cao theo bề rộng
 * (hàng ☰, mô tả 1–2 dòng): chiều cao đo được ghi vào biến CSS `--admin-topbar-height` trên `<html>` để phần dính khác
 * của trang (hàng tab Cài đặt) dính ngay bên dưới thay vì đè lên.
 */
export default function AdminTopBar({ user, onOpenMenu }: { user: User; onOpenMenu: () => void }) {
    const pathname = usePathname() ?? "";
    const heading = adminPageHeading(pathname, user.permissions ?? []);
    const headerRef = useRef<HTMLElement>(null);

    useEffect(() => {
        const header = headerRef.current;
        if (!header) return;
        const root = document.documentElement;
        const write = () => root.style.setProperty("--admin-topbar-height", `${header.offsetHeight}px`);
        write();
        const observer = new ResizeObserver(write);
        observer.observe(header);
        return () => {
            observer.disconnect();
            root.style.removeProperty("--admin-topbar-height");
        };
    }, []);

    return (
        <header ref={headerRef} className="sticky top-0 z-20 border-b border-[#F6DCE6] bg-[linear-gradient(90deg,#FFE6EF,#FFF7FA_72%)]">
            <div className="flex h-14 items-center gap-2 border-b border-[#F6DCE6]/70 px-3 lg:hidden">
                <button
                    id={ADMIN_MENU_BUTTON_ID}
                    type="button"
                    onClick={onOpenMenu}
                    aria-label="Mở menu"
                    aria-controls="admin-sidebar"
                    className="flex size-11 items-center justify-center rounded-lg text-[#2B1B24] outline-none transition-colors hover:bg-white/70 focus-visible:ring-2 focus-visible:ring-[#F06C98]">
                    <Menu size={22} aria-hidden="true" />
                </button>
                <Link
                    href="/admin"
                    aria-label="LuxBerry Beauty, về Tổng quan"
                    className="flex min-h-11 items-center gap-2 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-[#F06C98]">
                    <BellRing size={18} className="rotate-12 text-[#F06C98]" aria-hidden="true" />
                    <span className="text-lg font-bold text-[#B14063]">LuxBerry</span>
                </Link>
            </div>
            <div className="flex items-center gap-3 px-4 py-3 md:px-6 md:py-4">
                <div className="min-w-0 flex-1">
                    {heading ? (
                        <>
                            <h1 className="text-xl font-bold leading-tight text-[#2B1B24] md:text-[26px]">{heading.title}</h1>
                            <p className="mt-0.5 line-clamp-2 text-sm text-[#6B5A62]">{heading.subtitle}</p>
                        </>
                    ) : null}
                </div>
                <div className="shrink-0 self-start md:self-center">
                    <AdminAlertsBell user={user} />
                </div>
            </div>
        </header>
    );
}
