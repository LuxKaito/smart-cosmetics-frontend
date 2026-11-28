"use client";

import { useQuery } from "@tanstack/react-query";
import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { fetchProducts } from "../../services/productService";
import type { ProductListResult } from "../../types/product";
import type { CategoryTree } from "../home/homeQueries";
import ProductCard from "./ProductCard";

const ALL_TAB = "";
const PAGE_SIZE = 8;
/** Danh mục có nhiều tab hơn mức này thì tab nằm một hàng, cuộn ngang. */
const SINGLE_ROW_TAB_THRESHOLD = 8;

type CareTheme = { theme: string; mascot: string };

// Chỉ là trang trí (màu dải và linh vật), không phải dữ liệu: tìm theo từ khoá trong tên danh mục gốc; danh mục mới
// không khớp từ khoá nào thì xoay vòng theo thứ tự.
const CARE_THEMES: Array<CareTheme & { keyword: string }> = [
    { keyword: "da mat", theme: "face-care", mascot: "/category-mascots/face-care.png" },
    { keyword: "trang diem", theme: "makeup", mascot: "/category-mascots/makeup.png" },
    { keyword: "co the", theme: "body-care", mascot: "/category-mascots/body-care.png" },
    { keyword: "toc", theme: "hair-care", mascot: "/category-mascots/hair-care.png" },
    { keyword: "", theme: "beauty-tools", mascot: "/category-mascots/beauty-tools.png" },
];

const foldText = (value: string) =>
    value
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d")
        .replace(/Đ/g, "D")
        .toLowerCase();

function themeFor(category: string, index: number): CareTheme {
    const folded = foldText(category);
    return (
        CARE_THEMES.find((item) => item.keyword && folded.includes(item.keyword)) ??
        CARE_THEMES[index % CARE_THEMES.length]
    );
}

