"use client";

// Các khu dưới màn hình đầu của trang chủ tự tải dữ liệu khi được dựng. HomePage nạp file này bằng `dynamic()` bên trong
// LazySection, nên cả mã lẫn lời gọi API chỉ chạy khi người dùng cuộn gần tới.
import Image from "next/image";
import { useQuery } from "@tanstack/react-query";
import FlashDeals from "../ui/FlashDeals";
import EditorialSection from "../editorial/EditorialSection";
import { fetchPostArticles } from "../../services/contentService";
import { fetchProducts } from "../../services/productService";
import {
    fetchHotDeals,
    HOME_STALE_TIME_MS,
    homeQueryKeys,
    productsHref,
} from "./homeQueries";

function SectionPlaceholder({ minHeight }: { minHeight: number }) {
    return <div className="container" style={{ minHeight }} aria-busy="true" />;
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
            <section className="container flash-sale-cat-section" aria-hidden="true">
                <div className="flash-sale-cat-stage">
                    <span className="flash-sale-sparkle flash-sale-sparkle--one">✦</span>
                    <span className="flash-sale-sparkle flash-sale-sparkle--two">✧</span>
                    <span className="flash-sale-sparkle flash-sale-sparkle--three">✦</span>
                    <span className="flash-sale-sparkle flash-sale-sparkle--four">✧</span>
                    <Image
                        src="/mascots/flash-sale-cat.png"
                        alt=""
                        width={1312}
                        height={1199}
                        sizes="(max-width: 480px) 160px, (max-width: 980px) 200px, 230px"
                        className="flash-sale-cat-image"
                    />
                </div>
            </section>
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

/** Bài review mới nhất; chỉ lấy từ API nội dung, lỗi hoặc chưa có bài thì ẩn mục. */
export function HomeEditorial() {
    const { data: articles = [] } = useQuery({
        queryKey: homeQueryKeys.reviews,
        queryFn: () => fetchPostArticles("REVIEW", [], 8),
        staleTime: HOME_STALE_TIME_MS,
    });

    if (!articles.length) return null;

    return (
        <section className="container">
            <EditorialSection
                title="GÓC LÀM ĐẸP LUXBERRY"
                articles={articles}
                viewAllHref="/review-my-pham"
                articleBaseHref="/review-my-pham"
            />
        </section>
    );
}
