"use client";

import { useCallback, useMemo } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import ProductSection from "../ui/ProductSection";
import { buildCatalogSearch, parseCatalogParams, type CatalogFilters } from "./catalogQuery";
import { ALL_COLLECTION_SLUG, ALL_PRODUCTS_HREF, collectionHref, collectionSlugOf } from "../../lib/catalogLinks";
import {
    fetchProductCategories,
    fetchProductFilters,
    fetchProducts,
    type CollectionPage,
} from "../../services/productService";

const FILTERS_STALE_TIME_MS = 5 * 60_000;

export interface CollectionListingProps {
    slug: string;
    /** Từ `GET /products/collections/{slug}` (server tải sẵn); null khi API lỗi: vẫn hiện sản phẩm, tiêu đề mặc định. */
    collection: CollectionPage | null;
}

/**
 * Danh sách sản phẩm của trang `/collections/{slug}` (gồm `all`). Danh mục là đường dẫn: chọn danh mục khác ở bộ lọc
 * thì chuyển sang `/collections/{slug khác}`; thương hiệu, giá, loại da, sắp xếp, trang, từ khoá nằm trên query.
 */
export default function CollectionListing({ slug, collection }: CollectionListingProps) {
    const router = useRouter();
    const searchParams = useSearchParams();
    const pathname = collectionHref(slug);

    // Danh mục đang xem (tên) suy từ breadcrumb của trang danh mục, để bộ lọc dạng cây và chip "đang chọn" giữ nguyên.
    const current = useMemo(() => {
        const trail = collection?.breadcrumb ?? [];
        const level = collection?.level ?? 0;
        return {
            category: level >= 2 ? (trail[0]?.name ?? "") : "",
            subcategory: level >= 3 ? (trail[trail.length - 1]?.name ?? "") : "",
        };
    }, [collection]);

    const filters = useMemo(
        () => ({ ...parseCatalogParams(searchParams), ...current }),
        [searchParams, current],
    );

    const productsQuery = useQuery({
        queryKey: ["products", "collection", slug, filters],
        queryFn: () =>
            fetchProducts({
                page: filters.page,
                limit: filters.limit,
                search: filters.search,
                collection: slug,
                brands: filters.brands,
                skin_type: filters.skinType,
                minPrice: filters.minPrice,
                maxPrice: filters.maxPrice,
                sort: filters.sort,
            }),
        // Giữ danh sách cũ trong lúc tải trang / bộ lọc mới, không nháy về khung xương.
        placeholderData: keepPreviousData,
    });

    const { data: categoryData } = useQuery({
        queryKey: ["product-categories"],
        queryFn: fetchProductCategories,
        staleTime: FILTERS_STALE_TIME_MS,
    });

    // Thương hiệu (kèm số lượng), loại da, khoảng giá thật: lấy từ API; lỗi hoặc đang tải thì ẩn khối lọc.
    const { data: productFilters } = useQuery({
        queryKey: ["product-filters"],
        queryFn: fetchProductFilters,
        staleTime: FILTERS_STALE_TIME_MS,
    });

    const navigate = useCallback(
        (next: CatalogFilters) => {
            const query = buildCatalogSearch(next);
            if (next.category !== current.category || next.subcategory !== current.subcategory) {
                // Đổi danh mục là đổi trang: tên danh mục -> slug qua `collections` (không tự bỏ dấu tên).
                const collections = categoryData?.collections;
                const target =
                    (next.subcategory && collectionSlugOf(collections, next.subcategory)) ||
                    (next.category && collectionSlugOf(collections, next.category)) ||
                    ALL_COLLECTION_SLUG;
                router.push(collectionHref(target, new URLSearchParams(query)), { scroll: false });
                return;
            }
            // history.pushState: Next đồng bộ useSearchParams ngay, không phải chờ server dựng lại trang; mỗi lần lọc
            // là một mục lịch sử nên Back quay lại bộ lọc trước; không cuộn lên đầu trang.
            window.history.pushState(null, "", query ? `${pathname}?${query}` : pathname);
        },
        [categoryData?.collections, current, pathname, router],
    );

    const handleFiltersChange = useCallback(
        (patch: Partial<CatalogFilters>) => navigate({ ...filters, ...patch, page: 1 }),
        [filters, navigate],
    );

    const handleReset = useCallback(
        () =>
            navigate({
                ...filters,
                search: "",
                category: "",
                subcategory: "",
                brands: [],
                skinType: "",
                minPrice: undefined,
                maxPrice: undefined,
                page: 1,
            }),
        [filters, navigate],
    );

    const isAll = slug === ALL_COLLECTION_SLUG;
    const title =
        (!isAll && collection?.name) || (filters.search ? "Kết quả tìm kiếm" : collection?.name || "Tất cả sản phẩm");
    const trail = isAll ? [] : (collection?.breadcrumb ?? []);
    const children = collection?.children ?? [];
    // Danh mục con giữ bộ lọc thương hiệu, giá, sắp xếp đang chọn (về trang 1).
    const childQuery = new URLSearchParams(buildCatalogSearch({ ...filters, page: 1 }));

    return (
        <>
            <nav className="mb-4 flex min-w-0 items-center gap-2 text-[13px] text-[#85727B]" aria-label="Đường dẫn">
                <Link href="/" className="shrink-0 hover:text-[#D84478]">
                    Trang chủ
                </Link>
                <span aria-hidden="true">›</span>
                {trail.length ? (
                    <Link href={ALL_PRODUCTS_HREF} className="shrink-0 hover:text-[#D84478]">
                        Sản phẩm
                    </Link>
                ) : (
                    <span className="font-semibold text-[#2B1B24]">Sản phẩm</span>
                )}
                {trail.map((item, index) => {
                    const last = index === trail.length - 1;
                    return (
                        <span key={item.slug} className={`flex min-w-0 items-center gap-2 ${last ? "" : "shrink-0"}`}>
                            <span aria-hidden="true">›</span>
                            {last ? (
                                <span className="truncate font-semibold text-[#2B1B24]" aria-current="page">
                                    {item.name}
                                </span>
                            ) : (
                                <Link href={collectionHref(item.slug)} className="hover:text-[#D84478]">
                                    {item.name}
                                </Link>
                            )}
                        </span>
                    );
                })}
            </nav>

            <ProductSection
                title={title}
                headerExtra={
                    children.length > 0 ? (
                        <ul className="mb-3 flex flex-wrap gap-2" aria-label={`Danh mục con của ${title}`}>
                            {children.map((child) => (
                                <li key={child.slug}>
                                    <Link
                                        href={collectionHref(child.slug, childQuery)}
                                        className="inline-flex rounded-full border border-[#EEDCE3] bg-white px-3 py-1.5 text-[13px] text-[#574650] transition-colors hover:border-[#F999B7] hover:text-[#B8325F]">
                                        {child.name}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    ) : null
                }
                filters={filters}
                products={productsQuery.data?.items ?? []}
                pagination={productsQuery.data?.pagination}
                isPending={productsQuery.isPending}
                isFetching={productsQuery.isFetching && productsQuery.isPlaceholderData}
                isError={productsQuery.isError}
                onRetry={() => void productsQuery.refetch()}
                categories={categoryData?.categories ?? []}
                subcategoriesByCategory={categoryData?.subcategoriesByCategory ?? {}}
                typesBySubcategory={categoryData?.typesBySubcategory ?? {}}
                brands={productFilters?.brands ?? []}
                skinTypes={productFilters?.skinTypes ?? []}
                priceRange={productFilters?.priceRange ?? null}
                onFiltersChange={handleFiltersChange}
                onPageChange={(page) => navigate({ ...filters, page })}
                onResetFilters={handleReset}
            />
        </>
    );
}
