"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { ChevronUp, KeyRound, LogOut, Store } from "lucide-react";
import { forgetPersonalQueries } from "../../hooks/useSignOut";
import { logoutUser } from "../../services/authService";
import type { User } from "../../types/auth";

const DEPARTMENT_LABELS: Record<string, string> = {
    sales: "Nhân viên bán hàng",
    warehouse: "Nhân viên kho",
    support: "Nhân viên chăm sóc khách hàng",
    marketing: "Nhân viên marketing",
};

export const accountRoleLabel = (user: User) =>
    user.role === "admin" ? "Quản trị viên" : DEPARTMENT_LABELS[user.department || ""] || "Nhân viên";

export const accountDisplayName = (user: User) =>
    user.name?.trim() || [user.lastName, user.firstName].filter(Boolean).join(" ").trim() || user.email;

/**
 * Khối tài khoản ở đáy thanh bên (theo `account-menu` của CN1N): chữ cái đầu, họ tên, vai trò, mũi tên; bấm ra menu
 * mở LÊN trên vì nút nằm sát đáy. Tên dài cắt "…"; thu gọn thì chỉ còn chữ cái đầu (tên đầy đủ luôn có trong `title` và `aria-label`).
 * Menu tự làm (dự án không có thư viện dropdown): phím mũi tên / Home / End di chuyển, Esc đóng và trả focus về nút,
 * Tab hoặc bấm ra ngoài thì đóng.
 */
