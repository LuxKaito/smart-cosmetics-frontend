"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import type { LucideIcon } from "lucide-react";

// Khối dựng trang Tổng quan, chép bố cục `dashboard/{kpi-row,panel,section-label,tone}` của CN1N sang Tailwind 3,
// giữ tông hồng của LuxBerry cho khung; biểu đồ dùng bảng màu nhiều sắc bên dưới.

/**
 * Bảng màu chuỗi của biểu đồ, xếp cố định (không xoay vòng): hồng → xanh trời → hổ phách → xanh ngọc → tím. Đúng thứ tự
 * này đã chạy bộ kiểm tra bảng màu (skill dataviz `validate_palette.js`, nền trắng): đủ tương phản 3:1, các cặp KỀ NHAU
 * tách được cả với người mù màu đỏ–lục (đổi thứ tự thì phải kiểm lại: hồng cạnh xanh ngọc, xanh trời cạnh xanh ngọc
 * không đạt). Mục thứ 6 trở đi gộp vào "Khác" màu xám trung tính (cố ý không màu, tương phản thấp nên luôn đi kèm chú giải
 * có nhãn và số), không sinh thêm màu.
 */
export const SERIES_COLORS = ["#D6336C", "#0284C7", "#D97706", "#0D9488", "#7C3AED"] as const;
export const OTHER_COLOR = "#A8A0A4";

/** Màu nét/vùng một chuỗi (doanh thu, số đơn) — hồng đậm của thương hiệu. */
export const BRAND_SERIES = "#D6336C";
export const AXIS_TICK = { fill: "#7A6A70", fontSize: 12 } as const;
export const GRID_STROKE = "#F4E4EA";

export const TOOLTIP_STYLE = {
    border: "1px solid #F6DCE6",
    borderRadius: 12,
    boxShadow: "0 14px 34px rgba(43,27,36,0.12)",
    fontSize: 13,
} as const;

export const money = (value: number) => `${Number(value || 0).toLocaleString("vi-VN")}đ`;
export const count = (value: number) => Number(value || 0).toLocaleString("vi-VN");
/** Trục tiền gọn: 1,2 tr / 850 N. */
export const compactMoney = (value: number) => {
    const amount = Number(value || 0);
    if (Math.abs(amount) >= 1_000_000) return `${(amount / 1_000_000).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} tr`;
    if (Math.abs(amount) >= 1_000) return `${Math.round(amount / 1_000).toLocaleString("vi-VN")} N`;
    return amount.toLocaleString("vi-VN");
};

/** Phần trăm nguyên của `part` trên `total`; `total = 0` thì 0 thay vì NaN. */
export const pct = (part: number, total: number) => (total > 0 ? Math.round((part / total) * 100) : 0);

export type Tone = "pink" | "sky" | "amber" | "teal" | "violet" | "rose";

export const TONE: Record<Tone, { iconBg: string; text: string; bar: string; track: string }> = {
    pink: { iconBg: "bg-[#FFE4EE]", text: "text-[#B14063]", bar: "bg-[#D6336C]", track: "bg-[#FFE4EE]" },
    sky: { iconBg: "bg-sky-100", text: "text-sky-700", bar: "bg-sky-600", track: "bg-sky-100" },
    amber: { iconBg: "bg-amber-100", text: "text-amber-700", bar: "bg-amber-600", track: "bg-amber-100" },
    teal: { iconBg: "bg-teal-100", text: "text-teal-700", bar: "bg-teal-600", track: "bg-teal-100" },
    violet: { iconBg: "bg-violet-100", text: "text-violet-700", bar: "bg-violet-600", track: "bg-violet-100" },
    rose: { iconBg: "bg-rose-100", text: "text-rose-700", bar: "bg-rose-600", track: "bg-rose-100" },
};

const CARD = "rounded-2xl border border-[#F3E3EA] bg-white shadow-[0_8px_24px_rgba(43,27,36,0.04)]";

