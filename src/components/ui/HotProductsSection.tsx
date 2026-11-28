"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { canOptimizeImage } from "../../lib/images";
import type { SubcategoryGroup } from "../home/homeQueries";
import ProductCard from "./ProductCard";

/** Số nhóm tối đa (2 nhóm mỗi trang) và số sản phẩm hiện trong mỗi nhóm. */
const MAX_GROUPS = 12;
const PRODUCTS_PER_GROUP = 2;

/**
 * "LuxBerry có gì HOT?": mỗi nhóm là một danh mục con (cây `GET /products/categories`), xếp theo lượt bán; sản phẩm
 * là các sản phẩm bán chạy nhất của nhóm (`sort=-soldCount`), ảnh nhóm là ảnh sản phẩm bán chạy nhất.
 * Chỉ lấy nhóm có đủ 2 sản phẩm để hai thẻ trong nhóm luôn cân nhau.
 */
export default function HotProductsSection({
    groups,
}: {
    groups: SubcategoryGroup[];
}) {
    const [activePage, setActivePage] = useState(0);

    const populatedGroups = useMemo(
        () =>
            groups
                .filter((group) => group.products.length >= PRODUCTS_PER_GROUP)
                .slice(0, MAX_GROUPS)
                .map((group) => ({
                    ...group,
                    products: group.products.slice(0, PRODUCTS_PER_GROUP),
                })),
        [groups],
    );

    const pages = useMemo(() => {
        const result: (typeof populatedGroups)[] = [];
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
                                    className="hot-products-banner hot-products-banner--product"
                                    aria-label={`Xem ${group.subcategory}`}>
                                    {group.image ? (
                                        <Image
                                            src={group.image}
                                            alt=""
                                            fill
                                            sizes="(max-width: 720px) 45vw, 280px"
                                            className="hot-products-banner-image"
                                            unoptimized={!canOptimizeImage(group.image)}
                                        />
                                    ) : null}
                                    <span className="hot-products-banner-caption">
                                        <small>{group.category}</small>
                                        <strong>{group.subcategory}</strong>
                                    </span>
                                </Link>

                                <div className="hot-products-group-heading">
                                    <h3>{group.subcategory}</h3>
                                    <Link href={group.href} className="view-more-action">Xem thêm</Link>
                                </div>

                                <div className="hot-products-items">
                                    {group.products.map((product, index) => (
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
