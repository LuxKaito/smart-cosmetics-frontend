"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { fetchProductCategories } from "../../services/productService";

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

/**
 * Mega menu kiểu Hasaki: mỗi danh mục con (cấp 3) là một nhóm có tiêu đề, bên dưới là các loại sản phẩm (cấp 4).
 * Các nhóm xếp theo cột báo (CSS columns) nên nhóm dài, nhóm ngắn tự cân cột. Loại sản phẩm lọc bằng chính tham số
 * `subcategory` (backend nhận cả cấp 3 và cấp 4, tìm trong danh mục cha).
 */
function MegaMenu({
    category,
    subcategories,
    typesBySubcategory,
}: {
    category: string;
    subcategories: string[];
    typesBySubcategory: Record<string, string[]>;
}) {
    return (
        <div className="category-mega-menu" aria-label={`Danh mục con của ${category}`}>
            <div className="mega-menu-masonry">
                {subcategories.map((subcategory) => {
                    const types = typesBySubcategory[subcategory] ?? [];
                    return (
                        <section key={subcategory} className="mega-menu-group">
                            <h4>
                                <Link
                                    className="mega-menu-heading-link"
                                    href={productsHref({ category, subcategory })}>
                                    {subcategory}
                                </Link>
                            </h4>
                            {types.length > 0 ? (
                                <ul>
                                    {types.map((type) => (
                                        <li key={type}>
                                            <Link
                                                className="mega-menu-link"
                                                href={productsHref({ category, subcategory: type })}>
                                                {type}
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            ) : null}
                        </section>
                    );
                })}
            </div>
        </div>
    );
}

/**
 * Menu "Danh mục sản phẩm" trong Header: danh mục gốc và mega menu (danh mục con + loại sản phẩm) lấy từ
 * `GET /products/categories`.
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
                                    <MegaMenu
                                        category={category}
                                        subcategories={subcategories}
                                        typesBySubcategory={data?.typesBySubcategory[category] ?? {}}
                                    />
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
