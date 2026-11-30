import type { ReactNode } from "react";
import { Camera, LoaderCircle, Stethoscope } from "lucide-react";

// Lớp Tailwind dùng lại trong các thành phần "Phân tích da" (theo bảng màu trang khách của LuxBerry).
export const SKIN_CARD =
    "rounded-[24px] bg-white p-5 shadow-[0_10px_30px_rgba(249,153,183,0.15)] md:p-6";
export const SKIN_COMPACT_CARD =
    "rounded-2xl border border-[#EEE4EA] bg-white p-4 sm:p-6";
export const SKIN_COMPACT_PRIMARY =
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#A73458] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#952A4B] focus-visible:outline-[#A73458] focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:bg-[#F2E8ED] disabled:text-[#806A77]";
export const SKIN_BTN_PRIMARY =
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl bg-[#F999B7] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#f587aa] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B14063] disabled:cursor-not-allowed disabled:opacity-60";
export const SKIN_BTN_SECONDARY =
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-[#FFD4E1] bg-white px-5 py-3 text-sm font-semibold text-[#2B1B24] transition hover:bg-[#FFF7FA] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B14063] disabled:cursor-not-allowed disabled:opacity-60";
export const SKIN_BTN_GHOST =
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold text-[#7A6A70] transition hover:bg-[#FFF7FA] hover:text-[#B14063] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B14063] disabled:cursor-not-allowed disabled:opacity-60";

export function SkinSpinner({ className = "h-4 w-4" }: { className?: string }) {
    return (
        <LoaderCircle
            className={`animate-spin ${className}`}
            aria-hidden="true"
        />
    );
}

/** Thông báo lỗi (hồng đậm) hoặc lưu ý nhẹ (vàng nhạt). */
export function SkinMessage({
    tone = "error",
    children,
    className = "",
}: {
    tone?: "error" | "info";
    children: ReactNode;
    className?: string;
}) {
    const toneClass =
        tone === "error"
            ? "border-[#f0a3b6] bg-[#fff3f7] text-[#b14063]"
            : "border-[#f3dfb0] bg-[#fffaf0] text-[#7a5a1e]";
    return (
        <div
            role={tone === "error" ? "alert" : "status"}
            className={`rounded-2xl border px-4 py-3 text-sm ${toneClass} ${className}`}>
            {children}
        </div>
    );
}

/** Luôn hiện cùng kết quả phân tích da: kết quả chỉ để tham khảo, không thay chẩn đoán của bác sĩ. */
export function CareNotice({ className = "" }: { className?: string }) {
    return (
        <aside
            aria-label="Lưu ý quan trọng"
            className={`rounded-2xl border border-[#FFD4E1] border-l-4 border-l-[#F999B7] bg-[#FFF7FA] p-4 ${className}`}>
            <p className="flex items-center gap-2 text-sm font-bold text-[#B14063]">
                <Stethoscope className="h-5 w-5 shrink-0" aria-hidden="true" />
                Kết quả chỉ mang tính tham khảo
            </p>
            <p className="mt-1.5 text-sm leading-relaxed text-[#5F5056]">
                Phân tích từ ảnh giúp bạn chọn mỹ phẩm phù hợp hơn, không thay
                thế chẩn đoán của bác sĩ. Nếu da có vấn đề kéo dài hoặc nặng
                lên, bạn nên gặp bác sĩ da liễu để được thăm khám và có phác đồ
                chăm sóc phù hợp.
            </p>
        </aside>
    );
}

/** Ghi chú của máy chủ về ảnh đã dùng (ảnh tối, mờ, thiếu góc…). */
export function PhotoNotes({
    notes,
    className = "",
}: {
    notes: string[];
    className?: string;
}) {
    if (!notes.length) return null;
    return (
        <aside
            aria-label="Lưu ý về ảnh"
            className={`rounded-2xl border border-[#f3dfb0] border-l-4 border-l-[#e9b949] bg-[#fffaf0] p-4 text-[#5c4514] ${className}`}>
            <p className="flex items-center gap-2 text-sm font-bold">
                <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
                Lưu ý về ảnh
            </p>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm leading-relaxed">
                {notes.map((note) => (
                    <li key={note}>{note}</li>
                ))}
            </ul>
        </aside>
    );
}

/** Ô chọn lưu ảnh, mặc định KHÔNG chọn: không chọn thì máy chủ xoá ảnh ngay khi có kết quả, chỉ giữ số liệu. */
export function KeepPhotosChoice({
    checked,
    onChange,
    disabled = false,
    className = "",
    compact = false,
}: {
    checked: boolean;
    onChange: (checked: boolean) => void;
    disabled?: boolean;
    className?: string;
    compact?: boolean;
}) {
    return (
        <label
            className={`flex min-h-11 cursor-pointer items-start gap-3 border px-3.5 py-2.5 text-sm transition focus-within:ring-2 focus-within:ring-[#B14063] ${
                compact ? "rounded-xl border-[#EADEE5] bg-[#FCF8FA] hover:border-[#D8A9BE]" : "rounded-2xl border-[#FFD4E1] bg-[#FFF7FA] hover:border-[#F999B7]"
            } ${
                disabled ? "cursor-not-allowed opacity-70" : ""
            } ${className}`}>
            <input
                type="checkbox"
                checked={checked}
                disabled={disabled}
                onChange={(event) => onChange(event.target.checked)}
                className="mt-0.5 h-[18px] w-[18px] shrink-0 accent-[#F999B7] focus:outline-none"
            />
            <span className="min-w-0">
                <span className="block font-semibold leading-snug text-[#2B1B24]">
                    Lưu ảnh để so sánh lần sau
                </span>
                <span className="mt-0.5 block text-xs leading-relaxed text-[#7A6A70]">
                    Không chọn: ảnh bị xoá ngay sau khi phân tích.
                </span>
            </span>
        </label>
    );
}
