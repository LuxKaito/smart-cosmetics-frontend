import { cache } from "react";
import type { Metadata } from "next";
import { productHref } from "../../lib/catalogLinks";
import { requestProductDetail } from "../../services/productService";
import type { Product } from "../../types/product";

// Dữ liệu trang chi tiết sản phẩm (server). `cache` của React gộp lời gọi của generateMetadata và của trang
// trong cùng một request thành một lần gọi API.

export type ProductLoadResult =
    | { status: "found"; product: Product }
    | { status: "not-found" }
    | { status: "error" };

export const loadProduct = cache(async (id: string): Promise<ProductLoadResult> => {
    try {
        const product = await requestProductDetail(id);
        return product ? { status: "found", product } : { status: "not-found" };
    } catch {
        return { status: "error" };
    }
});

/** Ảnh của sản phẩm: danh sách `images`, thiếu thì ảnh đại diện; thêm ảnh biến thể (không trùng). */
export function collectProductImages(product: Product): string[] {
    const own = Array.isArray(product.images) ? product.images.filter(Boolean) : [];
    const base = own.length
        ? own
        : ([product.image, product.image_url, product.imageUrl].filter(Boolean) as string[]);
    const variantImages = (product.variants || [])
        .map((variant) => variant.image_url)
        .filter((image): image is string => Boolean(image));
    return Array.from(new Set([...base, ...variantImages])).filter((src) => src !== "/placeholder.png");
}

const MAX_DESCRIPTION_LENGTH = 160;

const toPlainText = (value: string) =>
    value
        .replace(/<[^>]*>/g, " ")
        .replace(/\s+/g, " ")
        .trim();

const shorten = (value: string) =>
    value.length > MAX_DESCRIPTION_LENGTH ? `${value.slice(0, MAX_DESCRIPTION_LENGTH - 1).trimEnd()}…` : value;

export function productMetadata(result: ProductLoadResult): Metadata {
    if (result.status !== "found") {
        return {
            title: result.status === "not-found" ? "Không tìm thấy sản phẩm" : "Sản phẩm",
            robots: { index: false },
        };
    }
    const { product } = result;
    const description = shorten(toPlainText(product.shortDescription || product.description || ""));
    const image = collectProductImages(product)[0];
    return {
        title: product.name,
        description: description || undefined,
        // URL chuẩn là đường dẫn theo slug (link theo mã SP được chuyển hướng 308 về đây).
        alternates: { canonical: productHref(product) },
        openGraph: {
            type: "website",
            title: product.name,
            description: description || undefined,
            images: image ? [{ url: image, alt: product.name }] : undefined,
        },
    };
}
