"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { collectionHref, type CollectionSummary } from "../../lib/catalogLinks";
import { canOptimizeImage } from "../../lib/images";
import { uiImage } from "../../lib/media/uiImage";
import { fetchProducts, requestCollection } from "../../services/productService";
import type { ProductListResult, ProductQuery } from "../../types/product";
import { productsHref, type CategoryTree } from "../home/homeQueries";
import ProductCard from "./ProductCard";

const PAGE_SIZE = 8;
const COLLECTION_STALE_TIME_MS = 5 * 60 * 1000;
/** Danh mục có nhiều tab hơn mức này thì tab nằm một hàng, cuộn ngang. */
const SINGLE_ROW_TAB_THRESHOLD = 8;

type CareTheme = { theme: string; mascot: string };

// Chỉ là trang trí (màu dải và linh vật), không phải dữ liệu: tìm theo từ khoá trong tên danh mục gốc; danh mục mới
// không khớp từ khoá nào thì xoay vòng theo thứ tự.
const CARE_THEMES: Array<CareTheme & { keyword: string }> = [
    { keyword: "da mat", theme: "face-care", mascot: uiImage("/category-mascots/face-care.png") },
    { keyword: "trang diem", theme: "makeup", mascot: uiImage("/category-mascots/makeup.png") },
    { keyword: "co the", theme: "body-care", mascot: uiImage("/category-mascots/body-care.png") },
    { keyword: "toc", theme: "hair-care", mascot: uiImage("/category-mascots/hair-care.png") },
    { keyword: "", theme: "beauty-tools", mascot: uiImage("/category-mascots/beauty-tools.png") },
];

const foldText = (value: string) =>
    value
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d")
        .replace(/Đ/g, "D")
        .toLowerCase();

const sameName = (a: string, b: string) =>
    a.normalize("NFC").trim().toLocaleLowerCase("vi") === b.normalize("NFC").trim().toLocaleLowerCase("vi");

/** Slug danh mục cấp 2 trùng tên nhóm (chỉ xét cấp 2: tên cấp 3/4 có thể trùng tên một danh mục gốc). */
const rootSlugOf = (collections: CollectionSummary[] | undefined, category: string) =>
    collections?.find((item) => item.level === 2 && sameName(item.name, category))?.slug;

/** Một tab sản phẩm: `slug` để lọc `collection` và mở "Xem tất cả"; không có slug (BFF cũ) thì lọc theo tên. */
type CareTab = { key: string; label: string; slug?: string; subcategory?: string };

function themeFor(category: string, index: number): CareTheme {
    const folded = foldText(category);
    return (
        CARE_THEMES.find((item) => item.keyword && folded.includes(item.keyword)) ??
        CARE_THEMES[index % CARE_THEMES.length]
    );
}

/**
 * "Chăm sóc toàn diện": nhóm = danh mục gốc (`GET /products/categories`), tab = các loại sản phẩm bán chạy của nhóm
 * (`popular_types` của `GET /products/collections/{slug nhóm}`), không có tab "Tất cả": đổi nhóm thì chọn sẵn loại đầu
 * tiên. Nhóm chưa có loại bán chạy thì tab là các danh mục con trực tiếp như trước. Sản phẩm xếp theo lượt bán.
 */
