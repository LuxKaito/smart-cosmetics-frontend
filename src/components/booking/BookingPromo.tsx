import Link from "next/link";
import { CalendarHeart, ChevronRight } from "lucide-react";

interface BookingPromoProps {
    /** "banner": khối rộng (trang chủ, Phân tích da); "inline": một dòng gọn (trang chi tiết sản phẩm). */
    variant?: "banner" | "inline";
    title?: string;
    description?: string;
}

/** Lối vào trang đặt lịch tư vấn /appointments/new. Không nêu tên / thời lượng dịch vụ: các thông tin đó do admin cài đặt. */
export default function BookingPromo({
    variant = "banner",
    title = "Đặt lịch tư vấn tại cửa hàng",
    description = "Gặp chuyên viên để soi da và nhận gợi ý chăm sóc hợp với bạn. Chọn giờ còn trống chỉ trong vài bước.",
}: BookingPromoProps) {
    if (variant === "inline") {
        return (
            <Link
                href="/appointments/new"
                className="group flex items-center gap-3 rounded-2xl bg-[#FFF5F8] px-4 py-3 outline-none ring-1 ring-[#FFE3EC] transition-colors hover:bg-[#FFEDF3] focus-visible:ring-2 focus-visible:ring-[#F06C98]">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-[#F06C98] ring-1 ring-[#FFD4E1]">
                    <CalendarHeart size={20} aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                    <strong className="block text-sm font-bold text-[#2B1B24]">{title}</strong>
                    <span className="block text-[13px] text-[#7A6A70]">{description}</span>
                </span>
                <ChevronRight
                    size={18}
                    className="shrink-0 text-[#D84478] motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5"
                    aria-hidden="true"
                />
            </Link>
        );
    }

    return (
        <section
            aria-label={title}
            className="relative overflow-hidden rounded-[24px] bg-gradient-to-r from-[#FFE3EC] via-[#FFF0F5] to-[#FFF7FA] px-5 py-5 ring-1 ring-[#FFD4E1] sm:px-8 sm:py-6">
            <span
                aria-hidden="true"
                className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-[#F999B7]/25 blur-2xl"
            />
            <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white text-[#F06C98] shadow-[0_8px_18px_rgba(240,108,152,0.18)]">
                    <CalendarHeart size={24} aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                    <h2 className="m-0 text-lg font-bold text-[#2B1B24] sm:text-xl">{title}</h2>
                    <p className="mt-1 text-sm leading-6 text-[#5F5056]">{description}</p>
                </div>
                <Link
                    href="/appointments/new"
                    className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#F06C98] px-5 text-sm font-bold text-white shadow-[0_8px_18px_rgba(240,108,152,0.28)] outline-none transition-colors hover:bg-[#D84478] focus-visible:ring-2 focus-visible:ring-[#F06C98] focus-visible:ring-offset-2">
                    Đặt lịch ngay <ChevronRight size={16} aria-hidden="true" />
                </Link>
            </div>
        </section>
    );
}
