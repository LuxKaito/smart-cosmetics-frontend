"use client";

import Image, { getImageProps } from "next/image";
import Link from "next/link";
import { collectionHref, type CollectionSummary } from "../../lib/catalogLinks";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import ProductCard from "./ProductCard";
import { canOptimizeImage } from "../../lib/images";
import { uiImage } from "../../lib/media/uiImage";
import { fetchProducts } from "../../services/productService";
import type { Product } from "../../types/product";

const ALL_TAB = "all";
const PAGE_SIZE = 6;
/** Mỗi tab danh mục lấy 3 trang sản phẩm bán chạy. */
const TAB_LIMIT = PAGE_SIZE * 3;

const ALL_COLLECTION = { label: "Toàn bộ", slug: ALL_TAB, artwork: "toan-bo" };
const FEATURED_COLLECTIONS = [
    { label: "Mặt nạ", slug: "mat-na", artwork: "mat-na" },
    { label: "Son môi", slug: "trang-diem-moi", artwork: "son-moi" },
    { label: "Trang điểm", slug: "trang-diem", artwork: "trang-diem" },
    { label: "Tẩy trang", slug: "tay-trang-mat", artwork: "tay-trang" },
    { label: "Chống nắng", slug: "chong-nang-da-mat", artwork: "chong-nang" },
    { label: "Chăm sóc da mặt", slug: "cham-soc-da-mat", artwork: "cham-soc-da-mat" },
    { label: "Chăm sóc cơ thể", slug: "cham-soc-co-the", artwork: "cham-soc-co-the" },
    { label: "Chăm sóc tóc", slug: "cham-soc-toc-va-da-dau", artwork: "cham-soc-toc" },
];

export type BestSellerBanner = { image: string; href: string; label: string };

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
 */
export default function BestSellerSection({
    products,
    collections,
    banner,
}: {
    products: Product[];
    collections?: CollectionSummary[];
    banner?: BestSellerBanner | null;
}) {
    const [selectedSlug, setSelectedSlug] = useState(FEATURED_COLLECTIONS[0].slug);
    const [activePage, setActivePage] = useState(0);
    const tabs = [
        ...FEATURED_COLLECTIONS.filter((tab) => collections?.some(({ slug }) => slug === tab.slug)),
        ALL_COLLECTION,
    ];
    const active = tabs.find((tab) => tab.slug === selectedSlug) ?? ALL_COLLECTION;
    const isAllTab = active.slug === ALL_TAB;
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
    const customBanner = isAllTab ? banner : null;
    const bannerData = customBanner ?? {
        image: uiImage(`/bestseller-banners/${active.artwork}-desktop.jpg`),
        href: collectionHref(active.slug, { sort: "-soldCount" }),
        label: isAllTab ? "Top sản phẩm bán chạy" : `${active.label} bán chạy`,
    };
    const mobileImage = uiImage(`/bestseller-banners/${active.artwork}-mobile.jpg`);
    const mobileBanner = customBanner ? null : getImageProps({
        src: mobileImage,
        alt: "",
        width: 768,
        height: 500,
        sizes: "calc(100vw - 44px)",
        unoptimized: !canOptimizeImage(mobileImage),
    }).props.srcSet ?? mobileImage;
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

            <div className="top-selling-content">
                <Link className="top-selling-banner" href={bannerData.href} aria-label={`Xem ${bannerData.label}`}>
                    <picture>
                        {mobileBanner && <source media="(max-width: 720px)" srcSet={mobileBanner} sizes="calc(100vw - 44px)" />}
                        <Image
                            src={bannerData.image}
                            alt={bannerData.label}
                            fill
                            sizes="(max-width: 720px) 90vw, (max-width: 1280px) 28vw, 360px"
                            className="top-selling-banner-image"
                            unoptimized={!canOptimizeImage(bannerData.image)}
                        />
                    </picture>
                </Link>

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
