"use client";
export const dynamic = "force-dynamic";

import { Suspense, useCallback, useMemo } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import Header from "../../components/layout/Header";
import Footer from "../../components/layout/Footer";
import ProductSection, { ProductGridSkeleton } from "../../components/ui/ProductSection";
import {
    buildCatalogSearch,
    parseCatalogParams,
    type CatalogFilters,
} from "../../components/catalog/catalogQuery";
import {
    fetchProductCategories,
    locateSubcategory,
    fetchProductFilters,
    fetchProducts,
} from "../../services/productService";

const FILTERS_STALE_TIME_MS = 5 * 60_000;

export default function ProductsPage() {
    return (
        <Suspense fallback={<ProductsPageFallback />}>
            <ProductsPageContent />
        </Suspense>
    );
}

function ProductsPageContent() {
    const pathname = usePathname();
    const searchParams = useSearchParams();
    // URL là nguồn duy nhất của bộ lọc: chia sẻ link, nút Back / Forward đều khôi phục đúng danh sách.
    const filters = useMemo(() => parseCatalogParams(searchParams), [searchParams]);

    const productsQuery = useQuery({
        queryKey: ["products", "catalog", filters],
        queryFn: () =>
            fetchProducts({
                page: filters.page,
                limit: filters.limit,
                search: filters.search,
                category: filters.category,
                subcategory: filters.subcategory,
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
            // history.pushState: Next đồng bộ useSearchParams ngay, không phải chờ server dựng lại trang; mỗi lần lọc
            // là một mục lịch sử nên Back quay lại bộ lọc trước; không cuộn lên đầu trang.
            window.history.pushState(null, "", query ? `${pathname}?${query}` : pathname);
        },
        [pathname],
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

    // `subcategory` trên URL có thể là danh mục cấp 3 hoặc loại sản phẩm cấp 4: tìm danh mục cấp 3 chứa nó.
    const located = locateSubcategory(
        {
            subcategoriesByCategory: categoryData?.subcategoriesByCategory ?? {},
            typesBySubcategory: categoryData?.typesBySubcategory ?? {},
        },
        filters.category,
        filters.subcategory,
    );
    const trail = [filters.category, located.subcategory, located.type].filter(Boolean);

    const title =
        filters.subcategory ||
        filters.category ||
        (filters.search ? "Kết quả tìm kiếm" : "Tất cả sản phẩm");

    return (
        <div className="page-shell">
            <Header />
            <main className="main-content mx-auto w-[min(1280px,calc(100%-30px))] pb-14 pt-4">
                <nav
                    className="mb-4 flex min-w-0 items-center gap-2 text-[13px] text-[#85727B]"
                    aria-label="Đường dẫn">
                    <Link href="/" className="shrink-0 hover:text-[#D84478]">
                        Trang chủ
                    </Link>
                    <span aria-hidden="true">›</span>
                    {filters.category ? (
                        <Link href="/products" className="shrink-0 hover:text-[#D84478]">
                            Sản phẩm
                        </Link>
                    ) : (
                        <span className="font-semibold text-[#2B1B24]">Sản phẩm</span>
                    )}
                    {filters.category ? (
                        <>
                            <span aria-hidden="true">›</span>
                            <span className="truncate font-semibold text-[#2B1B24]">
                                {trail.join(" › ")}
                            </span>
                        </>
                    ) : null}
                </nav>

                <ProductSection
                    title={title}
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
            </main>
            <Footer />
        </div>
    );
}

function ProductsPageFallback() {
    return (
        <div className="page-shell">
            <Header />
            <main className="main-content mx-auto w-[min(1280px,calc(100%-30px))] pb-14 pt-4" aria-busy="true">
                <div className="mb-4 h-4 w-48 animate-pulse rounded bg-[#F8EEF2]" />
                <div className="grid items-start gap-6 lg:grid-cols-[250px_minmax(0,1fr)]">
                    <div className="hidden h-96 animate-pulse rounded-xl bg-[#FBF3F6] lg:block" />
                    <ProductGridSkeleton count={8} />
                </div>
            </main>
            <Footer />
        </div>
    );
}
