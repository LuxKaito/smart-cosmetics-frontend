"use client";

import Image, { getImageProps } from "next/image";
import Link from "next/link";
import type { CollectionSummary } from "../../lib/catalogLinks";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import ProductCard from "./ProductCard";
import { ALL_TAB_SLUG, BEST_SELLER_TABS, bestSellerBannersByTab } from "../../lib/content/homeBannerLinks";
import { canOptimizeImage } from "../../lib/images";
import type { ContentBanner } from "../../services/contentService";
import { fetchProducts } from "../../services/productService";
import type { Product } from "../../types/product";

const PAGE_SIZE = 6;
/** Mỗi tab danh mục lấy 3 trang sản phẩm bán chạy. */
const TAB_LIMIT = PAGE_SIZE * 3;

const ALL_COLLECTION = BEST_SELLER_TABS.find((tab) => tab.slug === ALL_TAB_SLUG)!;
const FEATURED_COLLECTIONS = BEST_SELLER_TABS.filter((tab) => tab.slug !== ALL_TAB_SLUG);

function sortBySold(products: Product[]) {
    return products
        .map((product, index) => ({ product, index }))
        .sort((left, right) => {
            const soldDifference = Number(right.product.soldCount ?? 0) - Number(left.product.soldCount ?? 0);
            return soldDifference || left.index - right.index;
        })
        .map(({ product }) => product);
}

/**
 * "Top sản phẩm bán chạy": tải sản phẩm theo slug danh mục và lượt bán.
 * Tab "Toàn bộ" dùng danh sách bán chạy trang chủ đã có; tab danh mục tải khi được chọn.
 * Ảnh bên trái của tab = banner ô BESTSELLER có liên kết `/collections/{slug của tab}?sort=-soldCount` (quản trị đặt ở
 * "Giao diện trang chủ"); màn ≤ 720px dùng ảnh điện thoại nếu có. Tab không có ảnh thì sản phẩm chiếm cả hàng.
 */
export default function BestSellerSection({
    products,
    collections,
    banners = [],
}: {
    products: Product[];
    collections?: CollectionSummary[];
    /** Banner BESTSELLER đang hiện, theo thứ tự ô. */
    banners?: ContentBanner[];
}) {
    const [selectedSlug, setSelectedSlug] = useState(FEATURED_COLLECTIONS[0].slug);
    const [activePage, setActivePage] = useState(0);
    const tabs = [
        ...FEATURED_COLLECTIONS.filter((tab) => collections?.some(({ slug }) => slug === tab.slug)),
        ALL_COLLECTION,
    ];
    const active = tabs.find((tab) => tab.slug === selectedSlug) ?? ALL_COLLECTION;
    const isAllTab = active.slug === ALL_TAB_SLUG;
    const sortedProducts = useMemo(() => sortBySold(products), [products]);
    const { data: categoryProducts, isPending, isError } = useQuery({
        queryKey: ["home-best-sellers", "collection", active.slug, TAB_LIMIT],
        queryFn: () =>
            fetchProducts({
                page: 1,
                limit: TAB_LIMIT,
                collection: active.slug,
                sort: "-soldCount",
                inStock: true,
            }),
        enabled: !isAllTab,
        staleTime: 5 * 60 * 1000,
    });
    const filteredProducts = isAllTab ? sortedProducts : (categoryProducts?.items ?? []);
    const isLoadingTab = !isAllTab && isPending;
    const bannersByTab = useMemo(() => bestSellerBannersByTab(banners), [banners]);
    const banner = bannersByTab.get(active.slug);
    const mobileImage = banner?.mobileImageUrl;
    const mobileSrcSet = mobileImage
        ? (getImageProps({
              src: mobileImage,
              alt: "",
              width: 1200,
              height: 780,
              sizes: "calc(100vw - 44px)",
              unoptimized: !canOptimizeImage(mobileImage),
          }).props.srcSet ?? mobileImage)
        : null;
    const pageCount = Math.ceil(filteredProducts.length / PAGE_SIZE);
    const pageIndex = pageCount > 0 ? Math.min(activePage, pageCount - 1) : 0;
    const displayedProducts = filteredProducts.slice(pageIndex * PAGE_SIZE, pageIndex * PAGE_SIZE + PAGE_SIZE);
    const selectTab = (tab: string) => {
        setSelectedSlug(tab);
        setActivePage(0);
    };

    const changePage = (direction: number) => {
        if (pageCount < 2) return;
        setActivePage((current) => (current + direction + pageCount) % pageCount);
    };

    return (
        <section className="top-selling-section" aria-labelledby="top-selling-title">
            <h2 className="top-selling-title" id="top-selling-title">
                TOP SẢN PHẨM BÁN CHẠY
            </h2>

            <nav className="top-selling-tabs" aria-label="Lọc sản phẩm bán chạy" role="tablist">
                {tabs.map(({ slug, label }) => (
                    <button
                        key={slug}
                        type="button"
                        role="tab"
                        aria-selected={active.slug === slug}
                        className={`top-selling-tab${active.slug === slug ? " is-active" : ""}`}
                        onClick={() => selectTab(slug)}>
                        {label}
                    </button>
                ))}
            </nav>

            <div className={`top-selling-content${banner ? "" : " top-selling-content--no-banner"}`}>
                {banner ? (
                    <Link className="top-selling-banner" href={banner.linkUrl} aria-label={`Xem ${banner.title || active.label}`}>
                        <picture>
                            {mobileSrcSet && <source media="(max-width: 720px)" srcSet={mobileSrcSet} sizes="calc(100vw - 44px)" />}
                            <Image
                                src={banner.imageUrl}
                                alt={banner.title}
                                fill
                                sizes="(max-width: 720px) 90vw, (max-width: 1280px) 28vw, 360px"
                                className="top-selling-banner-image"
                                unoptimized={!canOptimizeImage(banner.imageUrl)}
                            />
                        </picture>
                    </Link>
                ) : null}

                {displayedProducts.length > 0 ? (
                    <div className="top-selling-carousel">
                        <button
                            type="button"
                            className="top-selling-arrow home-carousel-arrow home-carousel-arrow--prev is-left"
                            onClick={() => changePage(-1)}
                            disabled={pageCount < 2}
                            aria-label="Xem sản phẩm bán chạy trước"
                        >
                            <span aria-hidden="true">‹</span>
                        </button>

                        <div className="top-selling-products" role="tabpanel" aria-live="polite">
                            {displayedProducts.map((product, index) => (
                                <ProductCard
                                    key={`${product._id || product.id || product.name}-${index}`}
                                    item={product}
                                    sizes="(max-width: 720px) 43vw, (max-width: 980px) 32vw, 270px"
                                    realDataOnly
                                    showOfficialBadge
                                />
                            ))}
                        </div>

                        <button
                            type="button"
                            className="top-selling-arrow home-carousel-arrow home-carousel-arrow--next is-right"
                            onClick={() => changePage(1)}
                            disabled={pageCount < 2}
                            aria-label="Xem sản phẩm bán chạy tiếp theo"
                        >
                            <span aria-hidden="true">›</span>
                        </button>
                    </div>
                ) : (
                    <p className="top-selling-empty" role="tabpanel" aria-live="polite">
                        {isLoadingTab
                            ? "Đang tải sản phẩm…"
                            : isError && !isAllTab
                              ? "Không tải được sản phẩm lúc này."
                              : "Chưa có sản phẩm trong danh mục này."}
                    </p>
                )}
            </div>
        </section>
    );
}
