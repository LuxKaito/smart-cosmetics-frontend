"use client";

import { Check, ChevronDown, Search, X } from "lucide-react";
import { useEffect, useId, useMemo, useState, type FormEvent, type ReactNode } from "react";
import type { ProductFilterOption, ProductPriceRange } from "../../types/product";
import { locateSubcategory } from "../../services/productService";
import {
    PRICE_PRESETS,
    foldVietnamese,
    formatVnd,
    type CatalogFilters,
} from "./catalogQuery";

const BRANDS_INITIAL = 8;
const BRANDS_STEP = 24;

export interface CatalogFilterPanelProps {
    filters: CatalogFilters;
    categories: string[];
    subcategoriesByCategory: Record<string, string[]>;
    /** Danh mục cấp 2 → danh mục cấp 3 → loại sản phẩm cấp 4 (lọc bằng chính tham số `subcategory`). */
    typesBySubcategory: Record<string, Record<string, string[]>>;
    brands: ProductFilterOption[];
    skinTypes: ProductFilterOption[];
    priceRange: ProductPriceRange | null;
    /** Gộp thay đổi vào bộ lọc hiện tại; trang tự về trang 1. */
    onChange: (patch: Partial<CatalogFilters>) => void;
    /** Tiền tố id để sidebar và ngăn kéo mobile cùng có mặt không trùng id. */
    idPrefix: string;
}

