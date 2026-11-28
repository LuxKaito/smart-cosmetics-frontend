"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Chỉ dựng `children` khi khung sắp cuộn tới (cách mép màn hình `rootMargin`). Dùng cho các khu dưới màn hình đầu của
 * trang chủ: mã (tách bằng `dynamic()`) và dữ liệu của khu chỉ tải khi cần. Khung giữ `minHeight` trong lúc chờ để chân
 * trang không nhảy lên màn hình đầu.
 */
export default function LazySection({
    children,
    minHeight,
    rootMargin = "600px 0px",
    className = "container",
    label,
}: {
    children: ReactNode;
    minHeight: number;
    rootMargin?: string;
    className?: string;
    label?: string;
}) {
    const ref = useRef<HTMLElement | null>(null);
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        const node = ref.current;
        if (!node || visible) return;
        if (typeof IntersectionObserver === "undefined") {
            setVisible(true);
            return;
        }
        const observer = new IntersectionObserver(
            (entries) => {
                if (entries.some((entry) => entry.isIntersecting)) {
                    setVisible(true);
                    observer.disconnect();
                }
            },
            { rootMargin },
        );
        observer.observe(node);
        return () => observer.disconnect();
    }, [rootMargin, visible]);

    return (
        <section
            ref={ref}
            className={className}
            aria-label={visible ? undefined : label}
            aria-busy={visible ? undefined : true}
            style={visible ? undefined : { minHeight }}>
            {visible ? children : null}
        </section>
    );
}
