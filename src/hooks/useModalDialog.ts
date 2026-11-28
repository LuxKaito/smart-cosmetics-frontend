"use client";

import { useEffect, useRef, type RefObject } from "react";

const FOCUSABLE =
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Hành vi chung của hộp thoại toàn màn hình (lightbox ảnh, ngăn kéo bộ lọc): khoá cuộn trang, Esc để đóng,
 * giữ tiêu điểm bên trong (Tab / Shift+Tab xoay vòng), đưa tiêu điểm vào khi mở và trả lại phần tử cũ khi đóng.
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
        const previousFocus = document.activeElement as HTMLElement | null;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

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
            document.body.style.overflow = previousOverflow;
            previousFocus?.focus?.({ preventScroll: true });
        };
    }, [open, containerRef]);
}
