"use client";

import { useQuery } from "@tanstack/react-query";
import { TicketPercent } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { getErrorMessage } from "../../lib/errors";
import { fetchPublicVouchers, saveVoucher } from "../../services/voucherService";
import { useAuthStore } from "../../stores/authStore";
import type { Voucher } from "../../types/voucher";

const VOUCHER_LIMIT = 6;

const money = (value: number) => `${value.toLocaleString("vi-VN")}đ`;

const shortValue = (voucher: Voucher) =>
    voucher.discountType === "percent"
        ? `${voucher.discountValue}%`
        : voucher.discountValue >= 1000
          ? `${Math.round(voucher.discountValue / 1000).toLocaleString("vi-VN")}K`
          : money(voucher.discountValue);

const condition = (voucher: Voucher) => {
    const parts = [voucher.minOrderValue ? `Đơn từ ${money(voucher.minOrderValue)}` : "Mọi đơn hàng"];
    if (voucher.discountType === "percent" && voucher.maxDiscount) parts.push(`tối đa ${money(voucher.maxDiscount)}`);
    return parts.join(", ");
};

/** Dải voucher công khai đang có (GET /vouchers) dưới gallery; khách lưu mã bằng API sẵn có. Không có mã thì ẩn. */
export default function ProductVoucherStrip() {
    const router = useRouter();
    const pathname = usePathname();
    const user = useAuthStore((state) => state.user);
    const [savingCode, setSavingCode] = useState("");
    const [savedCodes, setSavedCodes] = useState<string[]>([]);
    const { data: vouchers = [] } = useQuery({
        queryKey: ["vouchers", "public", VOUCHER_LIMIT],
        queryFn: () => fetchPublicVouchers(VOUCHER_LIMIT),
        staleTime: 5 * 60_000,
    });

    if (!vouchers.length) return null;

    const handleSave = async (code: string) => {
        if (!user) {
            router.push(`/login?redirect=${encodeURIComponent(pathname)}`);
            return;
        }
        try {
            setSavingCode(code);
            await saveVoucher(code);
            setSavedCodes((codes) => [...codes, code]);
            toast.success(`Đã lưu voucher ${code}.`);
        } catch (error) {
            toast.error(getErrorMessage(error, "Không thể lưu voucher lúc này."));
        } finally {
            setSavingCode("");
        }
    };

    return (
        <section aria-label="Voucher đang có" className="rounded-2xl bg-[#FFF5F8] p-3 ring-1 ring-[#FFE3EC]">
            <h2 className="mb-2 flex items-center gap-1.5 text-[13px] font-extrabold text-[#2B1B24]">
                <TicketPercent size={16} className="text-[#F06C98]" aria-hidden="true" /> Mã giảm giá cho bạn
            </h2>
            <ul className="flex snap-x gap-2 overflow-x-auto pb-1 [scrollbar-width:thin]">
                {vouchers.map((voucher) => {
                    const saved = savedCodes.includes(voucher.code);
                    return (
                        <li
                            key={voucher.code}
                            className="flex w-[220px] shrink-0 snap-start items-stretch overflow-hidden rounded-xl bg-white ring-1 ring-[#F9D3E0]">
                            <div className="grid w-16 shrink-0 place-items-center border-r border-dashed border-[#F9C4D5] bg-[#FFE3EC] px-1 text-center">
                                <strong className="text-base font-black leading-none text-[#D84478]">
                                    {shortValue(voucher)}
                                </strong>
                            </div>
                            <div className="flex min-w-0 flex-1 flex-col justify-between gap-1 p-2">
                                <div className="min-w-0">
                                    <p className="truncate text-xs font-bold text-[#2B1B24]" title={voucher.name}>
                                        {voucher.code}
                                    </p>
                                    <p className="truncate text-[11px] text-[#7A6A70]" title={condition(voucher)}>
                                        {condition(voucher)}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    disabled={saved || savingCode === voucher.code}
                                    onClick={() => void handleSave(voucher.code)}
                                    className="self-end rounded-full bg-[#F06C98] px-3 py-1 text-[11px] font-bold text-white transition-colors hover:bg-[#D84478] disabled:bg-[#F3B7CA]">
                                    {saved ? "Đã lưu" : savingCode === voucher.code ? "Đang lưu…" : "Lưu mã"}
                                </button>
                            </div>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}
