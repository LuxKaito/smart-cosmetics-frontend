"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import { collectionHref } from "../../lib/catalogLinks";
import { canOptimizeImage } from "../../lib/images";
import { uiImage } from "../../lib/media/uiImage";
import type { ContentBanner } from "../../services/contentService";
import { fetchProducts } from "../../services/productService";
import {
    autoHotGroups,
    bannerHotGroups,
    fetchHotFallbackProducts,
    HOME_STALE_TIME_MS,
    HOT_GROUPS_PER_PAGE,
    HOT_MAX_GROUPS,
    homeQueryKeys,
    mergeHotGroups,
    PRODUCTS_PER_HOT_GROUP,
    rankSubcategories,
    type CategoryTree,
    type HotGroup,
    type SubcategoryGroup,
} from "../home/homeQueries";
import type { Product } from "../../types/product";
import ProductCard from "./ProductCard";

type CollectionProducts = { data: Product[] | undefined; isPending: boolean };

// Hàm cố định (không tạo lại mỗi lần dựng) để `useQueries` chỉ trả mảng mới khi kết quả truy vấn đổi.
const combineProducts = (results: CollectionProducts[]) =>
    results.map(({ data, isPending }) => ({ data, isPending }));

const PRODUCT_IMAGE_SIZES = "(max-width: 720px) 45vw, (max-width: 1280px) 22vw, 280px";

const BRAND_GROUPS: HotGroup[] = [
    ["Glorie", "01-glorie.png", "Đơn Giản Hóa Sự Hoàn Hảo Cùng Glorie"],
    ["MD CARE", "02-md-care.png", "Slay Cả Ngày Cùng MD CARE"],
    ["Flower Knows", "03-flower-knows.png", "Bước Vào Thế Giới Cổ Tích Cùng Flower Knows"],
    ["Dasique", "04-dasique.png", "Chạm Vào Thế Giới Sắc Màu Dasique"],
    ["Colorkey", "05-colorkey.jpg", "Mở Khoá Chất Riêng Cùng Colorkey"],
    ["Dcash", "06-dcash.png", "Chạm Đến Mái Tóc Chuẩn Salon Cùng Dcash"],
    ["Glamrr Q", "07-glamrr-q.png", "Glow Chuẩn Glass Skin Với Glamrr Q"],
].map(([brand, file, title]) => ({
    key: `brand-${brand}`,
    title,
    href: collectionHref(null, { brands: brand }),
    brand,
    image: uiImage(`/hot-banners/${file}`),
    slug: null,
    products: [],
}));

/**
 * Dùng bộ banner thương hiệu mặc định khi quản trị chưa cấu hình banner HOT.
 */
