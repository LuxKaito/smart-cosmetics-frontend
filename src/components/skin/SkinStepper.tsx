import { Check } from "lucide-react";

const STEPS = ["Chụp ảnh", "Trả lời nhanh", "Kết quả"] as const;

/** Thanh tiến trình 3 bước nối liền: vạch nối tô dần khi khách đi tiếp, bước xong có dấu tích.
 *  Màn rất hẹp (< 360px) chỉ giữ chữ của bước đang làm, các bước khác còn vòng tròn. */
export default function SkinStepper({
    current,
    className = "",
}: {
    /** Bước đang làm, đếm từ 0. */
    current: number;
    className?: string;
}) {
    return (
        <ol
            aria-label="Các bước phân tích da"
            className={`m-0 grid list-none grid-cols-3 p-0 ${className}`}>
            {STEPS.map((label, index) => {
                const done = index < current;
                const active = index === current;
                return (
                    <li
                        key={label}
                        aria-current={active ? "step" : undefined}
                        className="relative flex flex-col items-center text-center">
                        {index > 0 ? (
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
                            className={`relative z-10 flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold transition-colors duration-300 motion-reduce:transition-none ${
                                done
                                    ? "bg-[#F999B7] text-white"
                                    : active
                                      ? "bg-[#F999B7] text-white ring-4 ring-[#FFD4E1]"
                                      : "border-2 border-[#FFD4E1] bg-white text-[#7A6A70]"
                            }`}>
                            {done ? (
                                <Check className="h-4 w-4" strokeWidth={3} />
                            ) : (
                                index + 1
                            )}
                        </span>
                        <span
                            className={`mt-2 px-1 text-xs leading-tight sm:text-sm ${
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