/** Thanh tiến độ mảnh: chạy từ 0 tới `value`% sau khi hiện (tắt khi người dùng chọn giảm chuyển động). */
function ProgressBar({ value, tone, label }: { value: number; tone: Tone; label: string }) {
    const [shown, setShown] = useState(false);
    useEffect(() => {
        const frame = window.requestAnimationFrame(() => setShown(true));
        return () => window.cancelAnimationFrame(frame);
    }, []);
    const width = Math.max(0, Math.min(100, value));
    return (
        <div
            role="progressbar"
            aria-label={label}
            aria-valuenow={width}
            aria-valuemin={0}
            aria-valuemax={100}
            className={`mt-auto h-1.5 w-full overflow-hidden rounded-full ${TONE[tone].track}`}>
            <div
                className={`h-full rounded-full motion-safe:transition-[width] motion-safe:duration-700 motion-safe:ease-out ${TONE[tone].bar}`}
                style={{ width: `${shown ? width : 0}%` }}
            />
        </div>
    );
}

/** Thẻ số liệu: biểu tượng tròn màu + nhãn, số lớn, dòng phụ; có tỷ lệ thì thêm thanh tiến độ ở đáy. */
export function KpiCard({
    label,
    value,
    icon: Icon,
    tone,
    sub,
    href,
    progress,
}: {
    label: string;
    value: string;
    icon: LucideIcon;
    tone: Tone;
    sub?: ReactNode;
    href?: string;
    /** 0–100. */
    progress?: number;
}) {
    // Số tiền ("12.345.000đ") dài hơn một con số ngắn: chữ nhỏ hơn để không tràn thẻ hẹp (2 thẻ một hàng trên điện thoại).
    const long = value.length > 7;
    const body = (
        <div
            className={`flex h-full flex-col gap-2.5 p-3 sm:gap-3 sm:p-4 ${CARD} ${
                href ? "transition-shadow hover:shadow-[0_14px_30px_rgba(177,64,99,0.12)] motion-safe:transition-[box-shadow,transform] motion-safe:hover:-translate-y-0.5" : ""
            }`}>
            <div className="flex items-center gap-2 sm:gap-3">
                <span
                    className={`flex size-8 shrink-0 items-center justify-center rounded-full sm:size-10 ${TONE[tone].iconBg} ${TONE[tone].text}`}>
                    <Icon size={18} aria-hidden="true" />
                </span>
                <span className="line-clamp-2 min-w-0 text-[13px] font-medium leading-snug text-[#6B5A62] sm:text-sm" title={label}>
                    {label}
                </span>
            </div>
            <div className="min-w-0">
                <div
                    className={`font-bold leading-none tabular-nums text-[#2B1B24] [overflow-wrap:anywhere] ${
                        long ? "text-lg sm:text-[22px]" : "text-[22px] sm:text-[28px]"
                    }`}>
                    {value}
                </div>
                {sub ? <div className="mt-1.5 text-xs text-[#6B5A62]">{sub}</div> : null}
            </div>
            {progress !== undefined ? <ProgressBar value={progress} tone={tone} label={`${label}: ${progress}%`} /> : null}
        </div>
    );
    if (!href) return body;
    return (
        <Link href={href} className="block h-full rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-[#F06C98] focus-visible:ring-offset-2">
            {body}
        </Link>
    );
}

const KPI_COLUMNS: Record<2 | 3 | 4, string> = {
    2: "lg:grid-cols-2",
    3: "lg:grid-cols-3",
    4: "lg:grid-cols-4",
};

/**
 * Hàng thẻ số liệu (tối đa 4 thẻ): một hàng từ 1024px, lưới 2 × 2 trên điện thoại / máy tính bảng. `columns` = số thẻ
 * khi ít hơn 4, để các thẻ chia đều cả hàng.
 */
