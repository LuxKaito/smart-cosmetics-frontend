"use client";

import Image from "next/image";
import Link from "next/link";
import { ALL_PRODUCTS_HREF } from "../../lib/catalogLinks";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchBanners } from "../../services/contentService";

// Ảnh từ máy chủ khác (CDN, tệp do BFF phát) không đi qua bộ tối ưu ảnh của Next.
const isRemoteImage = (src: string) => /^https?:\/\//i.test(src);

export default function HeroBanners() {
    const [activeIndex, setActiveIndex] = useState(0);
    // Banner quản trị viên cấu hình: HERO cho băng chuyền chính, PROMO cho hai ô bên cạnh.
    // API là nguồn duy nhất: vị trí chưa có banner đang bật (hoặc API lỗi) thì không hiện, không dùng ảnh tĩnh.
    const { data: remoteBanners = [], isPending } = useQuery({
        queryKey: ["content-banners"],
        queryFn: () => fetchBanners(),
        staleTime: 5 * 60 * 1000,
    });
    const toSlide = (banner: (typeof remoteBanners)[number]) => ({
        image: banner.imageUrl,
        label: banner.title || "Ưu đãi LuxBerry",
        href: banner.linkUrl || ALL_PRODUCTS_HREF,
    });
    const heroSlides = remoteBanners
        .filter((banner) => banner.position === "HERO")
        .map(toSlide);
    const promoSlides = remoteBanners
        .filter((banner) => banner.position === "PROMO")
        .map(toSlide)
        .slice(0, 2);
    const mainBanners = heroSlides;
    const sideBanners = promoSlides;
    const bannerCount = mainBanners.length;

    useEffect(() => {
        setActiveIndex((current) => (current < bannerCount ? current : 0));
    }, [bannerCount]);

    useEffect(() => {
        if (bannerCount < 2) return;
        const interval = window.setInterval(() => {
            setActiveIndex((current) => (current + 1) % bannerCount);
        }, 5000);
        return () => window.clearInterval(interval);
    }, [bannerCount]);

    const showPrevious = () => {
        setActiveIndex((current) => (current - 1 + mainBanners.length) % mainBanners.length);
    };

    const showNext = () => {
        setActiveIndex((current) => (current + 1) % mainBanners.length);
    };

    // Đang tải thì giữ khung băng chuyền (tránh trang nhảy); tải xong mà không có banner nào thì bỏ cả khu.
    if (!isPending && !mainBanners.length && !sideBanners.length) return null;

    return (
        <div className="hero-banners">
            {isPending || mainBanners.length ? (
                <section className="hero-carousel" aria-label="Khuyến mãi nổi bật">
                    <div
                        className="hero-carousel-track"
                        style={{ transform: `translateX(-${activeIndex * 100}%)` }}>
                        {mainBanners.map((banner, index) => (
                            <Link
                                key={banner.image}
                                href={banner.href}
                                className={`hero-carousel-slide${activeIndex === index ? " is-active" : ""}`}
                                aria-hidden={activeIndex !== index}
                                tabIndex={activeIndex === index ? 0 : -1}>
                                <Image
                                    src={banner.image}
                                    alt={banner.label}
                                    fill
                                    priority={index === 0}
                                    fetchPriority={index === 0 ? "high" : undefined}
                                    unoptimized={isRemoteImage(banner.image)}
                                    sizes="(max-width: 960px) 100vw, 76vw"
                                />
                            </Link>
                        ))}
                    </div>

                    {bannerCount > 1 ? (
                        <>
                            <button
                                type="button"
                                className="hero-carousel-arrow home-carousel-arrow home-carousel-arrow--prev is-left"
                                onClick={showPrevious}
                                aria-label="Banner trước">
                                <ChevronLeft size={20} />
                            </button>
                            <button
                                type="button"
                                className="hero-carousel-arrow home-carousel-arrow home-carousel-arrow--next is-right"
                                onClick={showNext}
                                aria-label="Banner tiếp theo">
                                <ChevronRight size={20} />
                            </button>

                            <div className="hero-carousel-dots" aria-label="Chọn banner">
                                {mainBanners.map((banner, index) => (
                                    <button
                                        key={banner.image}
                                        type="button"
                                        className={index === activeIndex ? "is-active" : ""}
                                        onClick={() => setActiveIndex(index)}
                                        aria-label={`Hiển thị banner ${index + 1}`}
                                        aria-current={index === activeIndex}
                                    />
                                ))}
                            </div>
                        </>
                    ) : null}
                </section>
            ) : null}

            {sideBanners.length ? (
                <aside className="hero-side-banners" aria-label="Ưu đãi nhanh">
                    {sideBanners.map((banner) => (
                        <Link key={banner.image} href={banner.href} className="hero-side-banner">
                            <Image src={banner.image} alt={banner.label} fill unoptimized={isRemoteImage(banner.image)} sizes="(max-width: 960px) 50vw, 24vw" />
                        </Link>
                    ))}
                </aside>
            ) : null}
        </div>
    );
}
