import { cache } from "react";
import type { Metadata } from "next";
import { productHref } from "../../lib/catalogLinks";
import { pickSelectedVariantId } from "../../lib/variantSelection";
import { sellsByVariant } from "../../lib/variants";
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

/**
 * Biến thể đang chọn của trang chi tiết (quy tắc ở `pickSelectedVariantId`): `?variant=<id>` hợp lệ → biến thể mặc
 * định nếu đang bán và còn hàng → biến thể đang bán còn hàng đầu tiên theo id → biến thể mặc định. null khi sản phẩm
 * không bán theo biến thể (backend cũ): trang giữ cách chọn sẵn cũ. Chạy ở server để giá trong HTML đầu đã đúng biến
 * thể (không nháy giá lúc hydrate).
 */
export function resolveSelectedVariantId(product: Product, requested: string | string[] | undefined): string | null {
    if (!sellsByVariant(product)) return null;
    return pickSelectedVariantId(product, requested);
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