export default function AdminAccountMenu({
    user,
    collapsed,
    onNavigate,
}: {
    user: User;
    collapsed: boolean;
    onNavigate?: () => void;
}) {
    const router = useRouter();
    const queryClient = useQueryClient();
    const menuId = useId();
    const [open, setOpen] = useState(false);
    const [loggingOut, setLoggingOut] = useState(false);
    const rootRef = useRef<HTMLDivElement>(null);
    const buttonRef = useRef<HTMLButtonElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);
    // Mục được focus khi menu vừa mở: 0 = đầu, -1 = cuối (mở bằng mũi tên lên).
    const focusOnOpen = useRef<0 | -1>(0);

    const name = accountDisplayName(user);
    const role = accountRoleLabel(user);
    const initial = name.trim().charAt(0).toUpperCase() || "?";

    const items = () => Array.from(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);

    useEffect(() => {
        if (!open) return;
        const list = items();
        (focusOnOpen.current === -1 ? list[list.length - 1] : list[0])?.focus();
        const closeOnOutside = (event: PointerEvent) => {
            if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
        };
        document.addEventListener("pointerdown", closeOnOutside);
        return () => document.removeEventListener("pointerdown", closeOnOutside);
    }, [open]);

    const openMenu = (focus: 0 | -1) => {
        focusOnOpen.current = focus;
        setOpen(true);
    };

    const close = (returnFocus: boolean) => {
        setOpen(false);
        if (returnFocus) buttonRef.current?.focus();
    };

    const onButtonKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
        if (event.key === "ArrowUp" || event.key === "ArrowDown") {
            event.preventDefault();
            openMenu(event.key === "ArrowUp" ? -1 : 0);
        }
    };

    const onMenuKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
        const list = items();
        const index = list.indexOf(document.activeElement as HTMLElement);
        const move = (next: number) => {
            event.preventDefault();
            list[(next + list.length) % list.length]?.focus();
        };
        if (event.key === "ArrowDown") move(index + 1);
        else if (event.key === "ArrowUp") move(index - 1);
        else if (event.key === "Home") move(0);
        else if (event.key === "End") move(list.length - 1);
        else if (event.key === "Escape") {
            event.preventDefault();
            // Không để Esc đi tiếp tới ngăn kéo mobile (nó cũng đóng bằng Esc): chỉ đóng menu này.
            event.stopPropagation();
            event.nativeEvent.stopImmediatePropagation();
            close(true);
        } else if (event.key === "Tab") close(false);
    };

    const handleLogout = async () => {
        try {
            setLoggingOut(true);
            await logoutUser();
            await forgetPersonalQueries(queryClient);
            router.replace("/login");
        } finally {
            setLoggingOut(false);
        }
    };

    const itemClass =
        "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium outline-none transition-colors focus-visible:bg-[#FFF0F5] focus-visible:ring-2 focus-visible:ring-[#F06C98]";

    return (
        <div ref={rootRef} className="relative">
            <button
                ref={buttonRef}
                type="button"
                aria-haspopup="menu"
                aria-expanded={open}
                aria-controls={open ? menuId : undefined}
                aria-label={`Tài khoản: ${name}, ${role}`}
                title={`${name} · ${role}`}
                onClick={() => (open ? close(false) : openMenu(0))}
                onKeyDown={onButtonKeyDown}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left outline-none transition-colors hover:bg-[#FFF0F5] focus-visible:ring-2 focus-visible:ring-[#F06C98] ${
                    collapsed ? "lg:justify-center lg:px-0" : ""
                } ${open ? "bg-[#FFF0F5]" : ""}`}>
                <span
                    aria-hidden="true"
                    className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#F06C98] text-sm font-bold text-white">
                    {initial}
                </span>
                <span className={`min-w-0 flex-1 leading-tight ${collapsed ? "lg:hidden" : ""}`}>
                    <span className="block truncate text-sm font-semibold text-[#2B1B24]">{name}</span>
                    <span className="block truncate text-xs text-[#7A6A70]">{role}</span>
                </span>
                <ChevronUp
                    size={16}
                    aria-hidden="true"
                    className={`shrink-0 text-[#7A6A70] motion-safe:transition-transform ${open ? "" : "rotate-180"} ${
                        collapsed ? "lg:hidden" : ""
                    }`}
                />
            </button>

            {open ? (
                <div
                    ref={menuRef}
                    id={menuId}
                    role="menu"
                    aria-label="Tài khoản"
                    onKeyDown={onMenuKeyDown}
                    className="absolute bottom-full left-0 z-50 mb-2 w-56 rounded-xl border border-[#F6DCE6] bg-white p-1.5 shadow-[0_18px_42px_rgba(43,27,36,0.14)]">
                    <div className="border-b border-[#F6E8EE] px-3 pb-2 pt-1.5">
                        <p className="truncate text-sm font-semibold text-[#2B1B24]">{name}</p>
                        <p className="truncate text-xs text-[#7A6A70]">{user.email}</p>
                    </div>
                    <div className="pt-1">
                        <Link
                            href="/"
                            role="menuitem"
                            tabIndex={-1}
                            onClick={() => {
                                setOpen(false);
                                onNavigate?.();
                            }}
                            className={`${itemClass} text-[#2B1B24] hover:bg-[#FFF0F5]`}>
                            <Store size={17} aria-hidden="true" className="text-[#B14063]" />
                            Trang cửa hàng
                        </Link>
                        <Link
                            href="/admin/account/password"
                            role="menuitem"
                            tabIndex={-1}
                            onClick={() => {
                                setOpen(false);
                                onNavigate?.();
                            }}
                            className={`${itemClass} text-[#2B1B24] hover:bg-[#FFF0F5]`}>
                            <KeyRound size={17} aria-hidden="true" className="text-[#B14063]" />
                            Đổi mật khẩu
                        </Link>
                        <button
                            type="button"
                            role="menuitem"
                            tabIndex={-1}
                            onClick={() => void handleLogout()}
                            disabled={loggingOut}
                            className={`${itemClass} text-[#BE123C] hover:bg-[#FFF1F2] disabled:opacity-60`}>
                            <LogOut size={17} aria-hidden="true" />
                            {loggingOut ? "Đang đăng xuất..." : "Đăng xuất"}
                        </button>
                    </div>
                </div>
            ) : null}
        </div>
    );
}
