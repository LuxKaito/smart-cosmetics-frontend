// Hàm thuần cho biến thể sản phẩm (đơn vị bán: dung tích, màu…): nhãn, tồn kho, khoảng giá, khoá dòng giỏ và thông báo
// lỗi giỏ / đặt hàng theo biến thể. Hợp đồng: plan backend `2026-11-29-bien-the-san-pham.md`, mục "Hợp đồng API".
import { getApiErrorInfo } from "./errors";
import type { Product, ProductVariant } from "../types/product";
import { isShownVariantTitle } from "./variantLabel";

// Nhãn phân loại ("Dung tích: 50ml"): hàm thuần ở lib/variantLabel (chạy được bằng node --test), xuất lại ở đây.
export {
    DEFAULT_VARIANT_LABEL,
    VARIANT_LABEL_OPTIONS,
    isShownVariantTitle,
    variantLabelInSentence,
    variantLabelOf,
    variantLine,
} from "./variantLabel";

export const getVariantLabel = (variant: ProductVariant) =>
    variant.variant_title ||
    [variant.option1, variant.option2, variant.option3].filter(Boolean).join(" · ") ||
    variant.sku ||
    "Phiên bản";

/**
 * Tồn kho còn bán được của biến thể: `stock_quantity` (backend mới), thiếu thì `inventory_quantity`; không có số nào thì
 * null (không biết).
 */
export function variantStock(variant: ProductVariant | null | undefined): number | null {
    if (!variant) return null;
    const raw = variant.stock_quantity ?? variant.inventory_quantity;
    if (raw === undefined || raw === null) return null;
    const numeric = Number(raw);
    return Number.isFinite(numeric) ? Math.max(0, Math.floor(numeric)) : null;
}

/**
 * Sản phẩm có bán theo biến thể không (backend mới đã gửi `default_variant_id` và có ít nhất một biến thể có mã). Sai
 * thì trang chi tiết giữ cách cũ: giá, tồn kho theo sản phẩm, biến thể chỉ đổi nhãn.
 */
export function sellsByVariant(product: Product): boolean {
    return Boolean(product.default_variant_id) && (product.variants || []).some((variant) => Boolean(variant.variant_id));
}

/** Thẻ sản phẩm có hiện "từ {price_min}" không: chỉ khi API gửi cả hai số và giá thấp nhất < giá cao nhất. */
export function getPriceRange(product: Pick<Product, "price_min" | "price_max">): { min: number; max: number } | null {
    const min = Number(product.price_min);
    const max = Number(product.price_max);
    if (!Number.isFinite(min) || !Number.isFinite(max) || min <= 0 || min >= max) return null;
    return { min, max };
}

/** Khoá một dòng giỏ: cùng sản phẩm, khác biến thể là hai dòng. */
export const cartLineKey = (productId: string, variantId?: string | null) => `${productId}::${variantId ?? ""}`;

const toId = (value: unknown): string | null =>
    value === undefined || value === null || value === "" ? null : String(value);

const toTitle = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value : null);

/**
 * Đọc biến thể của một dòng (giỏ, tóm tắt thanh toán, đơn). Hợp đồng chốt `selectedVariant` ở giỏ và
 * `variant_id` / `variant_title` / `variant_label` ở đơn; tóm tắt thanh toán chưa chốt tên nên nhận cả camelCase.
 * `variantLabel` null = hiện "Phân loại" (đơn cũ, sản phẩm chưa chọn nhãn).
 */
export function readLineVariant(raw: unknown): {
    variantId: string | null;
    variantTitle: string | null;
    variantLabel: string | null;
} {
    if (!raw || typeof raw !== "object") return { variantId: null, variantTitle: null, variantLabel: null };
    const line = raw as Record<string, unknown>;
    const selected =
        line.selectedVariant && typeof line.selectedVariant === "object"
            ? (line.selectedVariant as Record<string, unknown>)
            : {};
    return {
        variantId: toId(selected.variant_id ?? selected.variantId ?? line.variant_id ?? line.variantId),
        variantTitle: toTitle(
            selected.variant_title ?? selected.variantTitle ?? selected.title ?? line.variant_title ?? line.variantTitle,
        ),
        variantLabel:
            toTitle(selected.variant_label ?? selected.variantLabel ?? line.variant_label ?? line.variantLabel)?.trim() ??
            null,
    };
}

