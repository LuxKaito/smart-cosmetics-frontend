"use client";

import { useSyncExternalStore } from "react";

// Trạng thái thu gọn thanh bên quản trị, chép cách làm `use-sidebar-collapsed` của CN1N: store ngoài React (biến module)
// đồng bộ với localStorage để sống qua lần tải lại; mọi nơi dùng hook (thanh bên, cột nội dung) đổi cùng lúc.

const STORAGE_KEY = "admin-sidebar-collapsed";

let current = false;
let hydrated = false;
const listeners = new Set<() => void>();

function readStorage(): boolean {
    try {
        return window.localStorage.getItem(STORAGE_KEY) === "true";
    } catch {
        // Chế độ riêng tư hoặc trình duyệt chặn localStorage: coi như chưa thu gọn.
        return false;
    }
}

// Đọc localStorage muộn (lần đầu client hỏi) để khớp HTML của server, nơi luôn thấy "chưa thu gọn".
function ensureHydrated() {
    if (hydrated || typeof window === "undefined") return;
    current = readStorage();
    hydrated = true;
}

/**
 * Laptop nhỏ, máy tính bảng ngang (1024–1279px, từ `lg` tới dưới `xl`): thanh bên mở rộng chiếm quá nhiều chỗ của
 * bảng, nên ở khổ này luôn thu gọn còn dải biểu tượng, bất kể lựa chọn đã lưu. Dưới 1024px thanh bên là ngăn kéo.
 */
const TABLET_QUERY = "(min-width: 1024px) and (max-width: 1279.98px)";

function tabletMedia(): MediaQueryList | null {
    return typeof window !== "undefined" && typeof window.matchMedia === "function" ? window.matchMedia(TABLET_QUERY) : null;
}

function subscribe(listener: () => void) {
    listeners.add(listener);
    const media = tabletMedia();
    media?.addEventListener("change", listener);
    return () => {
        listeners.delete(listener);
        media?.removeEventListener("change", listener);
    };
}

function getSnapshot(): boolean {
    ensureHydrated();
    return current || (tabletMedia()?.matches ?? false);
}

function getServerSnapshot(): boolean {
    return false;
}

/** Đổi trạng thái thu gọn: áp dụng ngay cho mọi nơi đang dùng hook và lưu lại cho lần sau. */
export function setSidebarCollapsed(next: boolean): void {
    ensureHydrated();
    current = next;
    try {
        window.localStorage.setItem(STORAGE_KEY, String(next));
    } catch {
        // Ghi thất bại (chế độ riêng tư, hết dung lượng): vẫn giữ trong bộ nhớ cho phiên này.
    }
    for (const listener of listeners) listener();
}

/** `true` khi thanh bên đang thu gọn (72px, chỉ biểu tượng): người dùng chọn thu gọn, hoặc màn hình cỡ 1024–1279px. */
export function useSidebarCollapsed(): boolean {
    return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
