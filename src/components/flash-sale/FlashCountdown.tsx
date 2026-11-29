"use client";

import { useEffect, useRef } from "react";
import { useServerNow } from "../../hooks/useFlashSale";
import { describeDuration, formatShopDateTime, pad2, splitDuration, toTimeMs } from "../../lib/flashSale";

interface FlashCountdownProps {
    /** Mốc đếm tới (ISO, giờ máy chủ). */
    targetIso: string;
    /** "Kết thúc sau" / "Bắt đầu sau". */
    label: string;
    /** Mốc là giờ bắt đầu hay giờ kết thúc (cho nhãn đọc "bắt đầu lúc" / "kết thúc lúc"). */
    kind?: "start" | "end";
    /** Gọi một lần khi chạm 0 (cho mỗi mốc); nơi gọi tải lại dữ liệu. */
    onExpire?: () => void;
    /** `section`: khối trang chủ (ô lớn); `compact`: dải trang chi tiết. */
    size?: "section" | "compact";
    className?: string;
}

/**
 * Đồng hồ HH:MM:SS (≥ 24 giờ thì thêm "x ngày"). Số giây không đọc cho trình đọc màn hình (aria-hidden, vùng
 * `aria-live="off"`): chỉ có nhãn tính tới phút kèm giờ kết thúc tuyệt đối, đọc khi người dùng tự tới.
 */
export default function FlashCountdown({
    targetIso,
    label,
    kind = "end",
    onExpire,
    size = "section",
    className = "",
}: FlashCountdownProps) {
    const now = useServerNow();
    const target = toTimeMs(targetIso);
    const remaining = now === null || !Number.isFinite(target) ? null : Math.max(0, target - now);
    const expiredFor = useRef<string | null>(null);
    const onExpireRef = useRef(onExpire);
    onExpireRef.current = onExpire;

    useEffect(() => {
        if (remaining !== 0 || expiredFor.current === targetIso) return;
        expiredFor.current = targetIso;
        onExpireRef.current?.();
    }, [remaining, targetIso]);

    const parts = remaining === null ? null : splitDuration(remaining);
    const absolute = formatShopDateTime(targetIso);
    const verb = kind === "start" ? "Bắt đầu" : "Kết thúc";
    const spoken =
        remaining === null
            ? `${verb} lúc ${absolute}`
            : `${label} ${describeDuration(remaining)}, ${verb.toLowerCase()} lúc ${absolute}`;
    const cells = parts ? [pad2(parts.hours), pad2(parts.minutes), pad2(parts.seconds)] : ["--", "--", "--"];

    return (
        <div
            className={`flash-countdown flash-countdown--${size} ${className}`.trim()}
            role="timer"
            aria-live="off"
            aria-label={spoken}>
            <span className="flash-countdown-label" aria-hidden="true">
                {label}
            </span>
            <span className="flash-countdown-clock" aria-hidden="true">
                {parts && parts.days > 0 ? <span className="flash-countdown-days">{parts.days} ngày</span> : null}
                {cells.map((cell, index) => (
                    <span key={index} className="flash-countdown-group">
                        {index > 0 ? <span className="flash-countdown-sep">:</span> : null}
                        <span className="flash-countdown-box">{cell}</span>
                    </span>
                ))}
            </span>
        </div>
    );
}
