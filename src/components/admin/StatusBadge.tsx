"use client";

interface StatusBadgeProps {
    children: string;
    tone?: "pink" | "green" | "blue" | "orange" | "gray" | "red" | "purple";
}

// Chữ đậm hơn nền đủ tương phản 4.5:1 (hồng, cam, đỏ cũ quá nhạt trên nền chip).
const toneClass: Record<NonNullable<StatusBadgeProps["tone"]>, string> = {
    pink: "bg-[#FFE3EC] text-[#B14063]",
    green: "bg-[#E8F9EE] text-[#15803D]",
    blue: "bg-[#E6F0FF] text-[#1D4ED8]",
    orange: "bg-[#FFF0DF] text-[#B45309]",
    gray: "bg-[#EEF0F4] text-[#5F5157]",
    red: "bg-[#FFE7EE] text-[#BE123C]",
    purple: "bg-[#F1E9FF] text-[#7C3AED]",
};

export default function StatusBadge({ children, tone = "pink" }: StatusBadgeProps) {
    return (
        <span
            className={`inline-flex max-w-full items-center truncate whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${toneClass[tone]}`}>
            {children}
        </span>
    );
}
