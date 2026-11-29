"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { BellRing, ChevronLeft, ChevronRight, X } from "lucide-react";
import { setSidebarCollapsed, useSidebarCollapsed } from "../../hooks/useSidebarCollapsed";
import type { User } from "../../types/auth";
import AdminAccountMenu from "./AdminAccountMenu";
import { isNavActive, visibleNavGroups } from "./adminNav";

/** Mốc `lg` của Tailwind: dưới mốc này thanh bên là ngăn kéo trượt. */
const LG_QUERY = "(min-width: 1024px)";

/** Nút ☰ ở dải đầu trang (`AdminTopBar`): đóng ngăn kéo thì trả focus về đây. */
export const ADMIN_MENU_BUTTON_ID = "admin-menu-button";

interface AdminSidebarProps {
    user: User;
    /** Ngăn kéo mobile đang mở. */
    open: boolean;
    onClose: () => void;
}

/**
 * Thanh bên khung quản trị, theo `sidebar.tsx` của CN1N: logo, nhóm menu có tiêu đề chữ hoa nhỏ (mục thiếu quyền ẩn,
 * nhóm rỗng ẩn), "Thu gọn" cuối danh sách, khối tài khoản neo ở đáy. Một thẻ `aside` cho cả điện thoại (ngăn kéo)
 * lẫn desktop (cố định, đổi bề rộng khi thu gọn).
 */
