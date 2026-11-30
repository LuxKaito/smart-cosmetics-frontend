import { Check } from "lucide-react";

const STEPS = ["Chụp ảnh", "Trả lời nhanh", "Kết quả"] as const;

/** Thanh tiến trình 3 bước nối liền: vạch nối tô dần khi khách đi tiếp, bước xong có dấu tích.
 *  Màn rất hẹp (< 360px) chỉ giữ chữ của bước đang làm, các bước khác còn vòng tròn. */
export default function SkinStepper({
    current,
    className = "",
    compact = false,
}: {
    /** Bước đang làm, đếm từ 0. */
    current: number;
    className?: string;
    compact?: boolean;
}) {
    return (
        <ol
            aria-label="Các bước phân tích da"
            className={`m-0 grid list-none grid-cols-3 p-0 ${compact ? "gap-1" : ""} ${className}`}>
            {STEPS.map((label, index) => {
                const done = index < current;
                const active = index === current;
                return (
                    <li
                        key={label}
                        aria-current={active ? "step" : undefined}
                        className={compact
                            ? `flex min-h-10 items-center justify-center gap-1.5 rounded-xl px-1 text-center sm:gap-2 ${active ? "bg-[#F5E4ED]" : ""}`
                            : "relative flex flex-col items-center text-center"}>
                        {index > 0 && !compact ? (
                            // Vạch nối từ tâm vòng trước tới tâm vòng này; nằm dưới vòng tròn.
                            <span
                                aria-hidden="true"
                                className="absolute right-1/2 top-[18px] h-1 w-full -translate-y-1/2 overflow-hidden rounded-full bg-[#FFE5ED]">
                                <span
                                    className="block h-full rounded-full bg-[#F999B7] transition-[width] duration-500 ease-out motion-reduce:transition-none"
                                    style={{
                                        width: index <= current ? "100%" : "0%",
                                    }}
                                />
                            </span>
                        ) : null}
                        <span
                            aria-hidden="true"
                            className={compact
                                ? `grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11px] font-semibold ${active || done ? "bg-[#A73458] text-white" : "bg-white text-[#70606A]"}`
                                : `relative z-10 flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold transition-colors duration-300 motion-reduce:transition-none ${
                                done
                                    ? "bg-[#F999B7] text-white"
                                    : active
                                      ? "bg-[#F999B7] text-white ring-4 ring-[#FFD4E1]"
                                      : "border-2 border-[#FFD4E1] bg-white text-[#7A6A70]"
                            }`}>
                            {done ? (
                                <Check className={compact ? "h-3 w-3" : "h-4 w-4"} strokeWidth={3} />
                            ) : (
                                index + 1
                            )}
                        </span>
                        <span
                            className={compact
                                ? `text-xs leading-tight sm:text-sm ${active ? "font-semibold text-[#902A4E]" : "font-medium text-[#70606A]"}`
                                : `mt-2 px-1 text-xs leading-tight sm:text-sm ${
                                active
                                    ? "font-bold text-[#2B1B24]"
                                    : done
                                      ? "font-semibold text-[#B14063] max-[359px]:sr-only"
                                      : "font-medium text-[#7A6A70] max-[359px]:sr-only"
                            }`}>
                            {label}
                            {done ? (
                                <span className="sr-only"> (đã xong)</span>
                            ) : null}
                        </span>
                    </li>
                );
            })}
        </ol>
    );
}
