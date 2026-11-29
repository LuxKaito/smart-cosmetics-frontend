"use client";

import type { ComponentProps, ReactNode } from "react";
import { RotateCcw, Search } from "lucide-react";

interface ListToolbarProps {
    /** Ô tìm kiếm (giá trị là chữ đang gõ; trang tự ghi từ khoá lên URL có trễ, xem `useSearchParamText`). */
    search?: {
        value: string;
        onChange: (value: string) => void;
        placeholder: string;
        /** Nhãn cho trình đọc màn hình, vd "Tìm đơn hàng". */
        label: string;
    };
    /** Các ô chọn phụ (`ToolbarSelect`). */
    children?: ReactNode;
    /** Có bộ lọc nào khác mặc định không: chỉ khi đó mới hiện "Xoá lọc". */
    filtered?: boolean;
    onReset?: () => void;
    /** Nút hành động chính ("Thêm sản phẩm"…), sát mép phải. */
    actions?: ReactNode;
}

/**
 * Thanh công cụ một hàng của trang danh sách (theo `Toolbar` của CN1N): ô tìm + các ô chọn phụ + "Xoá lọc" (chỉ hiện
 * khi đang lọc) + nút hành động bên phải. Lọc áp dụng ngay khi đổi, không có nút "Lọc" riêng. Màn hẹp thì xuống dòng.
 */
export default function ListToolbar({ search, children, filtered = false, onReset, actions }: ListToolbarProps) {
    return (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#F3E3EA] bg-white p-3 shadow-[0_8px_24px_rgba(43,27,36,0.03)]">
            {search ? (
                <label className="relative min-w-[12rem] flex-1 basis-56 sm:max-w-sm">
                    <span className="sr-only">{search.label}</span>
                    <Search
                        size={16}
                        aria-hidden="true"
                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#8C7A82]"
                    />
                    <input
                        type="search"
                        autoComplete="off"
                        value={search.value}
                        maxLength={120}
                        onChange={(event) => search.onChange(event.target.value)}
                        placeholder={search.placeholder}
                        className="h-10 w-full rounded-lg border border-[#EADDE2] bg-white pl-9 pr-3 text-sm text-[#2B1B24] outline-none transition-colors placeholder:text-[#A99BA2] hover:border-[#F3C6D6] focus-visible:border-[#F06C98] focus-visible:ring-2 focus-visible:ring-[#F06C98]/40"
                    />
                </label>
            ) : null}
            {children}
            {filtered && onReset ? (
                <button
                    type="button"
                    onClick={onReset}
                    className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-[#B14063] outline-none transition-colors hover:bg-[#FFF0F5] focus-visible:ring-2 focus-visible:ring-[#F06C98]">
                    <RotateCcw size={15} aria-hidden="true" />
                    Xoá lọc
                </button>
            ) : null}
            {actions ? <div className="ml-auto flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
        </div>
    );
}

/** `<select>` gốc cùng cỡ với ô tìm; đang chọn giá trị khác mặc định ("") thì viền hồng để thấy là đang lọc. */
export function ToolbarSelect({ className = "", value, ...props }: ComponentProps<"select">) {
    const active = value !== undefined && value !== "";
    return (
        <select
            value={value}
            {...props}
            className={`h-10 min-w-0 max-w-[12rem] shrink rounded-lg border px-2.5 text-sm text-[#2B1B24] outline-none transition-colors hover:border-[#F3C6D6] focus-visible:border-[#F06C98] focus-visible:ring-2 focus-visible:ring-[#F06C98]/40 ${
                active ? "border-[#F06C98] bg-[#FFF5F8]" : "border-[#EADDE2] bg-white"
            } ${className}`}
        />
    );
}

/** Nút hành động chính của trang (nền hồng đậm, chữ trắng đủ tương phản). */
export function ToolbarButton({ className = "", type = "button", ...props }: ComponentProps<"button">) {
    return (
        <button
            type={type}
            {...props}
            className={`inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#B14063] px-4 text-sm font-semibold text-white outline-none transition-colors hover:bg-[#9A3354] focus-visible:ring-2 focus-visible:ring-[#B14063] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
        />
    );
}
