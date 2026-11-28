"use client";

import { ChevronLeft, ChevronRight, ZoomIn } from "lucide-react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { canOptimizeImage } from "../../lib/images";

// Lightbox chỉ tải khi khách bấm phóng to (tách khỏi bundle đầu trang).
const ProductLightbox = dynamic(() => import("./ProductLightbox"), { ssr: false });

const MAIN_SIZES = "(min-width: 1280px) 520px, (min-width: 768px) 44vw, 100vw";

interface ProductGalleryProps {
    images: string[];
    name: string;
    activeIndex: number;
    onActiveIndexChange: (index: number) => void;
    discountPercent: number;
}

/**
 * Ảnh chính vuốt được (scroll-snap, không cần thư viện) + dải thumbnail dọc (desktop) / ngang (mobile); bấm ảnh để
 * phóng to. Chỉ có 1 ảnh thì ẩn thumbnail, mũi tên và chấm trang.
 */
export default function ProductGallery({
    images,
    name,
    activeIndex,
    onActiveIndexChange,
    discountPercent,
}: ProductGalleryProps) {
    const trackRef = useRef<HTMLDivElement>(null);
    const thumbsRef = useRef<HTMLDivElement>(null);
    const frameRef = useRef(0);
    const [lightboxOpen, setLightboxOpen] = useState(false);
    const hasMany = images.length > 1;

    // Đổi ảnh từ thumbnail / biến thể / mũi tên: nhảy thẳng tới ảnh (không cuộn mượt để không đi qua ảnh giữa).
    useEffect(() => {
        const track = trackRef.current;
        if (!track || !track.clientWidth) return;
        const current = Math.round(track.scrollLeft / track.clientWidth);
        if (current !== activeIndex) track.scrollTo({ left: activeIndex * track.clientWidth, behavior: "auto" });
        // Đưa thumbnail đang chọn vào giữa dải (chỉ cuộn dải, không cuộn cả trang như scrollIntoView).
        const strip = thumbsRef.current;
        const thumb = strip?.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`);
        if (strip && thumb) {
            strip.scrollTo({
                left: thumb.offsetLeft - (strip.clientWidth - thumb.offsetWidth) / 2,
                top: thumb.offsetTop - (strip.clientHeight - thumb.offsetHeight) / 2,
                behavior: "smooth",
            });
        }
    }, [activeIndex]);

    useEffect(() => () => cancelAnimationFrame(frameRef.current), []);

    const handleScroll = () => {
        cancelAnimationFrame(frameRef.current);
        frameRef.current = requestAnimationFrame(() => {
            const track = trackRef.current;
            if (!track || !track.clientWidth) return;
            const index = Math.round(track.scrollLeft / track.clientWidth);
            if (index !== activeIndex && index >= 0 && index < images.length) onActiveIndexChange(index);
        });
    };

    const go = (step: number) => onActiveIndexChange((activeIndex + step + images.length) % images.length);

    if (!images.length) {
        return (
            <div className="grid aspect-square w-full place-items-center rounded-2xl bg-[#FFF5F8] text-sm text-[#7A6A70]">
                Chưa có hình ảnh
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-3 md:flex-row-reverse">
            <div className="group relative min-w-0 flex-1">
                <div
                    ref={trackRef}
                    onScroll={hasMany ? handleScroll : undefined}
                    className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain rounded-2xl border border-[#F6E6EC] bg-white [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                    aria-roledescription="carousel"
                    aria-label={`Ảnh sản phẩm ${name}`}>
                    {images.map((src, index) => (
                        <div
                            key={`${src}-${index}`}
                            className="relative aspect-square w-full shrink-0 snap-center"
                            aria-roledescription="slide"
                            aria-label={`${index + 1} / ${images.length}`}
                            aria-hidden={index !== activeIndex}>
                            <button
                                type="button"
                                onClick={() => setLightboxOpen(true)}
                                tabIndex={index === activeIndex ? 0 : -1}
                                aria-label={`Phóng to ảnh ${index + 1}`}
                                className="absolute inset-0 cursor-zoom-in focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#F999B7]">
                                <Image
                                    src={src}
                                    alt={index === 0 ? name : `${name} - ảnh ${index + 1}`}
                                    fill
                                    sizes={MAIN_SIZES}
                                    priority={index === 0}
                                    fetchPriority={index === 0 ? "high" : undefined}
                                    loading={index === 0 ? undefined : "lazy"}
                                    unoptimized={!canOptimizeImage(src)}
                                    className="object-contain p-2"
                                />
                            </button>
                        </div>
                    ))}
                </div>

                {discountPercent > 0 ? (
                    <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-[#F21D2B] px-2.5 py-1 text-xs font-extrabold text-white">
                        -{discountPercent}%
                    </span>
                ) : null}
                <span className="pointer-events-none absolute bottom-3 right-3 hidden items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-[#574650] shadow-sm md:inline-flex">
                    <ZoomIn size={13} aria-hidden="true" /> Bấm để phóng to
                </span>

                {hasMany ? (
                    <>
                        <button
                            type="button"
                            onClick={() => go(-1)}
                            aria-label="Ảnh trước"
                            className="absolute left-2 top-1/2 hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-[#2B1B24] shadow-md transition-opacity hover:bg-white md:grid md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100">
                            <ChevronLeft size={20} aria-hidden="true" />
                        </button>
                        <button
                            type="button"
                            onClick={() => go(1)}
                            aria-label="Ảnh sau"
                            className="absolute right-2 top-1/2 hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-[#2B1B24] shadow-md transition-opacity hover:bg-white md:grid md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100">
                            <ChevronRight size={20} aria-hidden="true" />
                        </button>
                        <span className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-[#2B1B24]/60 px-2.5 py-0.5 text-[11px] font-semibold text-white md:hidden">
                            {activeIndex + 1} / {images.length}
                        </span>
                    </>
                ) : null}
            </div>

            {hasMany ? (
                // Desktop: cột thumbnail đặt tuyệt đối trong khung cao bằng ảnh chính, cuộn dọc khi nhiều ảnh.
                <div className="relative md:w-[72px] md:shrink-0">
                    <div
                        ref={thumbsRef}
                        className="flex gap-2 overflow-x-auto [scrollbar-width:none] md:absolute md:inset-0 md:flex-col md:overflow-y-auto md:overflow-x-hidden [&::-webkit-scrollbar]:hidden"
                        aria-label="Chọn ảnh sản phẩm">
                        {images.map((src, index) => (
                            <button
                                key={`${src}-${index}`}
                                type="button"
                                data-index={index}
                                onClick={() => onActiveIndexChange(index)}
                                aria-label={`Xem ảnh ${index + 1}`}
                                aria-current={index === activeIndex ? "true" : undefined}
                                className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 bg-white transition-colors md:h-[72px] md:w-[72px] ${
                                    index === activeIndex ? "border-[#F06C98]" : "border-[#F3E6EB] hover:border-[#F9B6CB]"
                                }`}>
                                <Image
                                    src={src}
                                    alt=""
                                    fill
                                    sizes="72px"
                                    unoptimized={!canOptimizeImage(src)}
                                    className="object-contain p-1"
                                />
                            </button>
                        ))}
                    </div>
                </div>
            ) : null}

            {lightboxOpen ? (
                <ProductLightbox
                    images={images}
                    name={name}
                    index={activeIndex}
                    onIndexChange={onActiveIndexChange}
                    onClose={() => setLightboxOpen(false)}
                />
            ) : null}
        </div>
    );
}
