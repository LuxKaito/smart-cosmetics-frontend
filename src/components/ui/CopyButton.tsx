"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";

/**
 * Nút chép một giá trị (số tài khoản, mã thanh toán, mã tham chiếu ngân hàng...).
 * `label` là tên giá trị ở dạng chữ thường, dùng cho aria-label và thông báo ("Đã sao chép {label}.").
 * `compact`: chỉ hiện biểu tượng (ô bảng, dòng chữ nhỏ).
 */
export default function CopyButton({
    value,
    label,
    compact = false,
    className = "",
}: {
    value: string;
    label: string;
    compact?: boolean;
    className?: string;
}) {
    const [copied, setCopied] = useState(false);
    const timerRef = useRef<number | undefined>(undefined);

    useEffect(() => () => window.clearTimeout(timerRef.current), []);

    if (!value) return null;

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(value);
            setCopied(true);
            toast.success(`Đã sao chép ${label}.`);
            window.clearTimeout(timerRef.current);
            timerRef.current = window.setTimeout(() => setCopied(false), 2000);
        } catch {
            toast.error("Không sao chép được, bạn vui lòng chép tay.");
        }
    };

    const Icon = copied ? Check : Copy;

    if (compact) {
        return (
            <button
                type="button"
                onClick={() => void handleCopy()}
                title={`Sao chép ${label}`}
                aria-label={`Sao chép ${label}`}
                className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#FFD4E1] bg-white text-[#B14063] transition hover:bg-[#FFF0F5] ${className}`}>
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
        );
    }

    return (
        <button
            type="button"
            onClick={() => void handleCopy()}
            aria-label={`Sao chép ${label}`}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#FFD4E1] bg-white px-3 py-2 text-xs font-semibold text-[#B14063] transition hover:bg-[#FFF0F5] ${className}`}>
            <Icon className="h-4 w-4" aria-hidden="true" />
            {copied ? "Đã chép" : "Sao chép"}
        </button>
    );
}