// ---------- Lỗi giỏ hàng / đặt hàng theo biến thể ----------

const VARIANT_ERROR_CODES = new Set([
    "VARIANT_REQUIRED",
    "VARIANT_INVALID",
    "OUT_OF_STOCK",
    "INSUFFICIENT_STOCK",
    "QUANTITY_EXCEEDS_STOCK",
]);

export const isVariantRequiredError = (error: unknown) => getApiErrorInfo(error).code === "VARIANT_REQUIRED";

/** Lỗi thuộc nhóm biến thể / tồn kho (cách sửa nằm ở giỏ hàng: chọn phân loại khác, giảm số lượng). */
export const isVariantOrStockError = (error: unknown) => VARIANT_ERROR_CODES.has(getApiErrorInfo(error).code);

const toCount = (value: unknown): number | null => {
    if (value === undefined || value === null || value === "") return null;
    const numeric = Number(value);
    return Number.isFinite(numeric) ? Math.max(0, Math.floor(numeric)) : null;
};

/** Tên của dòng bị lỗi (tra theo mã SP + biến thể trong giỏ / tóm tắt đang hiện). */
export type LineLookup = (
    productCode: string,
    variantId: string | null,
) => { name?: string; variantTitle?: string | null } | undefined;

/**
 * Thông báo tiếng Việt cho VARIANT_REQUIRED, VARIANT_INVALID và lỗi tồn kho (OUT_OF_STOCK của hợp đồng mới,
 * INSUFFICIENT_STOCK / QUANTITY_EXCEEDS_STOCK hiện có; details mang `productId` hoặc `productCode`, `variantId`,
 * `available`, `inCart`). Mã khác trả null để nơi gọi dùng thông báo sẵn có.
 */
export function getVariantErrorMessage(error: unknown, lookup?: LineLookup): string | null {
    const { code, details } = getApiErrorInfo(error);
    if (!VARIANT_ERROR_CODES.has(code)) return null;
    const productCode =
        typeof details.productId === "string"
            ? details.productId
            : typeof details.productCode === "string"
              ? details.productCode
              : "";
    const variantId = toId(details.variantId ?? details.variant_id);
    const found = productCode ? lookup?.(productCode, variantId) : undefined;
    const name = found?.name || (typeof details.name === "string" ? details.name : "");
    const variantTitle = found?.variantTitle || toTitle(details.variantTitle ?? details.variant_title);
    const shownTitle = isShownVariantTitle(variantTitle) ? variantTitle : null;
    const subject = name
        ? `"${name}"${shownTitle ? ` (phân loại ${shownTitle})` : ""}`
        : shownTitle
          ? `Phân loại ${shownTitle}`
          : "Sản phẩm";

    if (code === "VARIANT_REQUIRED") {
        return `${name ? `"${name}"` : "Sản phẩm này"} có nhiều phân loại. Bạn hãy mở trang sản phẩm và chọn phân loại (dung tích, màu…) trước khi thêm vào giỏ.`;
    }
    if (code === "VARIANT_INVALID") {
        return `Phân loại bạn chọn của ${name ? `"${name}"` : "sản phẩm"} không còn bán. Bạn hãy tải lại trang sản phẩm và chọn phân loại khác.`;
    }
    const available = toCount(details.available);
    const inCart = toCount(details.inCart);
    if (available === 0) {
        return `${subject} đã hết hàng. Bạn hãy chọn phân loại khác hoặc bỏ sản phẩm khỏi giỏ.`;
    }
    if (available !== null) {
        const inCartText = inCart ? ` (trong giỏ đã có ${inCart.toLocaleString("vi-VN")})` : "";
        return `${subject} chỉ còn ${available.toLocaleString("vi-VN")} sản phẩm${inCartText}. Bạn hãy giảm số lượng rồi thử lại.`;
    }
    return `${subject} không đủ hàng cho số lượng bạn chọn. Bạn hãy giảm số lượng hoặc chọn phân loại khác.`;
}
