"use client";

import Link from "next/link";
import type { MouseEvent, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

export type IconActionTone = "neutral" | "danger" | "success";

const BASE =
    "inline-flex size-9 shrink-0 items-center justify-center rounded-lg border outline-none transition-colors focus-visible:ring-2 focus-visible:ring-offset-1";

/** Nguy hiểm đỏ, khôi phục xanh lá, còn lại trung tính (spec "Trang danh sách"). */
const TONE_CLASS: Record<IconActionTone, string> = {
    neutral:
        "border-[#EADDE2] bg-white text-[#2B1B24] hover:border-[#F3C6D6] hover:bg-[#FFF5F8] focus-visible:ring-[#F06C98]",
    danger: "border-[#FECDD3] bg-[#FFF1F2] text-[#BE123C] hover:bg-[#FFE4E6] focus-visible:ring-[#BE123C]",
    success: "border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D] hover:bg-[#DCFCE7] focus-visible:ring-[#15803D]",
};

const DISABLED_CLASS = "cursor-not-allowed border-[#EADDE2] bg-[#F5F2F3] text-[#A79BA1] focus-visible:ring-[#A79BA1]";

interface IconActionButtonProps {
    /** Việc nút làm ("Xem chi tiết", "Ẩn sản phẩm"…): vừa là `aria-label` vừa là tooltip. */
    label: string;
    icon: LucideIcon;
    tone?: IconActionTone;
    /** Có thì là liên kết (`next/link`); `external` mở tab mới. */
    href?: string;
    external?: boolean;
    onClick?: () => void;
    /** Khoá nút; `disabledReason` là tooltip giải thích vì sao (nên luôn có). */
    disabled?: boolean;
    disabledReason?: string;
    /** Nút đang chọn (vd dòng đang mở chi tiết). */
    pressed?: boolean;
}

/**
 * Nút vuông 36px chỉ có biểu tượng cho cột "Thao tác" của mọi bảng quản trị. Nút bị khoá dùng `aria-disabled` thay vì
 * `disabled`: vẫn nhận tiêu điểm bàn phím và rê chuột được để đọc lý do trong tooltip, bấm thì không làm gì.
 */
export default function IconActionButton({
    label,
    icon: Icon,
    tone = "neutral",
    href,
    external = false,
    onClick,
    disabled = false,
    disabledReason,
    pressed,
}: IconActionButtonProps) {
    const glyph = <Icon size={17} strokeWidth={2.1} aria-hidden="true" />;

    if (disabled) {
        const reason = disabledReason || "Không thực hiện được";
        return (
            <button
                type="button"
                aria-disabled="true"
                aria-label={`${label} (${reason})`}
                title={reason}
                onClick={(event: MouseEvent) => event.preventDefault()}
                className={`${BASE} ${DISABLED_CLASS}`}>
                {glyph}
            </button>
        );
    }

    const className = `${BASE} ${TONE_CLASS[tone]}`;
    if (href) {
        if (external) {
            return (
                <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${label} (mở tab mới)`}
                    title={label}
                    className={className}>
                    {glyph}
                </a>
            );
        }
        return (
            <Link href={href} aria-label={label} title={label} className={className}>
                {glyph}
            </Link>
        );
    }
    return (
        <button type="button" aria-label={label} title={label} aria-pressed={pressed} onClick={onClick} className={className}>
            {glyph}
        </button>
    );
}

/** Ô bọc các nút thao tác của một dòng: canh phải, khoảng cách đều. */
export function RowActions({ children }: { children: ReactNode }) {
    return <div className="flex items-center justify-end gap-1.5">{children}</div>;
}
