"use client";

import { useEffect, useState } from "react";
import type { FlashInfo } from "../../types/flashSale";
import type { Product } from "../../types/product";
import ProductCard from "../ui/ProductCard";

const STORAGE_KEY = "luxberry:recently-viewed";
const MAX_ITEMS = 10;

/** Bản tóm tắt lưu ở localStorage để hiện thẻ mà không phải gọi lại API cho từng sản phẩm. */
interface ViewedProduct {
    id: string;
    /** Slug trang sản phẩm; mục lưu trước khi có slug thì thiếu, link dùng mã SP (trang tự chuyển hướng 308). */
    slug?: string;
    name: string;
    brand?: string;
    image?: string;
    images?: string[];
    sale_price?: number;
    original_price?: number | null;
    /** Khoảng giá các biến thể: ProductCard hiện "từ …" khi khác nhau. */
    price_min?: number;
    price_max?: number;
    stock?: number;
    rating?: number;
    review_count?: number;
    soldCount?: number;
    /** Lưu cùng giá: khi đợt đã hết giờ, ProductCard dùng nó để hiện lại giá thường thay cho giá flash đã lưu. */
    flash_sale?: FlashInfo | null;
}

const readViewed = (): ViewedProduct[] => {
    try {
        const parsed: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "[]");
        return Array.isArray(parsed)
            ? parsed.filter((item): item is ViewedProduct => Boolean(item?.id && item?.name)).slice(0, MAX_ITEMS)
            : [];
    } catch {
        return [];
    }
};

const toSnapshot = (product: Product): ViewedProduct => ({
    id: String(product._id || product.id || ""),
    slug: product.slug,
    name: product.name,
    brand: product.brand,
    image: product.image || product.image_url,
    images: Array.isArray(product.images) ? product.images.slice(0, 2) : undefined,
    sale_price: product.sale_price ?? product.price,
    original_price: product.original_price ?? null,
    price_min: product.price_min,
    price_max: product.price_max,
    stock: product.stock,
    rating: product.rating,
    review_count: product.review_count,
    soldCount: product.soldCount,
    flash_sale: product.flash_sale ?? null,
});

/** "Sản phẩm vừa xem": tối đa 10 sản phẩm gần nhất trong localStorage (chỉ đọc sau khi mount, tránh lệch hydration). */
export default function RecentlyViewed({ product }: { product: Product }) {
    const [items, setItems] = useState<ViewedProduct[]>([]);
    const currentId = String(product._id || product.id || "");

    useEffect(() => {
        if (!currentId) return;
        const previous = readViewed().filter((item) => item.id !== currentId);
        setItems(previous);
        try {
            window.localStorage.setItem(
                STORAGE_KEY,
                JSON.stringify([toSnapshot(product), ...previous].slice(0, MAX_ITEMS)),
            );
        } catch {
            // Trình duyệt chặn localStorage (chế độ riêng tư): bỏ qua, chỉ không lưu lịch sử xem.
        }
    }, [currentId, product]);

    if (!items.length) return null;

    return (
        <section className="mt-10" aria-labelledby="pdp-recent-title">
            <h2 id="pdp-recent-title" className="mb-4 text-center text-xl font-bold text-[#2B1B24] sm:text-2xl">
                Sản phẩm vừa xem
            </h2>
            <ul className="flex snap-x gap-3 overflow-x-auto pb-2 [scrollbar-width:thin]">
                {items.map((item) => (
                    <li key={item.id} className="w-[180px] shrink-0 snap-start sm:w-[210px]">
                        <ProductCard item={{ ...item, _id: item.id }} realDataOnly />
                    </li>
                ))}
            </ul>
        </section>
    );
}
