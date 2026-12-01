"use client";

import Image from "next/image";
import { useState } from "react";
import { Package } from "lucide-react";
import { canOptimizeImage } from "../../../lib/images";

/**
 * Ảnh nhỏ của sản phẩm trong bảng / danh sách (quản trị, đơn hàng của khách, trang thanh toán). Không có ảnh hoặc ảnh
 * tải lỗi thì hiện biểu tượng hộp thay vì một ô trống (ô trống trông như ảnh chưa tải xong). Host ngoài danh sách tối ưu
 * của Next thì tải thẳng (`unoptimized`).
 * @param alt tên sản phẩm (dòng đơn, tóm tắt thanh toán); bỏ trống khi ảnh chỉ để trang trí
 */
export default function ProductThumb({ src, size = 40, alt = "" }: { src?: string | null; size?: number; alt?: string }) {
    const [failedSrc, setFailedSrc] = useState<string | null>(null);
    const box = "shrink-0 rounded-lg border border-[#F3E3EA] bg-[#FFF7FA]";
    const style = { width: size, height: size };

    if (!src || failedSrc === src) {
        return (
            <span
                {...(alt ? { role: "img", "aria-label": alt } : { "aria-hidden": true })}
                className={`${box} flex items-center justify-center text-[#C79AAB]`}
                style={style}>
                <Package size={Math.round(size * 0.45)} aria-hidden="true" />
            </span>
        );
    }
    return (
        <Image
            src={src}
            alt={alt}
            width={size}
            height={size}
            unoptimized={!canOptimizeImage(src)}
            onError={() => setFailedSrc(src)}
            className={`${box} object-cover`}
            style={style}
        />
    );
}
