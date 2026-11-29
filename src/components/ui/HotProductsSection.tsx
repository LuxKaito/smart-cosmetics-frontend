"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useQueries } from "@tanstack/react-query";
import { canOptimizeImage } from "../../lib/images";
import type { CollectionSummary } from "../../lib/catalogLinks";
import type { ContentBanner } from "../../services/contentService";
import { fetchProducts } from "../../services/productService";
import {
    autoHotGroups,
    bannerHotGroups,
    HOME_STALE_TIME_MS,
    HOT_MAX_GROUPS,
    homeQueryKeys,
    mergeHotGroups,
    PRODUCTS_PER_HOT_GROUP,
    type HotGroup,
    type SubcategoryGroup,
} from "../home/homeQueries";
import type { Product } from "../../types/product";
import ProductCard from "./ProductCard";

type CollectionProducts = { data: Product[] | undefined; isPending: boolean };

// Hàm cố định (không tạo lại mỗi lần dựng) để `useQueries` chỉ trả mảng mới khi kết quả truy vấn đổi.
const combineProducts = (results: CollectionProducts[]) =>
    results.map(({ data, isPending }) => ({ data, isPending }));

/**
 * "LuxBerry có gì HOT?". Thẻ admin đặt (banner vị trí HOT đang hiện, theo thứ tự) đứng trước: ảnh banner, dòng nhỏ là
 * `caption` (trống thì tên danh mục cha), tiêu đề là tên danh mục của liên kết `/collections/{slug}`, 2 sản phẩm bán chạy
 * nhất của danh mục đó (`GET /products?collection={slug}&sort=-soldCount&limit=2`). Nhóm tự động (danh mục con xếp theo
 * lượt bán, ảnh = sản phẩm bán chạy nhất, chỉ nhóm đủ 2 sản phẩm) lấp phần còn lại, bỏ nhóm trùng danh mục; tổng ≤ 12.
 * Thẻ admin luôn hiện (kể cả khi danh mục chưa đủ 2 sản phẩm): admin đã chọn đặt thẻ đó.
 */
export default function HotProductsSection({
    groups,
    banners = [],
    collections,
}: {
    groups: SubcategoryGroup[];
    /** Banner HOT đang hiện (đã sắp theo thứ tự). */
    banners?: ContentBanner[];
    /** `collections` của cây danh mục: tên danh mục / danh mục cha theo slug. */
    collections?: CollectionSummary[];
}) {
    const [activePage, setActivePage] = useState(0);

    const bannerGroups = useMemo(() => bannerHotGroups(banners, collections), [banners, collections]);
    const productQueries = useQueries({
        queries: bannerGroups.map((group) => ({
            queryKey: homeQueryKeys.hotCollectionProducts(group.slug ?? ""),
            queryFn: async () =>
                (
                    await fetchProducts({
                        collection: group.slug ?? "",
                        sort: "-soldCount",
                        limit: PRODUCTS_PER_HOT_GROUP,
                        inStock: true,
                    })
                ).items.slice(0, PRODUCTS_PER_HOT_GROUP),
            staleTime: HOME_STALE_TIME_MS,
        })),
        combine: combineProducts,
    });

    const populatedGroups = useMemo(() => {
        const filled = bannerGroups.map((group, index) => ({
            ...group,
            products: productQueries[index]?.data ?? [],
        }));
        return mergeHotGroups(filled, autoHotGroups(groups), HOT_MAX_GROUPS);
    }, [bannerGroups, groups, productQueries]);
    const loadingKeys = new Set(
        bannerGroups.filter((_, index) => productQueries[index]?.isPending).map((group) => group.key),
    );

    const pages = useMemo(() => {
        const result: HotGroup[][] = [];
        for (let index = 0; index < populatedGroups.length; index += 2) {
            result.push(populatedGroups.slice(index, index + 2));
        }
        return result;
    }, [populatedGroups]);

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
                {pages.length > 0 ? (
                    <nav className="hot-products-pagination" aria-label="Trang nhóm sản phẩm nổi bật">
                        {pages.map((_, index) => (
                            <button
                                key={index}
                                type="button"
                                className={`hot-products-page${index === pageIndex ? " is-active" : ""}`}
                                onClick={() => setActivePage(index)}
                                aria-label={`Trang ${index + 1}`}
                                aria-current={index === pageIndex ? "page" : undefined}>
                                {index + 1}
                            </button>
                        ))}
                    </nav>
                ) : null}
            </header>

            {visibleGroups.length > 0 ? (
                <div className="hot-products-slider">
                    <button
                        type="button"
                        className="hot-products-arrow home-carousel-arrow home-carousel-arrow--prev is-prev"
                        onClick={() => changePage(-1)}
                        disabled={pages.length < 2}
                        aria-label="Xem nhóm sản phẩm trước">
                        <span aria-hidden="true">‹</span>
                    </button>

                    <div
                        className={`hot-products-slide${visibleGroups.length === 1 ? " is-single" : ""}`}
                        aria-live="polite">
                        {visibleGroups.map((group) => (
                            <article className="hot-products-group" key={group.key}>
                                <Link
                                    href={group.href}
                                    className={`hot-products-banner ${
                                        group.isBanner ? "hot-products-banner--admin" : "hot-products-banner--product"
                                    }`}
                                    aria-label={`Xem ${group.title}`}>
                                    {group.image ? (
                                        <Image
                                            src={group.image}
                                            alt=""
                                            fill
                                            sizes="(max-width: 720px) 90vw, 560px"
                                            className="hot-products-banner-image"
                                            unoptimized={!canOptimizeImage(group.image)}
                                        />
                                    ) : null}
                                    <span className="hot-products-banner-caption">
                                        {group.caption ? <small>{group.caption}</small> : null}
                                        <strong>{group.title}</strong>
                                    </span>
                                </Link>

                                <div className="hot-products-group-heading">
                                    <h3>{group.title}</h3>
                                    <Link href={group.href} className="view-more-action">Xem thêm</Link>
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
                                                  realDataOnly
                                                  showOfficialBadge
                                              />
                                          ))}
                                </div>
                            </article>
                        ))}
                    </div>

                    <button
                        type="button"
                        className="hot-products-arrow home-carousel-arrow home-carousel-arrow--next is-next"
                        onClick={() => changePage(1)}
                        disabled={pages.length < 2}
                        aria-label="Xem nhóm sản phẩm tiếp theo">
                        <span aria-hidden="true">›</span>
                    </button>
                </div>
            ) : (
                <p className="hot-products-empty">
                    Chưa có sản phẩm phù hợp để hiển thị ở mục này.
                </p>
            )}
        </section>
    );
}
