"use client";

import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useSidebarCollapsed } from "../../hooks/useSidebarCollapsed";
import type { User } from "../../types/auth";
import AdminPageGuard from "./AdminPageGuard";
import AdminSidebar from "./AdminSidebar";
import AdminTopBar from "./AdminTopBar";

interface AdminLayoutProps {
    currentUser: User;
    children: ReactNode;
}

// Người dùng do layout server đọc từ `/auth/me`. Trang con lấy quyền ở đây thay vì authStore (store chỉ có sau khi
// AuthHydrator chạy xong), để khối theo quyền hiện ngay từ lần dựng đầu, không nháy "không có quyền".
const AdminUserContext = createContext<User | null>(null);

export function useAdminUser(): User {
    const user = useContext(AdminUserContext);
    if (!user) throw new Error("useAdminUser chỉ dùng bên trong khung /admin.");
    return user;
}

/**
 * Khung chung của mọi trang quản trị (quản trị viên và nhân viên): thanh bên cố định bên trái, cột nội dung chừa lề
 * bằng bề rộng thanh bên (cùng nhịp 300ms khi thu gọn), dải tiêu đề dính trên cùng, nội dung đi qua chặn quyền.
 */
export default function AdminLayout({ currentUser, children }: AdminLayoutProps) {
    const pathname = usePathname();
    const collapsed = useSidebarCollapsed();
    const [menuOpen, setMenuOpen] = useState(false);
    const closeMenu = useCallback(() => setMenuOpen(false), []);

    // Chuyển trang xong thì tự đóng ngăn kéo mobile.
    useEffect(() => {
        setMenuOpen(false);
    }, [pathname]);

    return (
        <AdminUserContext.Provider value={currentUser}>
            <div className="min-h-screen overflow-x-clip bg-[#FFF7FA] text-[#2B1B24]">
                <a
                    href="#admin-main"
                    className="sr-only z-[60] rounded-lg bg-white px-4 py-2 text-sm font-semibold text-[#B14063] focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:ring-2 focus:ring-[#F06C98]">
                    Bỏ qua menu, tới nội dung
                </a>
                <AdminSidebar user={currentUser} open={menuOpen} onClose={closeMenu} />
                <div
                    className={`flex min-h-screen min-w-0 flex-col motion-safe:transition-[padding-left] motion-safe:duration-300 motion-safe:ease-in-out ${
                        collapsed ? "lg:pl-[72px]" : "lg:pl-64"
                    }`}>
                    <AdminTopBar user={currentUser} onOpenMenu={() => setMenuOpen(true)} />
                    <main id="admin-main" tabIndex={-1} className="mx-auto w-full min-w-0 max-w-[1440px] flex-1 px-4 py-5 outline-none md:px-6 md:py-6">
                        <AdminPageGuard permissions={currentUser.permissions ?? []}>{children}</AdminPageGuard>
                    </main>
                </div>
            </div>
        </AdminUserContext.Provider>
    );
}
