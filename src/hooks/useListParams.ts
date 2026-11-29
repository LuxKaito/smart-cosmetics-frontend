"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

// Bộ lọc của các trang danh sách quản trị nằm trên URL (chép cách làm `use-url-param` / `use-page-param` của CN1N):
// chia sẻ được link, mở một dòng rồi bấm Back là về đúng bộ lọc. Ghi bằng `history.pushState` / `replaceState`
// (Next 15 tự cập nhật `useSearchParams`), không qua `router.push` để khỏi gọi lại server chỉ vì đổi một tham số.

type Patch = Record<string, string | number | null | undefined>;

export interface ListParams {
    /** Giá trị đang có trên URL (chuỗi rỗng khi không có). */
    get: (name: string) => string;
    /**
     * Ghi nhiều tham số cùng lúc (null / "" = xoá). Mặc định `push` (Back quay lại bộ lọc trước) và bỏ `page` để về trang 1.
     */
    write: (patch: Patch, options?: { mode?: "push" | "replace"; keepPage?: boolean }) => void;
    page: number;
    setPage: (page: number) => void;
}

export function useListParams(): ListParams {
    const pathname = usePathname() ?? "";
    const searchParams = useSearchParams();

    const write = useCallback<ListParams["write"]>(
        (patch, options = {}) => {
            // Đọc URL đang có thật (không dùng `searchParams` của lần dựng trước): ô tìm ghi trễ 300ms có thể chạy sau
            // một lần đổi tab, ghi từ bản cũ sẽ làm mất tab vừa chọn.
            const next = new URLSearchParams(window.location.search);
            for (const [name, value] of Object.entries(patch)) {
                if (value === null || value === undefined || value === "") next.delete(name);
                else next.set(name, String(value));
            }
            if (!options.keepPage) next.delete("page");
            const query = next.toString();
            const url = query ? `${pathname}?${query}` : pathname;
            if (url === `${window.location.pathname}${window.location.search}`) return;
            if (options.mode === "replace") window.history.replaceState(null, "", url);
            else window.history.pushState(null, "", url);
        },
        [pathname],
    );

    const page = Math.max(1, Math.trunc(Number(searchParams.get("page"))) || 1);
    const setPage = useCallback(
        (next: number) => write({ page: next > 1 ? next : null }, { keepPage: true }),
        [write],
    );
    const get = useCallback((name: string) => searchParams.get(name) ?? "", [searchParams]);

    return { get, write, page, setPage };
}

/** Giá trị URL nằm trong `allowed` thì giữ, còn lại (link cũ, gõ tay) coi như chưa chọn. */
export function pickAllowed<T extends string>(value: string, allowed: readonly T[]): T | "" {
    return (allowed as readonly string[]).includes(value) ? (value as T) : "";
}

/** Số dòng mỗi trang trên URL (`?limit=`), chỉ nhận các mức của ô chọn phân trang. */
export function readLimit(value: string, fallback = 10): number {
    const limit = Number(value);
    return [10, 20, 30, 50].includes(limit) ? limit : fallback;
}

/**
 * Ô tìm kiếm của một danh sách: chữ trong ô đổi ngay khi gõ, từ khoá (đã cắt khoảng trắng) chỉ ghi lên URL (`?q=`,
 * về trang 1, `replaceState` để không sinh một mục lịch sử mỗi lần gõ) sau `delayMs` ngừng gõ. URL đổi từ nơi khác
 * (Back, "Xoá lọc", bấm link có sẵn `?q=`) thì ô cũng đổi theo.
 */
export function useSearchParamText(params: ListParams, name = "q", delayMs = 300): [string, (value: string) => void] {
    const fromUrl = params.get(name);
    const [text, setText] = useState(fromUrl);
    const lastUrl = useRef(fromUrl);
    const { write } = params;

    useEffect(() => {
        if (fromUrl === lastUrl.current) return;
        lastUrl.current = fromUrl;
        setText(fromUrl);
    }, [fromUrl]);

    useEffect(() => {
        const keyword = text.trim();
        if (keyword === fromUrl) return;
        const timer = window.setTimeout(() => {
            lastUrl.current = keyword;
            write({ [name]: keyword || null }, { mode: "replace" });
        }, delayMs);
        return () => window.clearTimeout(timer);
    }, [text, fromUrl, name, delayMs, write]);

    return [text, setText];
}
