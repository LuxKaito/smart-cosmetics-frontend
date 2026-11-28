import { Check } from "lucide-react";

export const BOOKING_STEPS = ["Dịch vụ", "Ngày", "Giờ", "Xác nhận"] as const;

interface BookingProgressProps {
    /** Bước hiện tại, 1 – 4. */
    current: number;
    /** Bấm bước đã qua để quay lại sửa. */
    onStepClick: (step: number) => void;
}

/** Thanh tiến trình 4 bước; bước đã xong bấm được để quay lại, bước hiện tại có aria-current="step". */
export default function BookingProgress({ current, onStepClick }: BookingProgressProps) {
    return (
        <nav aria-label="Tiến trình đặt lịch">
            <ol className="flex items-center gap-1 sm:gap-2">
                {BOOKING_STEPS.map((label, index) => {
                    const step = index + 1;
                    const done = step < current;
                    const active = step === current;
                    const content = (
                        <>
                            <span
                                className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-bold transition-colors ${
                                    done
                                        ? "bg-[#F06C98] text-white"
                                        : active
                                          ? "bg-white text-[#D84478] ring-2 ring-[#F06C98]"
                                          : "bg-[#F6EEF1] text-[#9A8890]"
                                }`}>
                                {done ? <Check size={16} strokeWidth={3} aria-hidden="true" /> : step}
                            </span>
                            <span
                                className={`hidden text-sm sm:inline ${
                                    active ? "font-bold text-[#2B1B24]" : done ? "font-semibold text-[#574650]" : "text-[#9A8890]"
                                }`}>
                                {label}
                            </span>
                        </>
                    );
                    return (
                        <li key={label} className="flex min-w-0 flex-1 items-center gap-1 sm:gap-2 last:flex-none">
                            {done ? (
                                <button
                                    type="button"
                                    onClick={() => onStepClick(step)}
                                    aria-label={`Bước ${step}: ${label} (đã chọn, bấm để sửa)`}
                                    className="flex items-center gap-2 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-[#F06C98] focus-visible:ring-offset-2">
                                    {content}
                                </button>
                            ) : (
                                <span
                                    className="flex items-center gap-2"
                                    aria-current={active ? "step" : undefined}
                                    aria-label={`Bước ${step}: ${label}`}>
                                    {content}
                                </span>
                            )}
                            {step < BOOKING_STEPS.length ? (
                                <span
                                    aria-hidden="true"
                                    className={`h-0.5 min-w-3 flex-1 rounded-full ${done ? "bg-[#F06C98]" : "bg-[#EFE3E8]"}`}
                                />
                            ) : null}
                        </li>
                    );
                })}
            </ol>
            <p className="mt-2 text-xs font-semibold text-[#7A6A70] sm:hidden">
                Bước {current}/{BOOKING_STEPS.length}: {BOOKING_STEPS[current - 1]}
            </p>
        </nav>
    );
}
