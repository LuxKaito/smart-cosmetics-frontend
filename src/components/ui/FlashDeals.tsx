"use client";

import { useMemo, useRef, type ReactNode } from "react";
import Link from "next/link";
import { ALL_PRODUCTS_HREF } from "../../lib/catalogLinks";
import type { Product } from "../../types/product";
import ProductCard, { enrichProducts } from "./ProductCard";

interface FlashDealsProps {
    deals: Product[];
    title: string;
    /** Link "Xem tất cả" (danh sách sản phẩm cùng cách sắp xếp); null thì ẩn (Flash Sale không có trang riêng). */
    viewAllHref?: string | null;
    showTitle?: boolean;
    variant?: "hot" | "plain";
    /** Class thêm cho khung (vd. `is-flash-sale`). */
    className?: string;
    /** Biểu tượng đứng trước tiêu đề. */
    titleIcon?: ReactNode;
    /** Phần thêm ở đầu khối, cạnh tiêu đề (đồng hồ đếm ngược của Flash Sale). */
    headerAside?: ReactNode;
    /** Tự dựng thẻ thay cho ProductCard (thẻ Flash Sale có thanh "Đã bán x/y"). */
    renderItem?: (item: Product, index: number) => ReactNode;
}

// Băng chuyền thẻ sản phẩm của trang chủ ("Flash Sale", "Deal hot", "Sản phẩm mới về"). Đồng hồ đếm ngược chỉ có ở
// Flash Sale (truyền qua `headerAside`, mốc giờ thật của đợt); "Deal hot" không giới hạn thời gian nên không có.
export default function FlashDeals({
    deals,
    title,
    viewAllHref = ALL_PRODUCTS_HREF,
    showTitle = true,
    variant = "hot",
    className = "",
    titleIcon,
    headerAside,
    renderItem,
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
        // Người dùng bật giảm chuyển động thì nhảy thẳng, không cuộn mượt.
        const behavior: ScrollBehavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches
            ? "auto"
            : "smooth";

        if (direction > 0 && track.scrollLeft >= maxScrollLeft - 8) {
            track.scrollTo({ left: 0, behavior });
            return;
        }

        if (direction < 0 && track.scrollLeft <= 8) {
            track.scrollTo({ left: maxScrollLeft, behavior });
            return;
        }

        track.scrollBy({ left: direction * step, behavior });
    };

    const sectionClassName = `flash-deals${variant === "plain" ? " is-plain" : ""}${className ? ` ${className}` : ""}`;

    const content = (
        <section className={sectionClassName} aria-label={title}>
            <div className="flash-deals-header">
                <div className="flash-deals-title">
                    <h2 className={showTitle ? undefined : "flash-deals-visually-hidden"}>
                        {titleIcon}
                        {title}
                    </h2>
                </div>
                {headerAside}
                {viewAllHref ? (
                    <Link href={viewAllHref} className="flash-deals-all">
                        Xem tất cả
                    </Link>
                ) : null}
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
                            {renderItem ? renderItem(deal, index) : <ProductCard item={deal} />}
                        </div>
                    ))}
                </div>
            </div>

        </section>
    );

    return content;
}
