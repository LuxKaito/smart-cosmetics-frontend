import { Zap } from "lucide-react";

/** Nhãn "Flash sale" của dòng giỏ hàng / tóm tắt thanh toán được máy chủ tính giá flash. */
export default function FlashSaleTag({ className = "" }: { className?: string }) {
    return (
        <span
            className={`inline-flex items-center gap-0.5 whitespace-nowrap rounded-full bg-gradient-to-r from-[#C2185B] to-[#D32F2F] px-2 py-0.5 text-[11px] font-extrabold leading-4 text-white ${className}`.trim()}>
            <Zap size={11} aria-hidden="true" />
            Flash sale
        </span>
    );
}