export function KpiRow({ children, columns = 4 }: { children: ReactNode; columns?: 2 | 3 | 4 }) {
    return <div className={`grid grid-cols-2 gap-3 sm:gap-4 ${KPI_COLUMNS[columns]}`}>{children}</div>;
}

/** Tiêu đề một nhóm khối ("Vận hành", "Doanh thu"…): biểu tượng trong vòng tròn + chữ đậm, phần phụ sát phải. */
export function SectionLabel({ id, icon: Icon, children, aside }: { id: string; icon: LucideIcon; children: ReactNode; aside?: ReactNode }) {
    return (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 id={id} className="flex items-center gap-2 text-base font-semibold text-[#2B1B24]">
                <span className="flex size-7 items-center justify-center rounded-full bg-[#FFE4EE] text-[#B14063]">
                    <Icon size={15} aria-hidden="true" />
                </span>
                {children}
            </h2>
            {aside}
        </div>
    );
}

/** Khung một khối: tiêu đề, mô tả ngắn, liên kết "Xem…" ở góc phải; thân co giãn để các khối cùng hàng bằng chiều cao. */
export function Panel({
    title,
    subtitle,
    href,
    linkLabel = "Xem chi tiết",
    className = "",
    children,
}: {
    title: string;
    subtitle?: string;
    href?: string;
    linkLabel?: string;
    className?: string;
    children: ReactNode;
}) {
    return (
        <section className={`flex h-full min-w-0 flex-col p-5 ${CARD} ${className}`}>
            <header className="mb-4 flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <h3 className="text-base font-semibold text-[#2B1B24]">{title}</h3>
                    {subtitle ? <p className="text-xs text-[#6B5A62]">{subtitle}</p> : null}
                </div>
                {href ? (
                    <Link
                        href={href}
                        className="flex min-h-6 shrink-0 items-center gap-1 rounded text-xs font-semibold text-[#B14063] outline-none hover:underline focus-visible:ring-2 focus-visible:ring-[#F06C98]">
                        {linkLabel} <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                ) : null}
            </header>
            <div className="flex min-w-0 flex-1 flex-col">{children}</div>
        </section>
    );
}

export function PanelMessage({ children, tone = "muted" }: { children: ReactNode; tone?: "muted" | "warning" | "error" }) {
    const color = tone === "error" ? "text-[#BE123C]" : tone === "warning" ? "text-amber-800" : "text-[#6B5A62]";
    return <p className={`flex flex-1 items-center justify-center py-8 text-center text-sm ${color}`}>{children}</p>;
}

export function PanelSkeleton({ height = "h-56" }: { height?: string }) {
    return <div aria-hidden="true" className={`${height} w-full rounded-xl bg-[#FBEFF4] motion-safe:animate-pulse`} />;
}

export function KpiSkeletonRow({ cards = 4 }: { cards?: number }) {
    return (
        <KpiRow>
            {Array.from({ length: cards }, (_, index) => (
                <div key={index} aria-hidden="true" className={`h-[132px] ${CARD} bg-[#FFFBFD] motion-safe:animate-pulse`} />
            ))}
        </KpiRow>
    );
}

/** Chú giải donut: chấm màu, nhãn, số và phần trăm (màu chỉ ở chấm, chữ giữ màu chữ). */
export function LegendList({ rows }: { rows: Array<{ key: string; label: string; value: string; percent: number; color: string }> }) {
    return (
        <ul className="w-full min-w-0 flex-1 divide-y divide-[#F6E8EE]">
            {rows.map((row) => (
                <li key={row.key} className="flex items-center gap-2.5 py-2 text-sm">
                    <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: row.color }} />
                    <span className="min-w-0 flex-1 truncate text-[#2B1B24]" title={row.label}>
                        {row.label}
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums text-[#2B1B24]">{row.value}</span>
                    <span className="w-11 shrink-0 text-right text-xs tabular-nums text-[#6B5A62]">{row.percent}%</span>
                </li>
            ))}
        </ul>
    );
}