export default function ComprehensiveCareSection({ tree }: { tree: CategoryTree }) {
    const groups = useMemo(
        () =>
            tree.categories.map((category, index) => ({
                category,
                slug: rootSlugOf(tree.collections, category),
                subcategories: tree.subcategoriesByCategory[category] ?? [],
                mascotSide: index % 2 === 0 ? ("left" as const) : ("right" as const),
                ...themeFor(category, index),
            })),
        [tree],
    );
    const [activeCategory, setActiveCategory] = useState(groups[0]?.category ?? "");
    // null = loại đầu tiên của nhóm (không đặt bằng effect: tab chỉ biết sau khi tải xong trang danh mục của nhóm).
    const [selectedTab, setSelectedTab] = useState<string | null>(null);
    const [page, setPage] = useState(1);
    const activeGroup = groups.find((group) => group.category === activeCategory) ?? groups[0];
    const groupSlug = activeGroup?.slug;

    const collectionQuery = useQuery({
        queryKey: ["collection-page", groupSlug],
        queryFn: () => requestCollection(groupSlug as string),
        enabled: Boolean(groupSlug),
        staleTime: COLLECTION_STALE_TIME_MS,
    });
    // Tải sẵn trang danh mục của các nhóm còn lại (vài GET nhỏ): đổi nhóm thì tab hiện ngay, không trống chờ tải.
    const queryClient = useQueryClient();
    useEffect(() => {
        groups.forEach((group) => {
            if (!group.slug) return;
            const slug = group.slug;
            void queryClient.prefetchQuery({
                queryKey: ["collection-page", slug],
                queryFn: () => requestCollection(slug),
                staleTime: COLLECTION_STALE_TIME_MS,
            });
        });
    }, [groups, queryClient]);
    const collectionPage = collectionQuery.data;
    // Chưa biết slug nhóm (BFF cũ không trả `collections`) thì không cần chờ trang danh mục.
    const tabsReady = !groupSlug || !collectionQuery.isPending;

    const tabs = useMemo<CareTab[]>(() => {
        if (!activeGroup) return [];
        const toTabs = (links: { name: string; slug: string }[]) =>
            links.map((link) => ({ key: link.slug, label: link.name, slug: link.slug }));
        if (groupSlug) {
            if (collectionPage?.popular_types.length) return toTabs(collectionPage.popular_types);
            if (collectionPage?.children.length) return toTabs(collectionPage.children);
            if (collectionPage) return [];
            // Không tải được trang danh mục: danh mục con trực tiếp lấy từ cây danh mục.
            return toTabs((tree.collections ?? []).filter((item) => item.parent_slug === groupSlug));
        }
        return activeGroup.subcategories.map((subcategory) => ({ key: subcategory, label: subcategory, subcategory }));
    }, [activeGroup, groupSlug, collectionPage, tree.collections]);
    const activeTab = tabs.find((tab) => tab.key === selectedTab) ?? tabs[0];

    // Nhóm không có tab nào thì lấy sản phẩm của cả nhóm (query luôn chạy được, không kẹt ở khung chờ).
    const productQuery: ProductQuery = activeTab?.slug
        ? { collection: activeTab.slug }
        : activeTab?.subcategory
          ? { category: activeGroup?.category, subcategory: activeTab.subcategory }
          : groupSlug
            ? { collection: groupSlug }
            : { category: activeGroup?.category };
    // "Xem tất cả" mở trang danh mục của tab đang chọn: /collections/{slug}.
    const viewAllHref = activeTab?.slug
        ? collectionHref(activeTab.slug)
        : groupSlug
          ? collectionHref(groupSlug)
          : productsHref({ category: activeGroup?.category, subcategory: activeTab?.subcategory }, tree.collections);

    const {
        data,
        isPending,
        isError,
        refetch,
    } = useQuery<ProductListResult>({
        queryKey: [
            "comprehensive-care-products",
            productQuery.collection ?? "",
            productQuery.category ?? "",
            productQuery.subcategory ?? "",
            page,
            "in-stock",
            "-soldCount",
        ],
        queryFn: () =>
            fetchProducts({
                ...productQuery,
                sort: "-soldCount",
                page,
                limit: PAGE_SIZE,
                inStock: true,
            }),
        enabled: Boolean(activeGroup) && tabsReady,
        staleTime: 5 * 60 * 1000,
    });

    if (!activeGroup) return null;

    const pageCount = Math.max(1, data?.pagination.pages ?? 1);
    const changeGroup = (category: string) => {
        setActiveCategory(category);
        setSelectedTab(null);
        setPage(1);
    };
    const changeTab = (key: string) => {
        setSelectedTab(key);
        setPage(1);
    };

    return (
        <section className="comprehensive-care-section" aria-labelledby="comprehensive-care-title">
            <header className="comprehensive-care-heading">
                <h2 id="comprehensive-care-title">CHĂM SÓC TOÀN DIỆN</h2>
                <Link className="comprehensive-care-view-all" href={viewAllHref}>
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
                            <Image
                                className="comprehensive-care-group-mascot"
                                src={group.mascot}
                                alt=""
                                width={96}
                                height={96}
                                sizes="68px"
                                unoptimized={!canOptimizeImage(group.mascot)}
                            />
                            <span>{group.category.toLocaleUpperCase("vi")}</span>
                        </button>
                    ))}
                </nav>

                <div className="comprehensive-care-main">
                    <nav className={`comprehensive-care-tabs${tabs.length > SINGLE_ROW_TAB_THRESHOLD ? " comprehensive-care-tabs--single-row" : ""}`} aria-label={`Lọc ${activeGroup.category}`}>
                        {tabs.map((tab) => (
                            <button
                                key={tab.key}
                                type="button"
                                className={`comprehensive-care-tab${tab.key === activeTab?.key ? " is-active" : ""}`}
                                aria-pressed={tab.key === activeTab?.key}
                                onClick={() => changeTab(tab.key)}>
                                {tab.label.toLocaleUpperCase("vi")}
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
