"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { fetchProductCategories } from "../../services/productService";

/** Số mục tối đa mỗi cột của mega menu. */
const ITEMS_PER_COLUMN = 10;
/** Cây danh mục ít đổi: dùng lại trong 5 phút (cùng khoá với trang /products và trang chủ). */
const CATEGORIES_STALE_TIME_MS = 5 * 60_000;

interface CategorySidebarProps {
    showHeader?: boolean;
}

function productsHref(filters: { category?: string; subcategory?: string; sort?: string }) {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
        if (value) params.set(key, value);
    });
    const query = params.toString();
    return query ? `/products?${query}` : "/products";
}

function toColumns(items: string[]): string[][] {
    const columns: string[][] = [];
    for (let index = 0; index < items.length; index += ITEMS_PER_COLUMN) {
        columns.push(items.slice(index, index + ITEMS_PER_COLUMN));
    }
    return columns;
}

function MegaMenu({ category, subcategories }: { category: string; subcategories: string[] }) {
    return (
        <div className="category-mega-menu" aria-label={`Danh mục con của ${category}`}>
            {toColumns(subcategories).map((column, columnIndex) => (
                <div key={`mega-column-${columnIndex}`} className="mega-menu-column">
                    <section className="mega-menu-group">
                        <ul>
                            {column.map((subcategory) => (
                                <li key={subcategory}>
                                    <Link
                                        className="mega-menu-link"
                                        href={productsHref({ category, subcategory })}>
                                        {subcategory}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </section>
                </div>
            ))}
        </div>
    );
}

/**
 * Menu "Danh mục sản phẩm" trong Header: danh mục gốc và mega menu danh mục con lấy từ `GET /products/categories`.
 * Header là client component nên menu tải bằng React Query (staleTime 5 phút); trang chủ tải sẵn trên server nên
 * không gọi lại. Đang tải hoặc API lỗi thì chỉ còn link "Sản Phẩm Bán Chạy".
 */
export default function CategorySidebar({ showHeader = true }: CategorySidebarProps) {
    const { data } = useQuery({
        queryKey: ["product-categories"],
        queryFn: fetchProductCategories,
        staleTime: CATEGORIES_STALE_TIME_MS,
    });
    const categories = data?.categories ?? [];

    return (
        <aside className="category-sidebar">
            {showHeader ? (
                <div className="category-sidebar-head">
                    <span className="category-sidebar-head-icon" aria-hidden="true">
                        <span />
                        <span />
                        <span />
                    </span>
                    <span>Danh mục sản phẩm</span>
                </div>
            ) : null}
            <ul>
                {categories.map((category) => {
                    const subcategories = data?.subcategoriesByCategory[category] ?? [];
                    const hasSubmenu = subcategories.length > 0;
                    return (
                        <li key={category} className={hasSubmenu ? "has-submenu" : undefined}>
                            <span className="category-item-left">
                                <Link className="category-link" href={productsHref({ category })}>
                                    {category}
                                </Link>
                            </span>
                            {hasSubmenu ? (
                                <>
                                    <span className="category-arrow" aria-hidden="true">›</span>
                                    <MegaMenu category={category} subcategories={subcategories} />
                                </>
                            ) : null}
                        </li>
                    );
                })}
                <li>
                    <span className="category-item-left">
                        <Link className="category-link" href={productsHref({ sort: "-soldCount" })}>
                            Sản Phẩm Bán Chạy
                        </Link>
                    </span>
                </li>
            </ul>
        </aside>
    );
}
