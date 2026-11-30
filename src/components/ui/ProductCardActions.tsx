"use client";

import { Search, ShoppingCart, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { canOptimizeImage } from "../../lib/images";

interface ProductCardActionsProps {
    name: string;
    href: string;
    image?: string;
    price: string | null;
    flashRemaining?: number;
    disabled: boolean;
    onPurchase: (checkout: boolean) => void;
}

export default function ProductCardActions({
    name,
    href,
    image,
    price,
    flashRemaining,
    disabled,
    onPurchase,
}: ProductCardActionsProps) {
    const [previewOpen, setPreviewOpen] = useState(false);
    const dialogRef = useRef<HTMLDialogElement>(null);
    const titleId = useId();

    useEffect(() => {
        const dialog = dialogRef.current;
        if (previewOpen && dialog && !dialog.open) dialog.showModal();
    }, [previewOpen]);

    return (
        <div className="product-card-actions">
            {flashRemaining !== undefined && (
                <span className="product-card-flash-remaining">
                    Còn {flashRemaining.toLocaleString("vi-VN")} suất Flash Sale
                </span>
            )}
            <button type="button" aria-label={`Xem nhanh ${name}`} title="Xem nhanh" onClick={() => setPreviewOpen(true)}>
                <Search size={17} aria-hidden="true" />
            </button>
            <button
                type="button"
                className="product-card-buy-now"
                aria-label={`Mua ngay ${name}`}
                disabled={disabled}
                onClick={() => onPurchase(true)}>
                Mua ngay
            </button>
            <button
                type="button"
                aria-label={`Thêm ${name} vào giỏ hàng`}
                title="Thêm vào giỏ hàng"
                disabled={disabled}
                onClick={() => onPurchase(false)}>
                <ShoppingCart size={17} aria-hidden="true" />
            </button>
            {previewOpen && (
                <dialog
                    ref={dialogRef}
                    aria-labelledby={titleId}
                    onClose={() => setPreviewOpen(false)}
                    onClick={(event) => {
                        if (event.target === event.currentTarget) event.currentTarget.close();
                    }}
                    className="product-card-preview">
                    <div className="grid gap-4 p-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] sm:p-6">
                        <button
                            type="button"
                            className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-white text-[#2B1B24] ring-1 ring-[#FFD4E1]"
                            aria-label="Đóng xem nhanh"
                            onClick={() => dialogRef.current?.close()}>
                            <X size={18} aria-hidden="true" />
                        </button>
                        {image && (
                            <div className="relative aspect-square overflow-hidden rounded-lg bg-white">
                                <Image src={image} alt={name} fill sizes="240px" className="object-contain" unoptimized={!canOptimizeImage(image)} />
                            </div>
                        )}
                        <div className="grid content-center gap-3 pr-5">
                            <h2 id={titleId} className="text-lg font-bold">{name}</h2>
                            {price && <p className="font-bold text-[#9F2450]">{price}</p>}
                            <Link href={href} className="w-fit font-semibold text-[#9F2450] underline underline-offset-4" onClick={() => dialogRef.current?.close()}>
                                Xem chi tiết
                            </Link>
                        </div>
                    </div>
                </dialog>
            )}
        </div>
    );
}