/** "Chăm sóc toàn diện": nhóm = danh mục gốc, tab = danh mục con, cùng lấy từ `GET /products/categories`. */
export default function ComprehensiveCareSection({ tree }: { tree: CategoryTree }) {
    const groups = useMemo(
        () =>
            tree.categories.map((category, index) => ({
                category,
                subcategories: tree.subcategoriesByCategory[category] ?? [],
                mascotSide: index % 2 === 0 ? ("left" as const) : ("right" as const),
                ...themeFor(category, index),
            })),
        [tree],
    );
    const [activeCategory, setActiveCategory] = useState(groups[0]?.category ?? "");
    const [activeSubcategory, setActiveSubcategory] = useState(ALL_TAB);
    const [page, setPage] = useState(1);
    const activeGroup = groups.find((group) => group.category === activeCategory) ?? groups[0];
    const productCategory = activeGroup?.category;
    const productSubcategory = activeSubcategory || undefined;
    const productsParams = new URLSearchParams();
    if (productCategory) productsParams.set("category", productCategory);
    if (productSubcategory) productsParams.set("subcategory", productSubcategory);

    const {
        data,
        isPending,
        isError,
        refetch,
    } = useQuery<ProductListResult>({
        queryKey: ["comprehensive-care-products", productCategory, productSubcategory ?? "all", page, "in-stock"],
        queryFn: () =>
            fetchProducts({
                page,
                limit: PAGE_SIZE,
                category: productCategory,
                subcategory: productSubcategory,
                inStock: true,
            }),
        enabled: Boolean(productCategory),
        staleTime: 5 * 60 * 1000,
    });

    if (!activeGroup) return null;

    const pageCount = Math.max(1, data?.pagination.pages ?? 1);
    const changeGroup = (category: string) => {
        setActiveCategory(category);
        setActiveSubcategory(ALL_TAB);
        setPage(1);
    };
    const changeTab = (subcategory: string) => {
        setActiveSubcategory(subcategory);
        setPage(1);
    };
    const tabs = [{ value: ALL_TAB, label: "TẤT CẢ" }].concat(
        activeGroup.subcategories.map((subcategory) => ({
            value: subcategory,
            label: subcategory.toLocaleUpperCase("vi"),
        })),
    );

    return (
        <section className="comprehensive-care-section" aria-labelledby="comprehensive-care-title">
            <header className="comprehensive-care-heading">
                <h2 id="comprehensive-care-title">CHĂM SÓC TOÀN DIỆN</h2>
                <Link className="comprehensive-care-view-all" href={`/products?${productsParams.toString()}`}>
                    Xem tất cả
                </Link>
            </header>

            <div className="comprehensive-care-layout">
                <nav className="comprehensive-care-groups" aria-label="Danh mục chăm sóc">
                    <h3 className="comprehensive-care-groups-title">DANH MỤC SẢN PHẨM</h3>
                    {groups.map((group) => (
                        <button
                            key={group.category}
                            type="button"
                            className={`comprehensive-care-group comprehensive-care-group--${group.theme} has-mascot-${group.mascotSide}${group.category === activeGroup.category ? " is-active" : ""}`}
                            aria-pressed={group.category === activeGroup.category}
                            onClick={() => changeGroup(group.category)}>
                            <Image className="comprehensive-care-group-mascot" src={group.mascot} alt="" width={96} height={96} sizes="68px" />
                            <span>{group.category.toLocaleUpperCase("vi")}</span>
                        </button>
                    ))}
                </nav>

                <div className="comprehensive-care-main">
                    <nav className={`comprehensive-care-tabs${tabs.length > SINGLE_ROW_TAB_THRESHOLD ? " comprehensive-care-tabs--single-row" : ""}`} aria-label={`Lọc ${activeGroup.category}`}>
                        {tabs.map((tab) => (
                            <button
                                key={tab.value || "all"}
                                type="button"
                                className={`comprehensive-care-tab${tab.value === activeSubcategory ? " is-active" : ""}`}
                                aria-pressed={tab.value === activeSubcategory}
                                onClick={() => changeTab(tab.value)}>
                                {tab.label}
                            </button>
                        ))}
                    </nav>

                    <div className="comprehensive-care-product-stage" aria-busy={isPending}>
                        <button
                            type="button"
                            className="comprehensive-care-arrow home-carousel-arrow home-carousel-arrow--prev is-prev"
                            aria-label="Xem trang sản phẩm trước"
                            disabled={page <= 1 || isPending}
                            onClick={() => setPage((current) => Math.max(1, current - 1))}>
                            ‹
                        </button>

                        {isError ? (
                            <div className="comprehensive-care-message">
                                <p>Không tải được sản phẩm lúc này.</p>
                                <button type="button" onClick={() => void refetch()}>Thử lại</button>
                            </div>
                        ) : isPending ? (
                            <div className="comprehensive-care-products" aria-label="Đang tải sản phẩm">
                                {Array.from({ length: PAGE_SIZE }, (_, index) => (
                                    <div className="comprehensive-care-skeleton" key={index} />
                                ))}
                            </div>
                        ) : data?.items.length ? (
                            <div className="comprehensive-care-products">
                                {data.items.map((product, index) => (
                                    <ProductCard
                                        key={`${product._id || product.id || product.name}-${index}`}
                                        item={product}
                                        realDataOnly
                                        showOfficialBadge
                                    />
                                ))}
                            </div>
                        ) : (
                            <div className="comprehensive-care-message">
                                <p>Chưa có sản phẩm trong danh mục này.</p>
                            </div>
                        )}

                        <button
                            type="button"
                            className="comprehensive-care-arrow home-carousel-arrow home-carousel-arrow--next is-next"
                            aria-label="Xem trang sản phẩm tiếp theo"
                            disabled={page >= pageCount || isPending}
                            onClick={() => setPage((current) => Math.min(pageCount, current + 1))}>
                            ›
                        </button>
                    </div>
                </div>
            </div>
        </section>
    );
}
