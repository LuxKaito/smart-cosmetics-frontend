"use client";

import { useEffect, useRef, type RefObject } from "react";

const FOCUSABLE =
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Các hộp thoại đang mở, theo thứ tự mở (cuối mảng = hộp trên cùng). Hộp lồng trong hộp (xem ảnh lớn trong form sản
 * phẩm, "Bỏ thay đổi?" trên form) chỉ để hộp trên cùng nhận Esc / Tab, để Esc không đóng cả hai.
 */
const openDialogs: object[] = [];
// Khoá cuộn trang theo cả chồng (mở hộp đầu tiên thì khoá, đóng hộp cuối cùng thì trả lại): hộp trong và hộp ngoài
// đóng cùng lúc theo thứ tự nào cũng không để trang kẹt `overflow: hidden`.
let overflowBeforeLock = "";

/**
 * Hành vi chung của hộp thoại (lightbox ảnh, ngăn kéo bộ lọc, form quản trị): khoá cuộn trang, Esc để đóng, giữ tiêu
 * điểm bên trong (Tab / Shift+Tab xoay vòng), đưa tiêu điểm vào khi mở và trả lại phần tử cũ khi đóng. Nhiều hộp
 * chồng nhau thì chỉ hộp mở sau cùng xử lý Esc / Tab.
 */
export function useModalDialog(
    open: boolean,
    onClose: () => void,
    containerRef: RefObject<HTMLElement | null>,
) {
    const closeRef = useRef(onClose);
    closeRef.current = onClose;

    useEffect(() => {
        if (!open) return;
        const entry = {};
        const previousFocus = document.activeElement as HTMLElement | null;
        if (!openDialogs.length) {
            overflowBeforeLock = document.body.style.overflow;
            document.body.style.overflow = "hidden";
        }
        openDialogs.push(entry);
        const isTopmost = () => openDialogs[openDialogs.length - 1] === entry;

        const focusFirst = () => {
            const container = containerRef.current;
            if (!container) return;
            const target =
                container.querySelector<HTMLElement>("[data-autofocus]") ||
                container.querySelector<HTMLElement>(FOCUSABLE) ||
                container;
            target.focus({ preventScroll: true });
        };
        const frame = requestAnimationFrame(focusFirst);

        const onKey = (event: KeyboardEvent) => {
            if (!isTopmost()) return;
            if (event.key === "Escape") {
                event.stopPropagation();
                closeRef.current();
                return;
            }
            const container = containerRef.current;
            if (event.key !== "Tab" || !container) return;
            const focusable = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
                (element) => element.offsetParent !== null || element === document.activeElement,
            );
            if (!focusable.length) {
                event.preventDefault();
                return;
            }
            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            const active = document.activeElement;
            if (event.shiftKey && (active === first || !container.contains(active))) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && (active === last || !container.contains(active))) {
                event.preventDefault();
                first.focus();
            }
        };
        window.addEventListener("keydown", onKey);

        return () => {
            cancelAnimationFrame(frame);
            window.removeEventListener("keydown", onKey);
            const index = openDialogs.indexOf(entry);
            if (index >= 0) openDialogs.splice(index, 1);
            if (!openDialogs.length) document.body.style.overflow = overflowBeforeLock;
            // Phần tử cũ có thể đã bị gỡ cùng hộp ngoài (đóng hộp trong và hộp ngoài cùng lúc): bỏ qua.
            if (previousFocus?.isConnected) previousFocus.focus?.({ preventScroll: true });
        };
    }, [open, containerRef]);
}