export default function HotProductsSection({
    groups,
    banners = [],
    categoryTree,
}: {
    groups: SubcategoryGroup[];
    /** Banner HOT đang hiện (đã sắp theo thứ tự). */
    banners?: ContentBanner[];
    categoryTree?: CategoryTree;
}) {
    const [activePage, setActivePage] = useState(0);
    const slideId = useId();

    const bannerGroups = useMemo(() => bannerHotGroups(banners, categoryTree?.collections), [banners, categoryTree]);
    const useBrandGroups = bannerGroups.length === 0;
    const featuredGroups = useBrandGroups ? BRAND_GROUPS : bannerGroups;
    const productQueries = useQueries({
        queries: featuredGroups.map((group) => ({
            queryKey: group.brand
                ? homeQueryKeys.hotBrandProducts(group.brand)
                : homeQueryKeys.hotCollectionProducts(group.slug ?? ""),
            queryFn: async () =>
                (
                    await fetchProducts({
                        collection: group.slug ?? undefined,
                        brand: group.brand,
                        sort: "-soldCount",
                        limit: PRODUCTS_PER_HOT_GROUP,
                        inStock: true,
                    })
                ).items.slice(0, PRODUCTS_PER_HOT_GROUP),
            staleTime: HOME_STALE_TIME_MS,
        })),
        combine: combineProducts,
    });

    const primaryGroups = useMemo(() => {
        const filled = featuredGroups.map((group, index) => ({
            ...group,
            products: productQueries[index]?.data ?? [],
        }));
        return useBrandGroups ? filled : mergeHotGroups(filled, autoHotGroups(groups));
    }, [featuredGroups, groups, productQueries, useBrandGroups]);
    const { data: fallbackProducts } = useQuery({
        queryKey: homeQueryKeys.hotFallbackProducts,
        queryFn: fetchHotFallbackProducts,
        enabled: !useBrandGroups && Boolean(categoryTree) && primaryGroups.length < HOT_MAX_GROUPS,
        staleTime: HOME_STALE_TIME_MS,
    });
    const populatedGroups = useMemo(() => {
        if (useBrandGroups || !fallbackProducts?.length) return primaryGroups;
        return mergeHotGroups(primaryGroups, autoHotGroups(rankSubcategories(fallbackProducts, categoryTree)));
    }, [primaryGroups, fallbackProducts, categoryTree, useBrandGroups]);
    const loadingKeys = new Set(
        featuredGroups.filter((_, index) => productQueries[index]?.isPending).map((group) => group.key),
    );

    const pages = useMemo(() => {
        if (useBrandGroups) {
            return populatedGroups.map((group, index) => [
                group,
                populatedGroups[(index + 1) % populatedGroups.length],
            ]);
        }
        const result: HotGroup[][] = [];
        for (let index = 0; index < populatedGroups.length; index += HOT_GROUPS_PER_PAGE) {
            result.push(populatedGroups.slice(index, index + HOT_GROUPS_PER_PAGE));
        }
        return result;
    }, [populatedGroups, useBrandGroups]);

    const pageIndex = Math.min(activePage, Math.max(0, pages.length - 1));
    const visibleGroups = pages[pageIndex] || [];

    const changePage = (direction: number) => {
        if (pages.length < 2) return;
        setActivePage((current) => (current + direction + pages.length) % pages.length);
    };

    return (
        <section className="hot-products-section" aria-label="LuxBerry có gì hot">
            <header className="hot-products-header">
                <h2 className="hot-products-title">LuxBerry có gì HOT?</h2>
                {pages.length > 1 ? (
                    <nav className="hot-products-pagination" aria-label="Trang nhóm sản phẩm nổi bật">
                        {pages.map((_, index) => (
                            <button
                                key={index}
                                type="button"
                                className={`hot-products-page${index === pageIndex ? " is-active" : ""}`}
                                onClick={() => setActivePage(index)}
                                aria-label={`Trang ${index + 1}`}
                                aria-controls={slideId}
                                aria-current={index === pageIndex ? "page" : undefined}>
                                {index + 1}
                            </button>
                        ))}
                    </nav>
                ) : null}
            </header>

            {visibleGroups.length > 0 ? (
                <div className="hot-products-slider">
                    {pages.length > 1 && (
                        <button
                            type="button"
                            className="hot-products-arrow is-prev"
                            onClick={() => changePage(-1)}
                            aria-controls={slideId}
                            aria-label="Xem nhóm sản phẩm trước">
                            <ChevronLeft size={21} aria-hidden="true" />
                        </button>
                    )}
                    <div
                        id={slideId}
                        className={`hot-products-slide${visibleGroups.length === 1 ? " is-single" : ""}`}
                        aria-live="polite">
                        {visibleGroups.map((group) => (
                            <article className="hot-products-group" key={group.key}>
                                {group.image ? (
                                    <Link
                                        href={group.href}
                                        className={group.brand ? "hot-products-banner hot-products-banner--brand" : "hot-products-banner"}
                                        aria-label={`Xem ${group.title}`}>
                                        <Image
                                            src={group.image}
                                            alt=""
                                            fill
                                            sizes="(max-width: 720px) 95vw, (max-width: 1280px) 45vw, 590px"
                                            className="hot-products-banner-image"
                                            unoptimized={!canOptimizeImage(group.image)}
                                        />
                                    </Link>
                                ) : (
                                    <div className="hot-products-banner hot-products-banner--placeholder" aria-hidden="true" />
                                )}

                                <div className="hot-products-group-heading">
                                    <h3>{group.title}</h3>
                                    <Link href={group.href} className="hot-products-more" aria-label={`Xem thêm ${group.title}`}>
                                        Xem thêm
                                        <ArrowRight size={15} aria-hidden="true" />
                                    </Link>
                                </div>

                                <div className="hot-products-items" aria-busy={loadingKeys.has(group.key)}>
                                    {loadingKeys.has(group.key)
                                        ? Array.from({ length: PRODUCTS_PER_HOT_GROUP }, (_, index) => (
                                              <div className="hot-products-skeleton" key={index} aria-hidden="true" />
                                          ))
                                        : group.products.map((product, index) => (
                                              <ProductCard
                                                  key={`${product._id || product.id || product.name}-${index}`}
                                                  item={product}
                                                  sizes={PRODUCT_IMAGE_SIZES}
                                                  realDataOnly
                                                  showOfficialBadge
                                              />
                                          ))}
                                </div>
                            </article>
                        ))}
                    </div>

                    {pages.length > 1 && (
                        <button
                            type="button"
                            className="hot-products-arrow is-next"
                            onClick={() => changePage(1)}
                            aria-controls={slideId}
                            aria-label="Xem nhóm sản phẩm tiếp theo">
                            <ChevronRight size={21} aria-hidden="true" />
                        </button>
                    )}
                </div>
            ) : (
                <p className="hot-products-empty">
                    Chưa có sản phẩm phù hợp để hiển thị ở mục này.
                </p>
            )}
        </section>
    );
}