export default function AdminSidebar({ user, open, onClose }: AdminSidebarProps) {
    const pathname = usePathname() ?? "";
    const collapsed = useSidebarCollapsed();
    const groups = visibleNavGroups(user.permissions ?? []);
    const closeButtonRef = useRef<HTMLButtonElement>(null);
    const wasOpen = useRef(false);

    // `aside` đứng trước dải đầu trang trong DOM, Tab từ ☰ không đi vào ngăn kéo: mở thì đưa focus vào nút đóng,
    // đóng thì trả focus về ☰ nếu focus đang kẹt trong ngăn kéo vừa ẩn (Esc, nút đóng, bấm link) hoặc rơi về body.
    useEffect(() => {
        if (open) {
            wasOpen.current = true;
            closeButtonRef.current?.focus();
            return;
        }
        if (!wasOpen.current) return;
        wasOpen.current = false;
        const sidebar = document.getElementById("admin-sidebar");
        if (sidebar?.contains(document.activeElement) || document.activeElement === document.body) {
            document.getElementById(ADMIN_MENU_BUTTON_ID)?.focus();
        }
    }, [open]);

    // Ngăn kéo mở: khoá cuộn nền, Esc để đóng.
    useEffect(() => {
        if (!open) return;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        const closeOnEscape = (event: KeyboardEvent) => {
            if (event.key === "Escape") onClose();
        };
        window.addEventListener("keydown", closeOnEscape);
        return () => {
            document.body.style.overflow = previousOverflow;
            window.removeEventListener("keydown", closeOnEscape);
        };
    }, [open, onClose]);

    // Nới màn hình qua mốc lg thì hạ cờ mở, để lúc thu hẹp lại ngăn kéo không tự bung ra.
    useEffect(() => {
        const media = window.matchMedia(LG_QUERY);
        const closeOnDesktop = (event: MediaQueryList | MediaQueryListEvent) => {
            if (event.matches) onClose();
        };
        closeOnDesktop(media);
        media.addEventListener("change", closeOnDesktop);
        return () => media.removeEventListener("change", closeOnDesktop);
    }, [onClose]);

    // `lg:` gắn với mọi lớp "thu gọn": trong ngăn kéo mobile luôn hiện đủ nhãn.
    const hideWhenCollapsed = collapsed ? "lg:hidden" : "";

    return (
        <>
            {/* Lớp phủ mobile; `pointer-events-none` khi đóng để không chặn nội dung phía sau. */}
            <button
                type="button"
                tabIndex={-1}
                aria-hidden="true"
                onClick={onClose}
                className={`fixed inset-0 z-40 bg-[#2B1B24]/40 motion-safe:transition-opacity motion-safe:duration-300 lg:hidden ${
                    open ? "opacity-100" : "pointer-events-none opacity-0"
                }`}
            />
            {/* Đóng trên mobile thì `invisible` (chuyển muộn theo transition) để các link ẩn không nhận focus bằng Tab. */}
            <aside
                id="admin-sidebar"
                aria-label="Menu quản trị"
                className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-[#F3E3EA] bg-white motion-safe:transition-[transform,width,visibility] motion-safe:duration-300 motion-safe:ease-in-out lg:z-30 lg:translate-x-0 ${
                    open ? "translate-x-0 shadow-[0_18px_40px_rgba(43,27,36,0.18)]" : "invisible -translate-x-full lg:visible"
                } ${collapsed ? "lg:w-[72px]" : "lg:w-64"}`}>
                <div className={`flex h-16 shrink-0 items-center gap-2 px-4 ${collapsed ? "lg:justify-center lg:px-2" : ""}`}>
                    <Link
                        href="/admin"
                        onClick={onClose}
                        aria-label="LuxBerry Beauty, về Tổng quan"
                        className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-[#F06C98] lg:flex-none">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#FFF0F5] text-[#F06C98]">
                            <BellRing size={20} className="rotate-12" aria-hidden="true" />
                        </span>
                        <span className={`min-w-0 ${hideWhenCollapsed}`}>
                            <span className="block text-xl font-bold leading-6 text-[#B14063]">LuxBerry</span>
                            <span className="block text-[9px] font-bold uppercase tracking-[0.38em] text-[#B14063]">
                                Beauty
                            </span>
                        </span>
                    </Link>
                    <button
                        ref={closeButtonRef}
                        type="button"
                        onClick={onClose}
                        aria-label="Đóng menu"
                        className="flex size-11 shrink-0 items-center justify-center rounded-lg text-[#7A6A70] outline-none transition-colors hover:bg-[#FFF0F5] hover:text-[#2B1B24] focus-visible:ring-2 focus-visible:ring-[#F06C98] lg:hidden">
                        <X size={20} aria-hidden="true" />
                    </button>
                </div>

                <nav aria-label="Điều hướng quản trị" className="flex-1 overflow-y-auto px-3 py-2 [scrollbar-width:thin]">
                    {groups.map((group, index) => (
                        <div
                            key={group.id}
                            className={`${index > 0 ? "mt-5 lg:mt-4" : ""} ${
                                index > 0 && collapsed ? "lg:mt-2 lg:border-t lg:border-[#F3E3EA] lg:pt-2" : ""
                            }`}>
                            {/* Thu gọn: tiêu đề nhóm vẫn còn cho trình đọc màn hình (đặt tên cho danh sách). */}
                            <p
                                id={`admin-nav-${group.id}`}
                                className={`mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-[#8C7A82] ${
                                    collapsed ? "lg:sr-only" : ""
                                }`}>
                                {group.title}
                            </p>
                            <ul className="space-y-1" aria-labelledby={`admin-nav-${group.id}`}>
                                {group.items.map((item) => {
                                    const Icon = item.icon;
                                    const active = isNavActive(item.page, pathname);
                                    return (
                                        <li key={item.page.href}>
                                            <Link
                                                href={item.page.href}
                                                onClick={onClose}
                                                title={collapsed ? item.label : undefined}
                                                aria-current={active ? "page" : undefined}
                                                className={`flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-2 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#F06C98] lg:min-h-10 ${
                                                    collapsed ? "lg:justify-center lg:px-0" : ""
                                                } ${
                                                    active
                                                        ? "bg-[#FFE4EE] font-semibold text-[#2B1B24]"
                                                        : "font-medium text-[#6B5A62] hover:bg-[#FFF5F8] hover:text-[#2B1B24]"
                                                }`}>
                                                <Icon
                                                    size={19}
                                                    aria-hidden="true"
                                                    className={`shrink-0 ${active ? "text-[#B14063]" : ""}`}
                                                />
                                                {/* Thu gọn: nhãn vẫn còn cho trình đọc màn hình. */}
                                                <span className={`truncate ${collapsed ? "lg:sr-only" : ""}`}>{item.label}</span>
                                            </Link>
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>
                    ))}
                </nav>

                {/* "Thu gọn" chỉ có từ xl (1024–1279px thanh bên luôn thu gọn), đặt TRÊN khối tài khoản để tài khoản luôn ở đáy. */}
                <div className="hidden shrink-0 border-t border-[#F3E3EA] p-3 xl:block">
                    <button
                        type="button"
                        onClick={() => setSidebarCollapsed(!collapsed)}
                        title={collapsed ? "Mở rộng menu" : "Thu gọn menu"}
                        aria-label={collapsed ? "Mở rộng menu" : "Thu gọn menu"}
                        aria-controls="admin-sidebar"
                        aria-expanded={!collapsed}
                        className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium text-[#6B5A62] outline-none transition-colors hover:bg-[#FFF5F8] hover:text-[#2B1B24] focus-visible:ring-2 focus-visible:ring-[#F06C98] ${
                            collapsed ? "justify-center px-0" : ""
                        }`}>
                        {collapsed ? (
                            <ChevronRight size={17} aria-hidden="true" />
                        ) : (
                            <>
                                <ChevronLeft size={17} aria-hidden="true" />
                                <span>Thu gọn</span>
                            </>
                        )}
                    </button>
                </div>

                <div className={`shrink-0 border-t border-[#F3E3EA] p-3 ${collapsed ? "lg:px-2" : ""}`}>
                    <AdminAccountMenu user={user} collapsed={collapsed} onNavigate={onClose} />
                </div>
            </aside>
        </>
    );
}
