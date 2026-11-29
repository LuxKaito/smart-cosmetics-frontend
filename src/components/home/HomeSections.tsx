"use client";

// Các khu dưới màn hình đầu của trang chủ tự tải dữ liệu khi được dựng. HomePage nạp file này bằng `dynamic()` bên trong
// LazySection, nên cả mã lẫn lời gọi API chỉ chạy khi người dùng cuộn gần tới.
import { useState } from "react";
import Image from "next/image";
import { useQuery } from "@tanstack/react-query";
import FlashDeals from "../ui/FlashDeals";
import FlashSaleSection from "../flash-sale/FlashSaleSection";
import { flashSaleTargetIso, useCurrentFlashSale } from "../../hooks/useFlashSale";
import EditorialSection from "../editorial/EditorialSection";
import { fetchHomeEditorialArticles } from "../../services/contentService";
import { fetchProducts } from "../../services/productService";
import { canOptimizeImage } from "../../lib/images";
import { uiImage } from "../../lib/media/uiImage";
import {
    fetchHotDeals,
    HOME_STALE_TIME_MS,
    homeQueryKeys,
    productsHref,
} from "./homeQueries";

const FLASH_SALE_CAT = uiImage("/mascots/flash-sale-cat.png");

function SectionPlaceholder({ minHeight }: { minHeight: number }) {
    return <div className="container" style={{ minHeight }} aria-busy="true" />;
}

/** Linh vật trang trí phía trên khối Flash Sale / Deal hot. */
function FlashSaleMascot() {
    return (
        <section className="container flash-sale-cat-section" aria-hidden="true">
            <div className="flash-sale-cat-stage">
                <span className="flash-sale-sparkle flash-sale-sparkle--one">✦</span>
                <span className="flash-sale-sparkle flash-sale-sparkle--two">✧</span>
                <span className="flash-sale-sparkle flash-sale-sparkle--three">✦</span>
                <span className="flash-sale-sparkle flash-sale-sparkle--four">✧</span>
                <Image
                    src={FLASH_SALE_CAT}
                    alt=""
                    width={1312}
                    height={1199}
                    sizes="(max-width: 480px) 160px, (max-width: 980px) 200px, 230px"
                    className="flash-sale-cat-image"
                    unoptimized={!canOptimizeImage(FLASH_SALE_CAT)}
                />
            </div>
        </section>
    );
}

/**
 * Flash Sale khi `GET /flash-sales/current` có đợt (đang chạy hoặc sắp mở trong 7 ngày); không có đợt, API lỗi
 * (kể cả BFF cũ chưa có API này) hoặc đợt vừa hết giờ thì về "Deal hot" như cũ. Gọi từ trình duyệt, không cache.
 */
export function HomeFlashSaleOrDeals() {
    const { data, isPending, refetch } = useCurrentFlashSale({ live: true });
    // Mốc (mã đợt + giờ) mà đồng hồ đã chạm 0; API trả lại đúng đợt đó (cache backend chưa kịp đổi) thì vẫn coi là hết.
    const [expiredKey, setExpiredKey] = useState<string | null>(null);
    const sale = data?.sale ?? null;
    const saleKey = sale ? `${sale.code}|${flashSaleTargetIso(sale)}` : null;

    if (isPending) return <SectionPlaceholder minHeight={560} />;

    const reachedTarget = saleKey !== null && expiredKey === saleKey;
    if (!sale || !sale.items.length || (sale.status === "ACTIVE" && reachedTarget)) return <HomeHotDeals />;

    return (
        <>
            <FlashSaleMascot />
            <section className="container">
                <FlashSaleSection
                    sale={sale}
                    opening={sale.status === "UPCOMING" && reachedTarget}
                    onExpire={() => {
                        setExpiredKey(saleKey);
                        void refetch();
                    }}
                />
            </section>
        </>
    );
}

/** "Deal hot": sản phẩm giảm giá nhiều nhất (giá gốc > giá bán), hiện % giảm trên thẻ; không có đồng hồ đếm ngược. */
export function HomeHotDeals() {
    const { data: deals = [], isPending } = useQuery({
        queryKey: homeQueryKeys.deals,
        queryFn: fetchHotDeals,
        staleTime: HOME_STALE_TIME_MS,
    });

    if (isPending) return <SectionPlaceholder minHeight={560} />;
    // Không có sản phẩm nào đang giảm giá thì bỏ cả khu (kể cả linh vật trang trí).
    if (!deals.length) return null;

    return (
        <>
            <FlashSaleMascot />
            <section className="container">
                <FlashDeals
                    deals={deals}
                    title="Deal hot"
                    viewAllHref={productsHref({ sort: "-discountPercent" })}
                />
            </section>
        </>
    );
}

export function HomeNewArrivals() {
    const { data, isPending } = useQuery({
        queryKey: homeQueryKeys.newArrivals,
        queryFn: () => fetchProducts({ page: 1, limit: 20, sort: "-createdAt", inStock: true }),
        staleTime: HOME_STALE_TIME_MS,
    });

    if (isPending) return <SectionPlaceholder minHeight={480} />;

    return (
        <section className="container">
            <FlashDeals
                deals={data?.items ?? []}
                title="Sản phẩm mới về"
                viewAllHref={productsHref({ sort: "-createdAt" })}
                variant="plain"
            />
        </section>
    );
}

/**
 * "Góc làm đẹp": bài admin ghim (theo thứ tự ghim) rồi bài review mới nhất lấp cho đủ 8, không trùng; chỉ lấy từ API
 * nội dung, lỗi hoặc chưa có bài thì ẩn mục. Bài ghim có thể là tin tức nên link theo loại của từng bài.
 */
export function HomeEditorial() {
    const { data: articles = [] } = useQuery({
        queryKey: homeQueryKeys.editorial,
        queryFn: () => fetchHomeEditorialArticles(),
        staleTime: HOME_STALE_TIME_MS,
    });

    if (!articles.length) return null;

    return (
        <section className="container">
            <EditorialSection
                title="GÓC LÀM ĐẸP LUXBERRY"
                articles={articles}
                viewAllHref="/reviews"
                articleHref={(article) => `${article.type === "NEWS" ? "/news" : "/reviews"}/${article.slug}`}
            />
        </section>
    );
}
