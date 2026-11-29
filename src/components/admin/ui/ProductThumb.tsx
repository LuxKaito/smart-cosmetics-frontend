"use client";

import Image from "next/image";
import { useState } from "react";
import { Package } from "lucide-react";
import { canOptimizeImage } from "../../../lib/images";

/**
 * Ảnh nhỏ của sản phẩm trong bảng / danh sách quản trị. Không có ảnh hoặc ảnh tải lỗi thì hiện biểu tượng hộp thay vì
 * một ô trống (ô trống trông như ảnh chưa tải xong). Host ngoài danh sách tối ưu của Next thì tải thẳng (`unoptimized`).
 */
export default function ProductThumb({ src, size = 40 }: { src?: string | null; size?: number }) {
    const [failedSrc, setFailedSrc] = useState<string | null>(null);
    const box = "shrink-0 rounded-lg border border-[#F3E3EA] bg-[#FFF7FA]";
    const style = { width: size, height: size };

    if (!src || failedSrc === src) {
        return (
            <span aria-hidden="true" className={`${box} flex items-center justify-center text-[#C79AAB]`} style={style}>
                <Package size={Math.round(size * 0.45)} />
            </span>
        );
    }
    return (
        <Image
            src={src}
            alt=""
            width={size}
            height={size}
            unoptimized={!canOptimizeImage(src)}
            onError={() => setFailedSrc(src)}
            className={`${box} object-cover`}
            style={style}
        />
    );
}
