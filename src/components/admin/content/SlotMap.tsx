"use client";

import { Loader2, RotateCcw } from "lucide-react";
import type { BannerSlot, BannerSlotFallback, BannerSlotsResult } from "../../../types/content";

/** Ô đang chọn: một vị trí banner hoặc "Góc làm đẹp" (bài ghim). */
export type SlotKey = BannerSlot["position"] | "POSTS";

/** Ô trống thì trang chủ làm gì (nhãn khi `liveCount = 0`). */
export const FALLBACK_LABELS: Record<BannerSlotFallback, string> = {
    DEFAULT_IMAGE: "Đang dùng ảnh mặc định",
    AUTO: "Đang lấy tự động",
    HIDDEN: "Đang ẩn trên trang chủ",
    KEEP: "Chưa có ảnh nào hiện",
};

interface SlotMapProps {
    slots?: BannerSlotsResult;
    loading: boolean;
    /** Lỗi tải danh sách ô (vd BFF cũ chưa có `GET /admin/content/slots`). */
    error?: string;
    onRetry: () => void;
    selected: SlotKey | "";
    onSelect: (slot: SlotKey) => void;
    /** `id` của khung bên phải mà danh sách điều khiển. */
    controls: string;
    /** Số bài đang ghim đọc từ danh sách ghim (vẫn đúng khi API ô lỗi); không có thì lấy `postPins.count`. */
    pinCount?: number;
}

type Tone = "live" | "empty" | "full";

const DOT_CLASS: Record<Tone, string> = {
    live: "bg-[#15803D]",
    full: "bg-[#B45309]",
    empty: "bg-[#A79BA1]",
};

/**
 * Sơ đồ trang chủ: các ô theo đúng thứ tự trên trang (`GET /admin/content/slots`) và cuối cùng là "Góc làm đẹp" (bài
 * ghim). Mỗi dòng: tên, `đang hiện/tối đa`, chấm trạng thái (xanh = có ảnh, cam = đã đủ, xám = trống) và nhãn ô trống.
 * Ô đang chọn nằm trên URL (`?slot=`). Màn hẹp thì sơ đồ nằm trên, khung chi tiết bên dưới.
 */
export default function SlotMap({ slots, loading, error, onRetry, selected, onSelect, controls, pinCount }: SlotMapProps) {
    const pins = pinCount ?? slots?.postPins.count ?? 0;
    const pinLimit = slots?.postPins.limit ?? 8;
    const row = (key: SlotKey, label: string, count: number, limit: number, extra: string, tone: Tone) => {
        const active = selected === key;
        return (
            <li key={key}>
                <button
                    type="button"
                    onClick={() => onSelect(key)}
                    aria-current={active ? "true" : undefined}
                    aria-controls={controls}
                    className={`flex w-full items-start gap-3 rounded-xl border px-3 py-2.5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#F06C98] ${
                        active
                            ? "border-[#F3C6D6] bg-[#FFF0F5]"
                            : "border-transparent hover:border-[#F3E3EA] hover:bg-[#FFF9FB]"
                    }`}>
                    <span aria-hidden="true" className={`mt-1.5 size-2.5 shrink-0 rounded-full ${DOT_CLASS[tone]}`} />
                    <span className="min-w-0 flex-1">
                        <span className={`block truncate text-sm font-semibold ${active ? "text-[#B14063]" : "text-[#2B1B24]"}`}>
                            {label}
                        </span>
                        {extra ? <span className="block truncate text-xs text-[#6B5A62]">{extra}</span> : null}
                    </span>
                    <span className="shrink-0 text-sm font-bold tabular-nums text-[#2B1B24]">
                        {count}/{limit}
                        <span className="sr-only"> đang hiện</span>
                    </span>
                </button>
            </li>
        );
    };

    return (
        <nav aria-label="Sơ đồ trang chủ" className="rounded-2xl border border-[#F3E3EA] bg-white p-2 shadow-[0_8px_24px_rgba(43,27,36,0.04)]">
            <p className="px-2 pb-1 pt-1.5 text-xs font-semibold uppercase tracking-wide text-[#6B5A62]">Từ trên xuống trang chủ</p>
            {loading ? (
                <p className="flex items-center gap-2 px-3 py-4 text-sm text-[#6B5A62]">
                    <Loader2 size={15} className="animate-spin" aria-hidden="true" /> Đang tải các ô...
                </p>
            ) : error ? (
                <div role="alert" className="m-1 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] p-3 text-sm text-[#BE123C]">
                    <p>{error}</p>
                    <button
                        type="button"
                        onClick={onRetry}
                        className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-[#B14063] outline-none ring-1 ring-[#F3C6D6] hover:bg-[#FFF5F8] focus-visible:ring-2 focus-visible:ring-[#F06C98]">
                        <RotateCcw size={13} aria-hidden="true" /> Thử lại
                    </button>
                </div>
            ) : null}
            <ul className="space-y-0.5">
                {(slots?.items ?? []).map((slot) => {
                    const empty = slot.liveCount === 0;
                    const notes = [
                        empty ? FALLBACK_LABELS[slot.fallback] : "",
                        slot.scheduledCount ? `${slot.scheduledCount} lên lịch` : "",
                    ].filter(Boolean);
                    return row(
                        slot.position,
                        slot.label,
                        slot.liveCount,
                        slot.limit,
                        notes.join(" · "),
                        empty ? "empty" : slot.liveCount >= slot.limit ? "full" : "live",
                    );
                })}
                {row(
                    "POSTS",
                    "Góc làm đẹp (bài ghim)",
                    pins,
                    pinLimit,
                    pins ? "Bài mới nhất lấp chỗ còn lại" : "Đang lấy bài mới nhất",
                    !pins ? "empty" : pins >= pinLimit ? "full" : "live",
                )}
            </ul>
        </nav>
    );
}
