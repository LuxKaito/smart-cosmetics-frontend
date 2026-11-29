// Chọn và hiển thị biến thể ở trang chi tiết sản phẩm: biến thể nào bán được, mua được, chọn sẵn biến thể nào, chip nào
// hiện. Chỉ `import type` để chạy được bằng `node --test`.
import type { Product, ProductVariant } from "../types/product";

const stockOf = (variant: ProductVariant): number => {
    const numeric = Number(variant.stock_quantity ?? variant.inventory_quantity ?? 0);
    return Number.isFinite(numeric) ? numeric : 0;
};

/**
 * Biến thể bán được: quản trị để "Đang bán" (`is_sellable`; hàng tặng, tester, mã chưa giá là false) và giá > 0. Backend
 * cũ chưa gửi `is_sellable` thì chỉ xét giá.
 */
export const isVariantSellable = (variant: ProductVariant): boolean =>
    variant.is_sellable !== false && Number(variant.sale_price) > 0;

/** Mua được ngay: bán được và còn hàng (`available` của backend; thiếu thì xét tồn kho). */
export const isVariantBuyable = (variant: ProductVariant): boolean =>
    isVariantSellable(variant) && variant.available !== false && stockOf(variant) > 0;

const byNumericId = (a: ProductVariant, b: ProductVariant) => {
    const left = String(a.variant_id ?? "");
    const right = String(b.variant_id ?? "");
    return left.length - right.length || left.localeCompare(right);
};

/**
 * Biến thể chọn sẵn: `?variant=<id>` nếu đúng là biến thể đang bán của sản phẩm (khách đã chọn, kể cả biến thể hết
 * hàng); không thì biến thể làm nguồn giá (`priceSourceVariantId`, tức `default_variant_id` backend gửi). null khi sản
 * phẩm không có biến thể có mã.
 */
export function pickSelectedVariantId(
    product: Pick<Product, "variants" | "default_variant_id">,
    requested: string | string[] | undefined,
): string | null {
    const variants = (product.variants || []).filter((variant) => Boolean(variant.variant_id));
    const wanted = String(Array.isArray(requested) ? (requested[0] ?? "") : (requested ?? "")).trim();
    const requestedVariant = wanted ? variants.find((variant) => String(variant.variant_id) === wanted) : undefined;
    // Biến thể không bán (hàng tặng, tester) không chọn được: giá của nó không bao giờ là giá hiện ra.
    if (requestedVariant && isVariantSellable(requestedVariant)) return wanted;
    return priceSourceVariantId(product);
}

/**
 * Chip biến thể hiện ở trang sản phẩm. Biến thể không bán (hàng tặng, tester) mà đã hết hàng thì ẩn: dữ liệu nguồn có
 * nhiều dòng "Tester (KHÔNG BÁN)" 0 cái, hiện hết chỉ làm rối mà khách không làm gì được. Biến thể không bán còn hàng
 * vẫn hiện (chip mờ "Không bán") để khách biết có quà tặng kèm. Biến thể đang chọn (VD: mở bằng ?variant=) luôn hiện.
 */
export function shownVariants(variants: ProductVariant[], selectedId: string | null | undefined): ProductVariant[] {
    return variants.filter(
        (variant) =>
            isVariantSellable(variant) ||
            stockOf(variant) > 0 ||
            (selectedId !== null && selectedId !== undefined && String(variant.variant_id) === String(selectedId)),
    );
}

/**
 * Biến thể quyết định giá cấp sản phẩm (`sale_price` / `original_price` của thẻ) và là biến thể trang chi tiết chọn sẵn.
 * Cùng quy tắc với `priceSourceOf` của backend: mua được (bán được và còn hàng) đầu tiên theo id; không có thì bán được
 * đầu tiên; không có nữa thì biến thể đầu. Backend đã gửi đúng biến thể này ở `default_variant_id`, nên mỗi tầng ưu tiên
 * `default_variant_id`; chỉ khi nó không qua được tầng đó (dữ liệu cũ, cache) mới tự chọn theo id. null khi phản hồi
 * không mang `variants` (API danh sách).
 */
export function priceSourceVariantId(product: Pick<Product, "variants" | "default_variant_id">): string | null {
    const variants = (product.variants || []).filter((variant) => Boolean(variant.variant_id));
    const defaultId = String(product.default_variant_id ?? "");
    const defaultVariant = defaultId ? variants.find((variant) => String(variant.variant_id) === defaultId) : undefined;
    const sorted = [...variants].sort(byNumericId);
    for (const accepts of [isVariantBuyable, isVariantSellable, () => true]) {
        if (defaultVariant && accepts(defaultVariant)) return defaultId;
        const first = sorted.find(accepts);
        if (first) return String(first.variant_id);
    }
    return null;
}

/** Tên mà dữ liệu nguồn đặt cho biến thể duy nhất của sản phẩm (cùng danh sách với `variantLine` của lib/variants). */
const PLACEHOLDER_VARIANT_TITLES = new Set(["mặc định", "default", "default title"]);

/** "Tên · Phân loại" cho bảng thống kê (bán chạy, sắp hết hàng); phân loại trống hoặc "Mặc định" thì chỉ tên. */
export function nameWithVariant(name: string, variantTitle: string | null | undefined): string {
    const title = String(variantTitle ?? "").trim();
    return title && !PLACEHOLDER_VARIANT_TITLES.has(title.toLocaleLowerCase("vi")) ? `${name} · ${title}` : name;
}
