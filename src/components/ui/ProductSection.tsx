"use client";

import { ChevronLeft, ChevronRight, SlidersHorizontal, X } from "lucide-react";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { useModalDialog } from "../../hooks/useModalDialog";
import { getDiscountPercent } from "../../lib/pricing";
import { PRODUCT_PAGE_SIZES } from "../../services/productService";
import type { Pagination } from "../../types/api";
import type { Product, ProductFilterOption, ProductPriceRange } from "../../types/product";
import CatalogFilterPanel from "../catalog/CatalogFilterPanel";
import {
    SORT_OPTIONS,
    countActiveFilters,
    describePrice,
    type CatalogFilters,
} from "../catalog/catalogQuery";
import ProductCard from "./ProductCard";

function extractVolume(name: string | undefined) {
    const matched = name?.match(/\d+\s?(ml|g)|spf\s?\d+\+?/i);
    return matched ? matched[0].toUpperCase() : "BEST SELLER";
}

function compactHeadline(name: string) {
    return name.split(" ").slice(0, 7).join(" ").toUpperCase();
}

function buildPagination(currentPage: number, totalPages: number): Array<number | "ellipsis"> {
    if (totalPages <= 7) return Array.from({ length: totalPages }, (_, index) => index + 1);
    if (currentPage <= 4) return [1, 2, 3, 4, 5, "ellipsis", totalPages];
    if (currentPage >= totalPages - 3) {
        return [1, "ellipsis", totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
    }
    return [1, "ellipsis", currentPage - 1, currentPage, currentPage + 1, "ellipsis", totalPages];
}

// Ảnh thẻ trong lưới: 2 cột (< 640px), 3 cột (< 1280px), 4 cột cạnh cột lọc.
const GRID_IMAGE_SIZES = "(max-width: 639px) 48vw, (max-width: 1279px) 30vw, 240px";
const GRID_CLASS = "grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3.5 xl:grid-cols-4";

export interface ProductSectionProps {
    title: string;
    /** Nội dung ngay dưới tiêu đề, ví dụ danh mục con của trang danh mục. */
    headerExtra?: ReactNode;
    filters: CatalogFilters;
    products: Product[];
    pagination?: Pagination;
    /** Chưa có dữ liệu lần nào: hiện khung xương. */
    isPending: boolean;
    /** Đang tải trang / bộ lọc mới, vẫn hiện danh sách cũ (placeholderData). */
    isFetching: boolean;
    isError: boolean;
    onRetry: () => void;
    categories: string[];
    subcategoriesByCategory: Record<string, string[]>;
    /** Danh mục cấp 2 → danh mục cấp 3 → loại sản phẩm cấp 4. */
    typesBySubcategory: Record<string, Record<string, string[]>>;
    /** Từ `GET /products/filters`; rỗng thì ẩn khối lọc tương ứng. */
    brands: ProductFilterOption[];
    skinTypes: ProductFilterOption[];
    priceRange: ProductPriceRange | null;
    /** Đổi bộ lọc (về trang 1). */
    onFiltersChange: (patch: Partial<CatalogFilters>) => void;
    onPageChange: (page: number) => void;
    onResetFilters: () => void;
}

/** Danh sách sản phẩm có bộ lọc: sidebar trên desktop, ngăn kéo từ dưới lên trên mobile; trạng thái nằm trên URL. */
export default function ProductSection({
    title,
    headerExtra,
    filters,
    products,
    pagination,
    isPending,
    isFetching,
    isError,
    onRetry,
    categories,
    subcategoriesByCategory,
    typesBySubcategory,
    brands,
    skinTypes,
    priceRange,
    onFiltersChange,
    onPageChange,
    onResetFilters,
}: ProductSectionProps) {
    const [drawerOpen, setDrawerOpen] = useState(false);
    const listTopRef = useRef<HTMLDivElement>(null);
    const activeCount = countActiveFilters(filters);
    const total = pagination?.total ?? 0;
    const totalPages = Math.max(1, pagination?.pages || 1);
    const currentPage = Math.min(filters.page, totalPages);
    const paginationItems = useMemo(() => buildPagination(currentPage, totalPages), [currentPage, totalPages]);

    const displayedProducts = useMemo(
        () =>
            products.map((item) => {
                const discount = getDiscountPercent(item);
                return {
                    ...item,
                    discount: discount > 0 ? discount : undefined,
                    visualKicker: item.visualKicker ?? "SẢN PHẨM BÁN CHẠY",
                    visualHeadline: item.visualHeadline ?? compactHeadline(item.name),
                    visualVolume: item.visualVolume ?? extractVolume(item.name),
                };
            }),
        [products],
    );

    const goToPage = (page: number) => {
        onPageChange(Math.min(Math.max(1, page), totalPages));
        listTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    };

    const chips = buildChips(filters, onFiltersChange);
    const panelProps = {
        filters,
        categories,
        subcategoriesByCategory,
        typesBySubcategory,
        brands,
        skinTypes,
        priceRange,
        onChange: onFiltersChange,
    };

    return (
        <section className="grid items-start gap-6 lg:grid-cols-[250px_minmax(0,1fr)] xl:gap-8">
            {/* Sidebar chảy cùng trang (không sticky, không cuộn riêng) để không bị cắt ở màn hình thấp. */}
            <aside className="hidden border-r border-[#F6E6EC] pr-5 lg:block" aria-label="Bộ lọc sản phẩm">
                <div className="mb-4 flex items-center justify-between gap-3 border-b border-[#F4C9D6] pb-3">
                    <p className="text-[15px] font-extrabold text-[#2B1B24]">Bạn đang tìm gì?</p>
                    {activeCount > 0 ? (
                        <button
                            type="button"
                            onClick={onResetFilters}
                            className="shrink-0 text-[13px] font-semibold text-[#D84478] hover:underline">
                            Xoá lọc
                        </button>
                    ) : null}
                </div>
                <CatalogFilterPanel idPrefix="sidebar" {...panelProps} />
            </aside>

            <div className="min-w-0" ref={listTopRef} style={{ scrollMarginTop: 16 }}>
                <div className="mb-3 flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
                    <h1 className="m-0 text-[22px] font-bold leading-tight text-[#2B1B24] sm:text-[26px]">{title}</h1>
                    {!isPending && !isError ? (
                        <p className="text-[13px] text-[#7A6A70]" aria-live="polite">
                            {total.toLocaleString("vi-VN")} sản phẩm
                            {filters.search ? <> cho “{filters.search}”</> : null}
                        </p>
                    ) : null}
                </div>
                {headerExtra}

                <div className="mb-3 flex flex-wrap items-center gap-2 rounded-lg bg-[#F8F5F6] p-2 sm:flex-nowrap">
                    <button
                        type="button"
                        onClick={() => setDrawerOpen(true)}
                        aria-haspopup="dialog"
                        className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md border border-[#F3C3D3] bg-white px-3 text-[13px] font-bold text-[#B8325F] lg:hidden">
                        <SlidersHorizontal size={15} aria-hidden="true" />
                        Lọc{activeCount ? ` (${activeCount})` : ""}
                    </button>
                    <span className="hidden shrink-0 pl-1 text-[13px] text-[#6E5E66] sm:inline">Sắp xếp</span>
                    <div
                        className="order-last flex w-full min-w-0 gap-1.5 overflow-x-auto [scrollbar-width:none] sm:order-none sm:w-auto sm:flex-1 [&::-webkit-scrollbar]:hidden"
                        role="group"
                        aria-label="Sắp xếp sản phẩm">
                        {SORT_OPTIONS.map((option) => {
                            const active = filters.sort === option.value;
                            return (
                                <button
                                    key={option.value}
                                    type="button"
                                    aria-pressed={active}
                                    onClick={() => onFiltersChange({ sort: option.value })}
                                    className={`h-9 shrink-0 whitespace-nowrap rounded-md border px-3 text-[13px] transition-colors ${
                                        active
                                            ? "border-[#F19AB5] bg-[#FFF0F5] font-bold text-[#B23662]"
                                            : "border-[#E9E1E5] bg-white text-[#51444B] hover:border-[#F19AB5]"
                                    }`}>
                                    {option.label}
                                </button>
                            );
                        })}
                    </div>
                    <label className="ml-auto shrink-0">
                        <span className="sr-only">Số sản phẩm mỗi trang</span>
                        <select
                            value={filters.limit}
                            onChange={(event) => onFiltersChange({ limit: Number(event.target.value) })}
                            className="h-9 cursor-pointer rounded-md border border-[#DED8DC] bg-white px-2 text-[13px] text-[#51444B] outline-none focus-visible:ring-2 focus-visible:ring-[#F19AB5]">
                            {PRODUCT_PAGE_SIZES.map((size) => (
                                <option key={size} value={size}>
                                    Hiển thị {size}
                                </option>
                            ))}
                        </select>
                    </label>
                </div>

                {chips.length > 0 ? (
                    <ul className="mb-4 flex flex-wrap items-center gap-2" aria-label="Bộ lọc đang chọn">
                        {chips.map((chip) => (
                            <li key={chip.key}>
                                <button
                                    type="button"
                                    onClick={chip.onRemove}
                                    aria-label={`Bỏ lọc ${chip.label}`}
                                    className="inline-flex items-center gap-1 rounded-full border border-[#F6CADA] bg-[#FFF5F8] py-1 pl-3 pr-2 text-[13px] text-[#8E2E52] hover:border-[#F06C98]">
                                    {chip.label}
                                    <X size={14} aria-hidden="true" />
                                </button>
                            </li>
                        ))}
                        <li>
                            <button
                                type="button"
                                onClick={onResetFilters}
                                className="px-1 text-[13px] font-semibold text-[#7A6A70] underline-offset-2 hover:underline">
                                Xoá tất cả
                            </button>
                        </li>
                    </ul>
                ) : null}

                {isPending ? (
                    <ProductGridSkeleton count={Math.min(filters.limit, 12)} />
                ) : isError && !products.length ? (
                    <div className="rounded-xl border border-[#FFE3EC] bg-white px-6 py-10 text-center">
                        <p className="font-semibold text-[#2B1B24]">Không tải được danh sách sản phẩm.</p>
                        <button
                            type="button"
                            onClick={onRetry}
                            className="mt-3 rounded-full bg-[#F06C98] px-5 py-2 text-sm font-bold text-white hover:bg-[#D84478]">
                            Thử lại
                        </button>
                    </div>
                ) : !products.length ? (
                    <div className="rounded-xl border border-[#FFE3EC] bg-white px-6 py-10 text-center">
                        <p className="font-semibold text-[#2B1B24]">Không tìm thấy sản phẩm phù hợp.</p>
                        <p className="mt-1 text-sm text-[#7A6A70]">Bạn thử bỏ bớt hoặc xoá bộ lọc nhé.</p>
                        {activeCount > 0 || filters.search ? (
                            <button
                                type="button"
                                onClick={onResetFilters}
                                className="mt-3 rounded-full border border-[#F06C98] px-5 py-2 text-sm font-bold text-[#B8325F] hover:bg-[#FFF0F5]">
                                Xoá lọc
                            </button>
                        ) : null}
                    </div>
                ) : (
                    <div
                        className={`${GRID_CLASS} transition-opacity ${isFetching ? "opacity-60" : ""}`}
                        aria-busy={isFetching}>
                        {displayedProducts.map((item, index) => (
                            <ProductCard key={`${item._id || item.id}-${index}`} item={item} priority={index < 4} sizes={GRID_IMAGE_SIZES} />
                        ))}
                    </div>
                )}

                {products.length > 0 && totalPages > 1 ? (
                    <nav className="mt-6 flex items-center justify-center gap-1.5" aria-label="Phân trang sản phẩm">
                        <PageButton
                            label="Trang trước"
                            disabled={currentPage === 1}
                            onClick={() => goToPage(currentPage - 1)}>
                            <ChevronLeft size={18} aria-hidden="true" />
                        </PageButton>
                        {paginationItems.map((item, index) =>
                            item === "ellipsis" ? (
                                <span key={`ellipsis-${index}`} className="px-1 text-[#7A6A70]" aria-hidden="true">
                                    …
                                </span>
                            ) : (
                                <PageButton
                                    key={item}
                                    label={`Trang ${item}`}
                                    current={item === currentPage}
                                    onClick={() => goToPage(item)}>
                                    {item}
                                </PageButton>
                            ),
                        )}
                        <PageButton
                            label="Trang sau"
                            disabled={currentPage === totalPages}
                            onClick={() => goToPage(currentPage + 1)}>
                            <ChevronRight size={18} aria-hidden="true" />
                        </PageButton>
                    </nav>
                ) : null}
            </div>

            {drawerOpen ? (
                <FilterDrawer
                    total={total}
                    activeCount={activeCount}
                    isFetching={isFetching}
                    onClose={() => setDrawerOpen(false)}
                    onReset={onResetFilters}>
                    <CatalogFilterPanel idPrefix="drawer" {...panelProps} />
                </FilterDrawer>
            ) : null}
        </section>
    );
}

function buildChips(filters: CatalogFilters, onChange: (patch: Partial<CatalogFilters>) => void) {
    const chips: Array<{ key: string; label: string; onRemove: () => void }> = [];
    if (filters.search) chips.push({ key: "search", label: `“${filters.search}”`, onRemove: () => onChange({ search: "" }) });
    if (filters.category) {
        chips.push({
            key: "category",
            label: filters.category,
            onRemove: () => onChange({ category: "", subcategory: "" }),
        });
    }
    if (filters.subcategory) {
        chips.push({ key: "subcategory", label: filters.subcategory, onRemove: () => onChange({ subcategory: "" }) });
    }
    filters.brands.forEach((brand) =>
        chips.push({
            key: `brand-${brand}`,
            label: brand,
            onRemove: () => onChange({ brands: filters.brands.filter((item) => item !== brand) }),
        }),
    );
    if (filters.skinType) {
        chips.push({ key: "skin", label: `Da ${filters.skinType.toLowerCase()}`, onRemove: () => onChange({ skinType: "" }) });
    }
    const price = describePrice(filters.minPrice, filters.maxPrice);
    if (price) {
        chips.push({
            key: "price",
            label: price,
            onRemove: () => onChange({ minPrice: undefined, maxPrice: undefined }),
        });
    }
    return chips;
}

function PageButton({
    label,
    current = false,
    disabled = false,
    onClick,
    children,
}: {
    label: string;
    current?: boolean;
    disabled?: boolean;
    onClick: () => void;
    children: ReactNode;
}) {
    return (
        <button
            type="button"
            aria-label={label}
            aria-current={current ? "page" : undefined}
            disabled={disabled}
            onClick={onClick}
            className={`grid h-9 min-w-9 place-items-center rounded-lg px-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                current ? "bg-[#F9C4D5] text-[#7E2848]" : "text-[#2B1B24] hover:bg-[#FFF0F5]"
            }`}>
            {children}
        </button>
    );
}

export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
    return (
        <div className={GRID_CLASS} aria-hidden="true">
            {Array.from({ length: count }, (_, index) => (
                <div key={index} className="animate-pulse rounded-xl border border-[#F6E6EC] bg-white p-2.5">
                    <div className="aspect-square rounded-lg bg-[#F8EEF2]" />
                    <div className="mt-3 h-3 w-1/2 rounded bg-[#F8EEF2]" />
                    <div className="mt-2 h-3 w-full rounded bg-[#F8EEF2]" />
                    <div className="mt-2 h-3 w-3/4 rounded bg-[#F8EEF2]" />
                </div>
            ))}
        </div>
    );
}

/** Ngăn kéo bộ lọc trên mobile / tablet: trượt từ dưới lên, Esc hoặc bấm nền để đóng. */
function FilterDrawer({
    total,
    activeCount,
    isFetching,
    onClose,
    onReset,
    children,
}: {
    total: number;
    activeCount: number;
    isFetching: boolean;
    onClose: () => void;
    onReset: () => void;
    children: ReactNode;
}) {
    const panelRef = useRef<HTMLDivElement>(null);
    useModalDialog(true, onClose, panelRef);

    return (
        <div className="fixed inset-0 z-[1450] lg:hidden" data-motion="off">
            <button
                type="button"
                aria-label="Đóng bộ lọc"
                tabIndex={-1}
                onClick={onClose}
                className="absolute inset-0 h-full w-full cursor-default bg-[#2B1B24]/40"
            />
            <div
                ref={panelRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby="catalog-filter-drawer-title"
                tabIndex={-1}
                className="absolute inset-x-0 bottom-0 flex max-h-[88vh] flex-col rounded-t-2xl bg-white shadow-[0_-12px_30px_rgba(43,27,36,0.18)] outline-none motion-safe:animate-in motion-safe:slide-in-from-bottom">
                <div className="flex items-center justify-between border-b border-[#F6E6EC] px-4 py-3">
                    <h2 id="catalog-filter-drawer-title" className="m-0 text-base font-extrabold text-[#2B1B24]">
                        Bộ lọc{activeCount ? ` (${activeCount})` : ""}
                    </h2>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Đóng bộ lọc"
                        className="grid h-9 w-9 place-items-center rounded-full text-[#574650] hover:bg-[#FFF0F5]">
                        <X size={20} aria-hidden="true" />
                    </button>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4">{children}</div>
                <div className="flex gap-2 border-t border-[#F6E6EC] px-4 py-3 pb-[max(12px,env(safe-area-inset-bottom))]">
                    <button
                        type="button"
                        onClick={onReset}
                        disabled={!activeCount}
                        className="h-11 flex-1 rounded-full border border-[#F06C98] text-sm font-bold text-[#B8325F] disabled:opacity-40">
                        Xoá lọc
                    </button>
                    <button
                        type="button"
                        data-autofocus
                        onClick={onClose}
                        className="h-11 flex-[2] rounded-full bg-[#F06C98] text-sm font-bold text-white hover:bg-[#D84478]">
                        {isFetching ? "Đang lọc…" : `Xem ${total.toLocaleString("vi-VN")} sản phẩm`}
                    </button>
                </div>
            </div>
        </div>
    );
}
