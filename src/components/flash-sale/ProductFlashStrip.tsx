"use client";

import { useRouter } from "next/navigation";
import { RotateCw, Zap } from "lucide-react";
import FlashCountdown from "./FlashCountdown";
import { flashStockOf, getFlashProgress, readStock } from "../../lib/flashSale";
import type { FlashInfo } from "../../types/flashSale";

interface ProductFlashStripProps {
    info: FlashInfo;
    /** Đợt còn trong khung giờ theo đồng hồ đã chỉnh lệch (useFlashWindowOpen). */
    windowOpen: boolean;
    /** `product.stock`: tồn kho còn bán được; thiếu thì không giới hạn số suất hiện ra. */
    stock?: number | null;
}

/**
 * Dải flash sale trên giá ở trang chi tiết: đồng hồ tới `ends_at`, "Còn x suất · tối đa y/đơn". Hết giờ ngay trên
 * trang thì thay bằng lời nhắc tải lại (giá trên trang đã tự về giá thường, tải lại để lấy số liệu mới từ máy chủ).
 * Số suất hiện ra không vượt tồn kho; kho trống thì báo "Hết hàng" thay vì "hết suất".
 */
export default function ProductFlashStrip({ info, windowOpen, stock }: ProductFlashStripProps) {
    const router = useRouter();
    // Tồn kho của biến thể được gắn suất (`variant_stock`) nếu backend gửi, không thì số trang truyền vào.
    const progress = getFlashProgress(info, flashStockOf(info, readStock(stock)));

    if (!windowOpen) {
        return (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#FFF7FA] px-4 py-3 text-sm text-[#7A6A70] ring-1 ring-[#FFE3EC]">
                <span>Flash sale của sản phẩm đã kết thúc, giá đã về giá thường.</span>
                <button
                    type="button"
                    onClick={() => router.refresh()}
                    className="inline-flex items-center gap-1.5 font-bold text-[#B14063] hover:underline">
                    <RotateCw size={14} aria-hidden="true" /> Tải lại trang
                </button>
            </div>
        );
    }

    return (
        <div className="product-flash-strip mt-4" aria-label="Flash sale">
            <span className="product-flash-strip-title">
                <Zap size={16} aria-hidden="true" />
                Flash sale
            </span>
            <FlashCountdown targetIso={info.ends_at} label="Kết thúc sau" size="compact" className="product-flash-strip-clock" />
            <span className="product-flash-strip-meta">
                {progress.outOfStock
                    ? "Hết hàng"
                    : progress.soldOut
                      ? "Đã hết suất giá flash"
                    : `Còn ${progress.remaining.toLocaleString("vi-VN")} suất${
                          info.per_order_limit ? ` · tối đa ${info.per_order_limit}/đơn` : ""
                      }`}
            </span>
        </div>
    );
}
