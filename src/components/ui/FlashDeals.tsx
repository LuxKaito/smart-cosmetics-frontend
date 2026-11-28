"use client";

import { useMemo, useRef } from "react";
import Link from "next/link";
import type { Product } from "../../types/product";
import ProductCard, { enrichProducts } from "./ProductCard";

interface FlashDealsProps {
    deals: Product[];
    title: string;
    /** Link "Xem tất cả" (danh sách sản phẩm cùng cách sắp xếp). */
    viewAllHref?: string;
    showTitle?: boolean;
    variant?: "hot" | "plain";
}

// Băng chuyền thẻ sản phẩm của trang chủ ("Deal hot", "Sản phẩm mới về"). Không có đồng hồ đếm ngược: cửa hàng chưa
// có chương trình khuyến mãi giới hạn thời gian thật.
export default function FlashDeals({
    deals,
    title,
    viewAllHref = "/products",
    showTitle = true,
    variant = "hot",
}: FlashDealsProps) {
    const trackRef = useRef<HTMLDivElement | null>(null);
    const enrichedDeals = useMemo(
        () =>
            enrichProducts(
                Array.isArray(deals) ? deals : [],
                title.toUpperCase(),
            ),
        [deals, title],
    );

    if (enrichedDeals.length === 0) {
        return null;
    }

    const scrollByCards = (direction: number) => {
        const track = trackRef.current;
        if (!track) return;

        const step = 240;
        const maxScrollLeft = track.scrollWidth - track.clientWidth;

        if (direction > 0 && track.scrollLeft >= maxScrollLeft - 8) {
            track.scrollTo({ left: 0, behavior: "smooth" });
            return;
        }

        if (direction < 0 && track.scrollLeft <= 8) {
            track.scrollTo({ left: maxScrollLeft, behavior: "smooth" });
            return;
        }

        track.scrollBy({ left: direction * step, behavior: "smooth" });
    };

    const sectionClassName = `flash-deals${variant === "plain" ? " is-plain" : ""}`;

    const content = (
        <section className={sectionClassName} aria-label={title}>
            <div className="flash-deals-header">
                <div className="flash-deals-title">
                    <h2 className={showTitle ? undefined : "flash-deals-visually-hidden"}>
                        {title}
                    </h2>
                </div>
                <Link href={viewAllHref} className="flash-deals-all">
                    Xem tất cả
                </Link>
            </div>

            <div className="flash-deals-track-wrap">
                <button
                    type="button"
                    className="flash-deals-nav home-carousel-arrow home-carousel-arrow--prev is-left"
                    aria-label="Xem sản phẩm trước"
                    onClick={() => scrollByCards(-1)}>
                    ‹
                </button>
                <button
                    type="button"
                    className="flash-deals-nav home-carousel-arrow home-carousel-arrow--next is-right"
                    aria-label="Xem sản phẩm tiếp theo"
                    onClick={() => scrollByCards(1)}>
                    ›
                </button>

                <div ref={trackRef} className="flash-deals-track" role="list">
                    {enrichedDeals.map((deal, index) => (
                        <div
                            key={`${deal._id || deal.id || deal.name}-${index}`}
                            className="flash-deal-item"
                            role="listitem">
                            <ProductCard item={deal} />
                        </div>
                    ))}
                </div>
            </div>

        </section>
    );

    return content;
}
