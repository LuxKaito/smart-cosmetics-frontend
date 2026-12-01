"use client";

import { useEffect, useId, useMemo, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Link2Off, Loader2, Search } from "lucide-react";
import { collectionHref, productHref } from "../../../lib/catalogLinks";
import { hotBrandHref, hotLinkTarget } from "../../../lib/content/homeBannerLinks";
import { adminContentService } from "../../../services/adminContentService";
import { fetchProductCategories, fetchProductFilters, fetchProducts } from "../../../services/productService";

type LinkMode = "collection" | "brand" | "product" | "post" | "custom";

const MODES: Array<{ value: LinkMode; label: string }> = [
    { value: "collection", label: "Danh mục" },
    { value: "product", label: "Sản phẩm" },
    { value: "post", label: "Bài viết" },
    { value: "custom", label: "Tự nhập" },
];

/** Thẻ HOT: chỉ chọn danh mục hoặc thương hiệu. */
const HOT_MODES: Array<{ value: LinkMode; label: string }> = [
    { value: "collection", label: "Danh mục" },
    { value: "brand", label: "Thương hiệu" },
];

const RESULT_LIMIT = 8;

const fold = (value: string) =>
    value
        .replace(/[đĐ]/g, "d")
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .toLowerCase()
        .trim();

const modeOf = (value: string): LinkMode => {
    if (!value) return "collection";
    if (hotLinkTarget(value)?.kind === "brand") return "brand";
    if (/^\/collections\/[^/?#]+$/.test(value)) return "collection";
    if (/^\/products\/[^/?#]+$/.test(value)) return "product";
    if (/^\/(news|reviews)\/[^/?#]+$/.test(value)) return "post";
    return "custom";
};

function useDebounced(value: string, delayMs = 300) {
    const [debounced, setDebounced] = useState(value);
    useEffect(() => {
        const timer = window.setTimeout(() => setDebounced(value.trim()), delayMs);
        return () => window.clearTimeout(timer);
    }, [value, delayMs]);
    return debounced;
}

interface LinkPickerProps {
    value: string;
    onChange: (url: string) => void;
    /**
     * Ô HOT: chỉ chọn danh mục (`/collections/{slug}`) hoặc thương hiệu (`/collections/all?brands=…`), không gõ tay /
     * bỏ liên kết.
     */
    categoriesOnly?: boolean;
    disabled?: boolean;
    /** `id` của nhãn bên ngoài. */
    labelId?: string;
    /** `id` của dòng lỗi bên ngoài. */
    errorId?: string;
    invalid?: boolean;
}

/**
 * Chọn liên kết khi bấm banner: danh mục (cây `GET /products/categories`, lọc tại chỗ), thương hiệu (chỉ ô HOT,
 * `GET /products/filters`), tìm sản phẩm (`GET /products`),
 * tìm bài viết đã đăng (`GET /admin/content/posts`) hoặc gõ tay một URL. Giá trị luôn là chuỗi đường dẫn (`/collections/…`,
 * `/products/…`, `/news/…`, `/reviews/…`, hoặc https://…); form kiểm tra định dạng.
 */
export default function LinkPicker({
    value,
    onChange,
    categoriesOnly = false,
    disabled = false,
    labelId,
    errorId,
    invalid = false,
}: LinkPickerProps) {
    const groupName = useId();
    const searchId = useId();
    const resultsId = useId();
    const [mode, setMode] = useState<LinkMode>(() => {
        const initial = modeOf(value);
        return categoriesOnly && initial !== "brand" ? "collection" : initial;
    });
    const [search, setSearch] = useState("");
    const keyword = useDebounced(search);

    const categories = useQuery({
        queryKey: ["product-categories"],
        queryFn: fetchProductCategories,
        staleTime: 5 * 60_000,
    });
    const collections = useMemo(() => categories.data?.collections ?? [], [categories.data]);
    const bySlug = useMemo(() => new Map(collections.map((item) => [item.slug, item])), [collections]);

    // Cùng khoá với bộ lọc trang danh mục (CollectionListing): thương hiệu đang có sản phẩm bán.
    const brands = useQuery({
        queryKey: ["product-filters"],
        queryFn: fetchProductFilters,
        enabled: mode === "brand",
        staleTime: 5 * 60_000,
    });

    const products = useQuery({
        queryKey: ["admin-link-products", keyword],
        queryFn: async () => (await fetchProducts({ search: keyword, limit: RESULT_LIMIT })).items,
        enabled: mode === "product" && keyword.length >= 2,
        staleTime: 60_000,
    });
    const posts = useQuery({
        queryKey: ["admin-content", "link-posts", keyword],
        queryFn: async () =>
            (await adminContentService.listPosts({ search: keyword || undefined, status: "PUBLISHED", limit: RESULT_LIMIT })).items.filter(
                (post) => post.type !== "POLICY",
            ),
        enabled: mode === "post",
        staleTime: 60_000,
    });

    const categoryMatches = useMemo(() => {
        const needle = fold(keyword);
        return collections
            // "Tất cả sản phẩm" không phải danh mục thật (backend từ chối cho thẻ HOT).
            .filter((item) => !(categoriesOnly && item.slug === "all"))
            .filter((item) => !needle || fold(item.name).includes(needle))
            .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, "vi"))
            .slice(0, RESULT_LIMIT);
    }, [collections, keyword, categoriesOnly]);

    const brandMatches = useMemo(() => {
        const needle = fold(keyword);
        return (brands.data?.brands ?? [])
            .filter((item) => !needle || fold(item.name).includes(needle))
            .slice(0, RESULT_LIMIT);
    }, [brands.data, keyword]);

    const currentCollection = /^\/collections\/([^/?#]+)$/.exec(value)?.[1];
    const currentTarget = hotLinkTarget(value);
    const currentLabel =
        currentTarget?.kind === "brand"
            ? `Thương hiệu ${currentTarget.brand}`
            : currentCollection
              ? bySlug.get(decodeURIComponent(currentCollection))?.name
              : undefined;

    const switchMode = (next: LinkMode) => {
        setMode(next);
        setSearch("");
    };

    const option = (key: string, href: string, title: string, sub?: string) => {
        const selected = value === href;
        return (
            <li key={key}>
                <button
                    type="button"
                    disabled={disabled}
                    aria-pressed={selected}
                    onClick={() => onChange(href)}
                    className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#F06C98] disabled:opacity-60 ${
                        selected ? "bg-[#FFE4EE] text-[#B14063]" : "text-[#2B1B24] hover:bg-[#FFF5F8]"
                    }`}>
                    <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{title}</span>
                        {sub ? <span className="block truncate text-xs text-[#6B5A62]">{sub}</span> : null}
                    </span>
                    {selected ? <Check size={16} aria-hidden="true" className="shrink-0" /> : null}
                </button>
            </li>
        );
    };

    let results: ReactNode = null;
    if (mode === "collection") {
        results = categories.isPending ? (
            <ResultNote busy>Đang tải danh mục...</ResultNote>
        ) : categories.isError ? (
            <ResultNote>Không tải được danh mục.</ResultNote>
        ) : categoryMatches.length ? (
            categoryMatches.map((item) =>
                option(
                    item.slug,
                    collectionHref(item.slug),
                    item.name,
                    item.parent_slug ? `Thuộc ${bySlug.get(item.parent_slug)?.name ?? item.parent_slug}` : "Danh mục chính",
                ),
            )
        ) : (
            <ResultNote>Không có danh mục khớp.</ResultNote>
        );
    } else if (mode === "brand") {
        results = brands.isPending ? (
            <ResultNote busy>Đang tải thương hiệu...</ResultNote>
        ) : brands.isError ? (
            <ResultNote>Không tải được thương hiệu.</ResultNote>
        ) : brandMatches.length ? (
            brandMatches.map((item) => option(item.name, hotBrandHref(item.name), item.name, `${item.count} sản phẩm đang bán`))
        ) : (
            <ResultNote>Không có thương hiệu khớp.</ResultNote>
        );
    } else if (mode === "product") {
        results =
            keyword.length < 2 ? (
                <ResultNote>Gõ ít nhất 2 ký tự để tìm sản phẩm.</ResultNote>
            ) : products.isFetching && !products.data ? (
                <ResultNote busy>Đang tìm...</ResultNote>
            ) : products.isError ? (
                <ResultNote>Không tìm được sản phẩm.</ResultNote>
            ) : products.data?.length ? (
                products.data.map((product, index) =>
                    option(`${product._id || product.id || index}`, productHref(product), product.name, product.brand),
                )
            ) : (
                <ResultNote>Không có sản phẩm khớp.</ResultNote>
            );
    } else if (mode === "post") {
        results =
            posts.isFetching && !posts.data ? (
                <ResultNote busy>Đang tìm...</ResultNote>
            ) : posts.isError ? (
                <ResultNote>Không tìm được bài viết.</ResultNote>
            ) : posts.data?.length ? (
                posts.data.map((post) =>
                    option(
                        post._id,
                        `${post.type === "REVIEW" ? "/reviews" : "/news"}/${post.slug}`,
                        post.title,
                        post.type === "REVIEW" ? "Review mỹ phẩm" : "Tin tức",
                    ),
                )
            ) : (
                <ResultNote>Không có bài đã đăng nào khớp.</ResultNote>
            );
    }

    return (
        <div className="space-y-2" role="group" aria-labelledby={labelId}>
            <div role="radiogroup" aria-label="Loại liên kết" className="flex flex-wrap gap-1 rounded-xl bg-[#FFF0F5] p-1">
                {(categoriesOnly ? HOT_MODES : MODES).map((item) => (
                    <label
                        key={item.value}
                        className={`relative cursor-pointer rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#F06C98] ${
                            mode === item.value ? "bg-white text-[#B14063] shadow-sm" : "text-[#6B5A62] hover:text-[#2B1B24]"
                        }`}>
                        <input
                            type="radio"
                            name={groupName}
                            value={item.value}
                            checked={mode === item.value}
                            disabled={disabled}
                            onChange={() => switchMode(item.value)}
                            className="sr-only"
                        />
                        {item.label}
                    </label>
                ))}
            </div>

            {mode === "custom" ? (
                <input
                    value={value}
                    onChange={(event) => onChange(event.target.value)}
                    disabled={disabled}
                    aria-labelledby={labelId}
                    aria-invalid={invalid || undefined}
                    aria-describedby={errorId}
                    maxLength={1000}
                    placeholder="/collections/all hoặc https://..."
                    className={`h-11 w-full rounded-xl border bg-white px-4 text-sm text-[#2B1B24] outline-none placeholder:text-[#A99BA2] focus-visible:border-[#F06C98] focus-visible:ring-2 focus-visible:ring-[#F06C98]/40 ${
                        invalid ? "border-[#BE123C]" : "border-[#EADDE2]"
                    }`}
                />
            ) : (
                <div className="rounded-xl border border-[#EADDE2] bg-white p-2">
                    <label htmlFor={searchId} className="relative block">
                        <span className="sr-only">
                            {mode === "collection"
                                ? "Tìm danh mục"
                                : mode === "brand"
                                  ? "Tìm thương hiệu"
                                  : mode === "product"
                                    ? "Tìm sản phẩm"
                                    : "Tìm bài viết"}
                        </span>
                        <Search
                            size={16}
                            aria-hidden="true"
                            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#8C7A82]"
                        />
                        <input
                            id={searchId}
                            type="search"
                            autoComplete="off"
                            value={search}
                            maxLength={120}
                            disabled={disabled}
                            onChange={(event) => setSearch(event.target.value)}
                            aria-controls={resultsId}
                            aria-describedby={errorId}
                            placeholder={
                                mode === "collection"
                                    ? "Tìm theo tên danh mục…"
                                    : mode === "brand"
                                      ? "Tìm theo tên thương hiệu…"
                                      : mode === "product"
                                      ? "Tìm theo tên sản phẩm…"
                                      : "Tìm theo tiêu đề bài…"
                            }
                            className="h-10 w-full rounded-lg border border-[#EADDE2] bg-white pl-9 pr-3 text-sm text-[#2B1B24] outline-none placeholder:text-[#A99BA2] focus-visible:border-[#F06C98] focus-visible:ring-2 focus-visible:ring-[#F06C98]/40"
                        />
                    </label>
                    <ul id={resultsId} className="mt-2 max-h-56 space-y-0.5 overflow-y-auto" aria-live="polite">
                        {results}
                    </ul>
                </div>
            )}

            <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B5A62]">
                <span className="min-w-0 truncate">
                    {value ? (
                        <>
                            Liên kết: <span className="font-semibold text-[#2B1B24]">{currentLabel ?? value}</span>
                            {currentLabel ? <span> ({value})</span> : null}
                        </>
                    ) : categoriesOnly ? (
                        "Chưa chọn danh mục hoặc thương hiệu."
                    ) : (
                        "Chưa có liên kết: bấm vào ảnh sẽ không chuyển trang."
                    )}
                </span>
                {value && !categoriesOnly ? (
                    <button
                        type="button"
                        disabled={disabled}
                        onClick={() => onChange("")}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold text-[#B14063] outline-none hover:bg-[#FFF0F5] focus-visible:ring-2 focus-visible:ring-[#F06C98]">
                        <Link2Off size={13} aria-hidden="true" /> Bỏ liên kết
                    </button>
                ) : null}
            </div>
        </div>
    );
}

function ResultNote({ children, busy = false }: { children: ReactNode; busy?: boolean }) {
    return (
        <li className="flex items-center gap-2 px-3 py-2 text-sm text-[#6B5A62]">
            {busy ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : null}
            {children}
        </li>
    );
}
