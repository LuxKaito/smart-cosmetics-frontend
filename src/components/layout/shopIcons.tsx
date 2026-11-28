import {
    Clock,
    Facebook,
    Gift,
    Heart,
    Instagram,
    Phone,
    Receipt,
    RotateCcw,
    ShieldCheck,
    Sparkles,
    Truck,
    Youtube,
    type LucideProps,
} from "lucide-react";
import type { ComponentType, SVGProps } from "react";
import type { ShopHighlightIcon, ShopSocialKey } from "../../types/settings";

// Icon tự vẽ cho dải cam kết dịch vụ và mạng xã hội ở footer: admin chọn tên icon trong Cài đặt, không tải ảnh lên.

type IconComponent = ComponentType<LucideProps>;

/** Thỏi son (lucide không có). Nét giống bộ lucide: viewBox 24, stroke 2, bo tròn. */
function LipstickIcon({ size = 24, strokeWidth = 2, ...props }: LucideProps) {
    return (
        <svg
            xmlns="http://www.w3.org/2000/svg"
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
            {...(props as SVGProps<SVGSVGElement>)}>
            <path d="M9 11V6.5L14 3v8" />
            <rect x="7.5" y="11" width="8" height="4" rx="1" />
            <path d="M6.5 15h10v5.5a.5.5 0 0 1-.5.5H7a.5.5 0 0 1-.5-.5Z" />
        </svg>
    );
}

export const HIGHLIGHT_ICONS: Record<ShopHighlightIcon, IconComponent> = {
    truck: Truck,
    gift: Gift,
    receipt: Receipt,
    lipstick: LipstickIcon,
    refresh: RotateCcw,
    shield: ShieldCheck,
    sparkles: Sparkles,
    clock: Clock,
    phone: Phone,
    heart: Heart,
};

function TiktokIcon({ size = 24, ...props }: LucideProps) {
    return (
        <svg
            xmlns="http://www.w3.org/2000/svg"
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="currentColor"
            {...(props as SVGProps<SVGSVGElement>)}>
            <path d="M16.6 3c.3 2.2 1.6 3.6 3.9 3.8v3.1a7 7 0 0 1-3.8-1.2v6.1c0 3.6-2.4 6.2-6 6.2a5.7 5.7 0 0 1-5.9-5.8c0-3.6 3-6.2 6.9-5.7v3.2c-1.9-.4-3.6.6-3.6 2.5 0 1.6 1.1 2.7 2.6 2.7 1.8 0 2.8-1.1 2.8-3.4V3Z" />
        </svg>
    );
}

/** Chữ "Zalo" trong khung bo tròn (tự vẽ, không dùng logo gốc). */
function ZaloIcon({ size = 24, ...props }: LucideProps) {
    return (
        <svg
            xmlns="http://www.w3.org/2000/svg"
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            {...(props as SVGProps<SVGSVGElement>)}>
            <rect x="2.5" y="4" width="19" height="15" rx="5" stroke="currentColor" strokeWidth="2" />
            <text
                x="12"
                y="14.6"
                textAnchor="middle"
                fontSize="7.4"
                fontWeight="800"
                fontFamily="Arial, sans-serif"
                fill="currentColor">
                Zalo
            </text>
        </svg>
    );
}

export const SOCIAL_LINKS: Record<ShopSocialKey, { label: string; icon: IconComponent }> = {
    facebook: { label: "Facebook", icon: Facebook },
    instagram: { label: "Instagram", icon: Instagram },
    tiktok: { label: "TikTok", icon: TiktokIcon },
    youtube: { label: "YouTube", icon: Youtube },
    zalo: { label: "Zalo", icon: ZaloIcon },
};
