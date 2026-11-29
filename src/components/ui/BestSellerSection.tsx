"use client";

import Image from "next/image";
import Link from "next/link";
import { ALL_PRODUCTS_HREF } from "../../lib/catalogLinks";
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

/** Ảnh trang trí mặc định của LuxBerry khi admin chưa đặt banner vị trí BESTSELLER. */
const DEFAULT_BANNER = {
    image: uiImage("/banner/top-selling-luxberry.png"),
    href: `${ALL_PRODUCTS_HREF}?sort=-soldCount`,
    label: "Top sản phẩm bán chạy LuxBerry — Không thể bỏ lỡ",
};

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
 * "Top sản phẩm bán chạy": tab là danh mục gốc (`GET /products/categories`), sản phẩm lấy `sort=-soldCount`.
 * Tab "Toàn bộ" dùng danh sách bán chạy trang chủ đã có; tab danh mục tải khi được chọn.
 */
export default function BestSellerSection({
    products,
    categories,
    banner,
}: {
    products: Product[];
    categories: string[];
    banner?: BestSellerBanner | null;
}) {
    const [activeCategory, setActiveCategory] = useState(ALL_TAB);
    const [activePage, setActivePage] = useState(0);
    const isAllTab = activeCategory === ALL_TAB;
    const sortedProducts = useMemo(() => sortBySold(products), [products]);
    const { data: categoryProducts, isPending, isError } = useQuery({
        queryKey: ["home-best-sellers", "category", activeCategory, TAB_LIMIT],
        queryFn: () =>
            fetchProducts({
                page: 1,
                limit: TAB_LIMIT,
                category: activeCategory,
                sort: "-soldCount",
                inStock: true,
            }),
        enabled: !isAllTab,
        staleTime: 5 * 60 * 1000,
    });
    const filteredProducts = isAllTab ? sortedProducts : (categoryProducts?.items ?? []);
    const isLoadingTab = !isAllTab && isPending;
    const bannerData = banner ?? DEFAULT_BANNER;
    const pageCount = Math.ceil(filteredProducts.length / PAGE_SIZE);
    const pageIndex = pageCount > 0 ? Math.min(activePage, pageCount - 1) : 0;
    const displayedProducts = filteredProducts.slice(pageIndex * PAGE_SIZE, pageIndex * PAGE_SIZE + PAGE_SIZE);
    const showBanner = isAllTab;
    const selectTab = (tab: string) => {
        setActiveCategory(tab);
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
                {categories.map((category) => (
                    <button
                        key={category}
                        type="button"
                        role="tab"
                        aria-selected={activeCategory === category}
                        className={`top-selling-tab${activeCategory === category ? " is-active" : ""}`}
                        onClick={() => selectTab(category)}>
                        {category.toLocaleUpperCase("vi")}
                    </button>
                ))}
                <button
                    type="button"
                    role="tab"
                    aria-selected={isAllTab}
                    className={`top-selling-tab${isAllTab ? " is-active" : ""}`}
                    onClick={() => selectTab(ALL_TAB)}>
                    TOÀN BỘ
                </button>
            </nav>

            <div className={`top-selling-content${showBanner ? " has-banner" : ""}`}>
                {showBanner ? (
                    <Link
                        className="top-selling-banner"
                        href={bannerData.href}
                        aria-label="Xem toàn bộ sản phẩm bán chạy">
                        <Image
                            src={bannerData.image}
                            alt={bannerData.label}
                            fill
                            sizes="(max-width: 700px) 100vw, (max-width: 1100px) 34vw, 390px"
                            className="top-selling-banner-image"
                            unoptimized={!canOptimizeImage(bannerData.image)}
                        />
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
