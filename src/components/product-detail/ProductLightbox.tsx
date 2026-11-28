"use client";

import { ChevronLeft, ChevronRight, X } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, type TouchEvent } from "react";
import { createPortal } from "react-dom";
import { useModalDialog } from "../../hooks/useModalDialog";
import { canOptimizeImage } from "../../lib/images";

const SWIPE_MIN_DISTANCE = 48;

interface ProductLightboxProps {
    images: string[];
    name: string;
    index: number;
    onIndexChange: (index: number) => void;
    onClose: () => void;
}

/** Xem ảnh toàn màn hình: mũi tên / phím ← → / vuốt để đổi ảnh, Esc hoặc nút X để đóng. */
export default function ProductLightbox({ images, name, index, onIndexChange, onClose }: ProductLightboxProps) {
    const dialogRef = useRef<HTMLDivElement>(null);
    const touchStartX = useRef<number | null>(null);
    useModalDialog(true, onClose, dialogRef);

    const hasMany = images.length > 1;
    const go = (step: number) => onIndexChange((index + step + images.length) % images.length);

    useEffect(() => {
        if (!hasMany) return;
        const onKey = (event: KeyboardEvent) => {
            if (event.key === "ArrowLeft") onIndexChange((index - 1 + images.length) % images.length);
            if (event.key === "ArrowRight") onIndexChange((index + 1) % images.length);
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [hasMany, images.length, index, onIndexChange]);

    const onTouchStart = (event: TouchEvent) => {
        touchStartX.current = event.touches[0]?.clientX ?? null;
    };
    const onTouchEnd = (event: TouchEvent) => {
        const start = touchStartX.current;
        touchStartX.current = null;
        const end = event.changedTouches[0]?.clientX;
        if (!hasMany || start === null || end === undefined) return;
        const distance = end - start;
        if (Math.abs(distance) >= SWIPE_MIN_DISTANCE) go(distance < 0 ? 1 : -1);
    };

    const src = images[index] || images[0];

    return createPortal(
        <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-label={`Ảnh phóng to: ${name}`}
            tabIndex={-1}
            data-motion="off"
            className="fixed inset-0 z-[1700] flex flex-col bg-[#14090F] text-white outline-none">
            <div className="flex items-center justify-between px-4 py-3">
                <span className="text-sm font-semibold" aria-live="polite">
                    {index + 1} / {images.length}
                </span>
                <button
                    type="button"
                    onClick={onClose}
                    data-autofocus
                    aria-label="Đóng ảnh phóng to"
                    className="grid h-10 w-10 place-items-center rounded-full bg-white/10 hover:bg-white/20">
                    <X size={22} aria-hidden="true" />
                </button>
            </div>

            <div className="relative min-h-0 flex-1" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
                <Image
                    key={src}
                    src={src}
                    alt={`${name} - ảnh ${index + 1}`}
                    fill
                    sizes="100vw"
                    unoptimized={!canOptimizeImage(src)}
                    className="object-contain px-2 sm:px-16"
                />
                {hasMany ? (
                    <>
                        <button
                            type="button"
                            onClick={() => go(-1)}
                            aria-label="Ảnh trước"
                            className="absolute left-2 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/15 hover:bg-white/25 sm:left-4">
                            <ChevronLeft size={24} aria-hidden="true" />
                        </button>
                        <button
                            type="button"
                            onClick={() => go(1)}
                            aria-label="Ảnh sau"
                            className="absolute right-2 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/15 hover:bg-white/25 sm:right-4">
                            <ChevronRight size={24} aria-hidden="true" />
                        </button>
                    </>
                ) : null}
            </div>

            {hasMany ? (
                <div className="overflow-x-auto px-4 py-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    <div className="mx-auto flex w-max gap-2">
                    {images.map((thumb, thumbIndex) => (
                        <button
                            key={`${thumb}-${thumbIndex}`}
                            type="button"
                            onClick={() => onIndexChange(thumbIndex)}
                            aria-label={`Xem ảnh ${thumbIndex + 1}`}
                            aria-current={thumbIndex === index ? "true" : undefined}
                            className={`relative h-14 w-14 shrink-0 overflow-hidden rounded-md border-2 bg-white ${
                                thumbIndex === index ? "border-[#F999B7]" : "border-transparent opacity-60 hover:opacity-100"
                            }`}>
                            <Image
                                src={thumb}
                                alt=""
                                fill
                                sizes="56px"
                                unoptimized={!canOptimizeImage(thumb)}
                                className="object-contain p-0.5"
                            />
                        </button>
                    ))}
                    </div>
                </div>
            ) : null}
        </div>,
        document.body,
    );
}