/** Các khối lọc (danh mục dạng cây, khoảng giá, thương hiệu, loại da): dùng chung cho sidebar desktop và ngăn kéo mobile. */
export default function CatalogFilterPanel({
    filters,
    categories,
    subcategoriesByCategory,
    typesBySubcategory,
    brands,
    skinTypes,
    priceRange,
    onChange,
    idPrefix,
}: CatalogFilterPanelProps) {
    return (
        <div className="divide-y divide-[#F6E6EC]">
            {categories.length > 0 ? (
                <FilterGroup title="Danh mục sản phẩm">
                    <CategoryTree
                        filters={filters}
                        categories={categories}
                        subcategoriesByCategory={subcategoriesByCategory}
                        typesBySubcategory={typesBySubcategory}
                        onChange={onChange}
                        idPrefix={idPrefix}
                    />
                </FilterGroup>
            ) : null}

            <FilterGroup title="Khoảng giá">
                <PriceFilter filters={filters} priceRange={priceRange} onChange={onChange} idPrefix={idPrefix} />
            </FilterGroup>

            {brands.length > 0 ? (
                <FilterGroup title="Thương hiệu">
                    <BrandFilter filters={filters} brands={brands} onChange={onChange} />
                </FilterGroup>
            ) : null}

            {skinTypes.length > 0 ? (
                <FilterGroup title="Loại da">
                    <ul className="flex flex-wrap gap-2">
                        {skinTypes.map((option) => {
                            const selected = filters.skinType === option.name;
                            return (
                                <li key={option.name}>
                                    <button
                                        type="button"
                                        aria-pressed={selected}
                                        onClick={() => onChange({ skinType: selected ? "" : option.name })}
                                        className={`rounded-full border px-3 py-1.5 text-[13px] transition-colors ${
                                            selected
                                                ? "border-[#F06C98] bg-[#FFF0F5] font-semibold text-[#B8325F]"
                                                : "border-[#EEDCE3] bg-white text-[#574650] hover:border-[#F999B7]"
                                        }`}>
                                        {option.name}
                                        <span className="ml-1 text-[11px] text-[#9A8890]">({option.count})</span>
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                </FilterGroup>
            ) : null}
        </div>
    );
}

function FilterGroup({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className="py-4 first:pt-0">
            <h3 className="mb-3 text-[13px] font-extrabold uppercase tracking-wide text-[#2B1B24]">{title}</h3>
            {children}
        </section>
    );
}

function CategoryTree({
    filters,
    categories,
    subcategoriesByCategory,
    typesBySubcategory,
    onChange,
    idPrefix,
}: Pick<
    CatalogFilterPanelProps,
    "filters" | "categories" | "subcategoriesByCategory" | "typesBySubcategory" | "onChange" | "idPrefix"
>) {
    const [expanded, setExpanded] = useState(filters.category);

    useEffect(() => {
        if (filters.category) setExpanded(filters.category);
    }, [filters.category]);

    const rowClass = (selected: boolean) =>
        `min-w-0 flex-1 rounded-md px-2.5 py-2 text-left text-sm leading-snug transition-colors ${
            selected ? "bg-[#FFF0F5] font-bold text-[#B8325F]" : "font-semibold text-[#2B1B24] hover:text-[#D84478]"
        }`;

    return (
        <ul className="space-y-0.5">
            <li>
                <button
                    type="button"
                    aria-pressed={!filters.category}
                    className={`${rowClass(!filters.category)} w-full`}
                    onClick={() => onChange({ category: "", subcategory: "" })}>
                    Tất cả sản phẩm
                </button>
            </li>
            {categories.map((category, index) => {
                const children = subcategoriesByCategory[category] || [];
                const typesByChild = typesBySubcategory[category] || {};
                const isSelected = filters.category === category;
                // Đang lọc theo loại cấp 4 thì danh mục cấp 3 chứa loại đó được coi là đang mở.
                const activeChild = isSelected
                    ? locateSubcategory({ subcategoriesByCategory, typesBySubcategory }, category, filters.subcategory)
                    : { subcategory: "", type: "" };
                const isExpanded = expanded === category;
                const childrenId = `${idPrefix}-category-${index}`;
                return (
                    <li key={category}>
                        <div className="flex items-center">
                            <button
                                type="button"
                                aria-pressed={isSelected && !filters.subcategory}
                                className={rowClass(isSelected && !filters.subcategory)}
                                onClick={() => {
                                    setExpanded(category);
                                    onChange({ category, subcategory: "" });
                                }}>
                                {category}
                            </button>
                            {children.length > 0 ? (
                                <button
                                    type="button"
                                    className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-[#6B5B63] hover:bg-[#FFF0F5]"
                                    aria-label={`${isExpanded ? "Thu gọn" : "Mở rộng"} ${category}`}
                                    aria-expanded={isExpanded}
                                    aria-controls={childrenId}
                                    onClick={() => setExpanded(isExpanded ? "" : category)}>
                                    <ChevronDown
                                        size={16}
                                        aria-hidden="true"
                                        className={`transition-transform ${isExpanded ? "rotate-180" : ""}`}
                                    />
                                </button>
                            ) : null}
                        </div>
                        {isExpanded && children.length > 0 ? (
                            <ul id={childrenId} className="mb-1 ml-3 border-l border-[#F6E0E8] pl-2">
                                {children.map((child) => {
                                    const childSelected = isSelected && filters.subcategory === child;
                                    const types = typesByChild[child] || [];
                                    const childOpen = activeChild.subcategory === child && types.length > 0;
                                    return (
                                        <li key={child}>
                                            <button
                                                type="button"
                                                aria-pressed={childSelected}
                                                onClick={() =>
                                                    onChange({ category, subcategory: childSelected ? "" : child })
                                                }
                                                className={`w-full rounded-md px-2.5 py-1.5 text-left text-[13px] leading-snug transition-colors ${
                                                    childSelected
                                                        ? "bg-[#FFF0F5] font-bold text-[#B8325F]"
                                                        : "text-[#5F5560] hover:text-[#D84478]"
                                                }`}>
                                                {child}
                                            </button>
                                            {childOpen ? (
                                                <ul className="mb-1 ml-3 border-l border-[#F6E0E8] pl-2">
                                                    {types.map((type) => {
                                                        const typeSelected = activeChild.type === type;
                                                        return (
                                                            <li key={type}>
                                                                <button
                                                                    type="button"
                                                                    aria-pressed={typeSelected}
                                                                    onClick={() =>
                                                                        onChange({
                                                                            category,
                                                                            subcategory: typeSelected ? child : type,
                                                                        })
                                                                    }
                                                                    className={`w-full rounded-md px-2.5 py-1 text-left text-[13px] leading-snug transition-colors ${
                                                                        typeSelected
                                                                            ? "bg-[#FFF0F5] font-bold text-[#B8325F]"
                                                                            : "text-[#6B5B63] hover:text-[#D84478]"
                                                                    }`}>
                                                                    {type}
                                                                </button>
                                                            </li>
                                                        );
                                                    })}
                                                </ul>
                                            ) : null}
                                        </li>
                                    );
                                })}
                            </ul>
                        ) : null}
                    </li>
                );
            })}
        </ul>
    );
}

const digitsOnly = (value: string) => value.replace(/\D/g, "").slice(0, 10);
const groupDigits = (value: string) => (value ? Number(value).toLocaleString("vi-VN") : "");

function PriceFilter({
    filters,
    priceRange,
    onChange,
    idPrefix,
}: Pick<CatalogFilterPanelProps, "filters" | "priceRange" | "onChange" | "idPrefix">) {
    const [draftMin, setDraftMin] = useState(filters.minPrice ? String(filters.minPrice) : "");
    const [draftMax, setDraftMax] = useState(filters.maxPrice ? String(filters.maxPrice) : "");
    const [error, setError] = useState("");

    useEffect(() => {
        setDraftMin(filters.minPrice ? String(filters.minPrice) : "");
        setDraftMax(filters.maxPrice ? String(filters.maxPrice) : "");
        setError("");
    }, [filters.minPrice, filters.maxPrice]);

    // Ẩn mốc chọn nhanh không có sản phẩm nào trong khoảng giá thật của cửa hàng.
    const presets = priceRange
        ? PRICE_PRESETS.filter(
              (preset) => preset.min <= priceRange.max && (preset.max === undefined || preset.max >= priceRange.min),
          )
        : PRICE_PRESETS;

    const applyDraft = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const min = draftMin ? Number(draftMin) : undefined;
        const max = draftMax ? Number(draftMax) : undefined;
        if (min !== undefined && max !== undefined && min > max) {
            setError("Giá “từ” phải nhỏ hơn hoặc bằng giá “đến”.");
            return;
        }
        setError("");
        onChange({ minPrice: min || undefined, maxPrice: max || undefined });
    };

    const minId = `${idPrefix}-price-min`;
    const maxId = `${idPrefix}-price-max`;
    const errorId = `${idPrefix}-price-error`;

    return (
        <div>
            <ul className="grid gap-2">
                {presets.map((preset) => {
                    const selected =
                        (filters.minPrice ?? 0) === preset.min && filters.maxPrice === preset.max;
                    return (
                        <li key={preset.label}>
                            <button
                                type="button"
                                aria-pressed={selected}
                                onClick={() =>
                                    onChange(
                                        selected
                                            ? { minPrice: undefined, maxPrice: undefined }
                                            : { minPrice: preset.min || undefined, maxPrice: preset.max },
                                    )
                                }
                                className={`flex w-full items-center justify-center gap-1.5 rounded-full border px-3 py-2 text-[13px] font-semibold transition-colors ${
                                    selected
                                        ? "border-[#F06C98] bg-[#FFE3EC] text-[#B8325F]"
                                        : "border-[#F6DCE5] bg-[#FFF7FA] text-[#574650] hover:border-[#F999B7]"
                                }`}>
                                {selected ? <Check size={14} aria-hidden="true" /> : null}
                                {preset.label}
                            </button>
                        </li>
                    );
                })}
            </ul>

            <form className="mt-3" onSubmit={applyDraft} noValidate>
                <div className="flex items-center gap-2">
                    <label htmlFor={minId} className="sr-only">
                        Giá từ (đồng)
                    </label>
                    <input
                        id={minId}
                        inputMode="numeric"
                        autoComplete="off"
                        value={groupDigits(draftMin)}
                        onChange={(event) => setDraftMin(digitsOnly(event.target.value))}
                        placeholder="Từ"
                        aria-describedby={error ? errorId : undefined}
                        className="h-9 min-w-0 flex-1 rounded-md border border-[#EADDE2] bg-white px-2.5 text-[13px] outline-none focus:border-[#F999B7] focus:ring-2 focus:ring-[#F999B7]/20"
                    />
                    <span aria-hidden="true" className="text-[#9A8890]">
                        –
                    </span>
                    <label htmlFor={maxId} className="sr-only">
                        Giá đến (đồng)
                    </label>
                    <input
                        id={maxId}
                        inputMode="numeric"
                        autoComplete="off"
                        value={groupDigits(draftMax)}
                        onChange={(event) => setDraftMax(digitsOnly(event.target.value))}
                        placeholder="Đến"
                        aria-describedby={error ? errorId : undefined}
                        className="h-9 min-w-0 flex-1 rounded-md border border-[#EADDE2] bg-white px-2.5 text-[13px] outline-none focus:border-[#F999B7] focus:ring-2 focus:ring-[#F999B7]/20"
                    />
                </div>
                {error ? (
                    <p id={errorId} role="alert" className="mt-1.5 text-xs text-red-600">
                        {error}
                    </p>
                ) : null}
                <button
                    type="submit"
                    className="mt-2 h-9 w-full rounded-md bg-[#F06C98] text-[13px] font-bold text-white transition-colors hover:bg-[#D84478]">
                    Áp dụng
                </button>
                {priceRange ? (
                    <p className="mt-1.5 text-[11px] text-[#9A8890]">
                        Giá sản phẩm từ {formatVnd(priceRange.min)} đến {formatVnd(priceRange.max)}
                    </p>
                ) : null}
            </form>
        </div>
    );
}

function BrandFilter({
    filters,
    brands,
    onChange,
}: Pick<CatalogFilterPanelProps, "filters" | "brands" | "onChange">) {
    const [keyword, setKeyword] = useState("");
    const [visibleCount, setVisibleCount] = useState(BRANDS_INITIAL);
    const searchId = useId();
    const selected = useMemo(
        () => new Set(filters.brands.map((brand) => brand.toLowerCase())),
        [filters.brands],
    );
    const indexed = useMemo(
        () =>
            brands.map((option) => {
                const folded = foldVietnamese(option.name);
                return { ...option, folded, compact: folded.replace(/[^a-z0-9]/g, "") };
            }),
        [brands],
    );

    // Thương hiệu đang chọn luôn đứng đầu để không bị ẩn sau "Xem thêm".
    const matches = useMemo(() => {
        // So cả dạng bỏ dấu ("hada labo") lẫn dạng bỏ ký tự đặc biệt ("bom" ra "B.O.M", "loreal" ra "L'Oréal").
        const term = foldVietnamese(keyword);
        const compactTerm = term.replace(/[^a-z0-9]/g, "");
        const filtered = term
            ? indexed.filter(
                  (option) => option.folded.includes(term) || (compactTerm && option.compact.includes(compactTerm)),
              )
            : indexed;
        return [
            ...filtered.filter((option) => selected.has(option.name.toLowerCase())),
            ...filtered.filter((option) => !selected.has(option.name.toLowerCase())),
        ];
    }, [indexed, keyword, selected]);

    useEffect(() => {
        setVisibleCount(BRANDS_INITIAL);
    }, [keyword]);

    const visible = matches.slice(0, Math.max(visibleCount, selected.size));
    const hiddenCount = matches.length - visible.length;

    const toggle = (name: string) => {
        const key = name.toLowerCase();
        onChange({
            brands: selected.has(key)
                ? filters.brands.filter((brand) => brand.toLowerCase() !== key)
                : [...filters.brands, name],
        });
    };

    return (
        <div>
            <label htmlFor={searchId} className="sr-only">
                Tìm thương hiệu
            </label>
            <div className="relative">
                <Search
                    size={15}
                    aria-hidden="true"
                    className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[#A99BA2]"
                />
                <input
                    id={searchId}
                    type="search"
                    value={keyword}
                    onChange={(event) => setKeyword(event.target.value)}
                    placeholder={`Tìm trong ${brands.length} thương hiệu`}
                    autoComplete="off"
                    className="h-9 w-full rounded-md border border-[#EADDE2] bg-white pl-8 pr-8 text-[13px] outline-none focus:border-[#F999B7] focus:ring-2 focus:ring-[#F999B7]/20"
                />
                {keyword ? (
                    <button
                        type="button"
                        onClick={() => setKeyword("")}
                        aria-label="Xoá từ khoá thương hiệu"
                        className="absolute right-1.5 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full text-[#7A6A70] hover:bg-[#FFF0F5]">
                        <X size={14} aria-hidden="true" />
                    </button>
                ) : null}
            </div>

            {visible.length ? (
                <ul className="mt-2 space-y-0.5">
                    {visible.map((option) => {
                        const checked = selected.has(option.name.toLowerCase());
                        return (
                            <li key={option.name}>
                                <label
                                    className={`flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-[13px] transition-colors hover:bg-[#FFF7FA] ${
                                        checked ? "font-semibold text-[#B8325F]" : "text-[#574650]"
                                    }`}>
                                    <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={() => toggle(option.name)}
                                        className="h-4 w-4 shrink-0 accent-[#F06C98]"
                                    />
                                    <span className="min-w-0 flex-1 truncate">{option.name}</span>
                                    <span className="shrink-0 text-[11px] text-[#9A8890]">{option.count}</span>
                                </label>
                            </li>
                        );
                    })}
                </ul>
            ) : (
                <p className="mt-2 text-[13px] text-[#7A6A70]">Không có thương hiệu khớp “{keyword}”.</p>
            )}

            {hiddenCount > 0 || visible.length > BRANDS_INITIAL ? (
                <div className="mt-1 flex gap-3">
                    {hiddenCount > 0 ? (
                        <button
                            type="button"
                            onClick={() => setVisibleCount(visible.length + BRANDS_STEP)}
                            className="text-[13px] font-semibold text-[#D84478] hover:underline">
                            Xem thêm ({hiddenCount})
                        </button>
                    ) : null}
                    {visible.length > BRANDS_INITIAL ? (
                        <button
                            type="button"
                            onClick={() => setVisibleCount(BRANDS_INITIAL)}
                            className="text-[13px] font-semibold text-[#7A6A70] hover:underline">
                            Thu gọn
                        </button>
                    ) : null}
                </div>
            ) : null}
        </div>
    );
}
