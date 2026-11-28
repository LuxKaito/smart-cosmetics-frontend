import { Droplet, Flame, HeartPulse, Sparkle, Waves } from "lucide-react";
import {
    capitalize,
    levelSteps,
    metricTiles,
    type MetricId,
} from "../../lib/skin/labels";
import type { SkinResult } from "../../types/skin";

const ICONS: Record<MetricId, typeof Droplet> = {
    acne: Flame,
    redness: HeartPulse,
    wrinkle: Waves,
    oil: Droplet,
    sensitive: Sparkle,
};

/** Năm ô chỉ số: mức độ dạng 0–3 vạch kèm nguồn của con số (đo từ ảnh hay từ câu trả lời). */
export default function ResultMetrics({ result }: { result: SkinResult }) {
    return (
        <ul
            aria-label="Chỉ số da"
            className="grid list-none gap-3 p-0 sm:grid-cols-2 lg:grid-cols-5">
            {metricTiles(result).map((tile) => {
                const Icon = ICONS[tile.id];
                const steps = levelSteps(tile.level);
                return (
                    <li
                        key={tile.id}
                        className="flex flex-col rounded-2xl border border-[#FFD4E1] bg-[#FFF7FA] p-4">
                        <div className="flex items-center gap-2 text-sm font-semibold text-[#2B1B24]">
                            <span
                                className={`flex h-8 w-8 items-center justify-center rounded-full ${
                                    tile.muted
                                        ? "bg-white text-[#7A6A70]"
                                        : "bg-[#FFD4E1] text-[#B14063]"
                                }`}>
                                <Icon className="h-4 w-4" aria-hidden="true" />
                            </span>
                            {tile.name}
                        </div>
                        <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1">
                            <span className="flex gap-1" aria-hidden="true">
                                {[1, 2, 3].map((bar) => (
                                    <span
                                        key={bar}
                                        className={`h-1.5 w-6 rounded-full ${
                                            bar <= steps
                                                ? "bg-[#F999B7]"
                                                : "bg-[#FFD4E1]/70"
                                        }`}
                                    />
                                ))}
                            </span>
                            <span className="whitespace-nowrap text-base font-bold text-[#2B1B24]">
                                {capitalize(tile.level)}
                            </span>
                        </div>
                        <p className="mt-1 text-sm leading-snug text-[#7A6A70]">
                            {tile.detail}
                        </p>
                        <p className="mt-auto pt-3 text-[11px] font-semibold uppercase tracking-wide text-[#7A6A70]">
                            {tile.basis}
                        </p>
                    </li>
                );
            })}
        </ul>
    );
}
