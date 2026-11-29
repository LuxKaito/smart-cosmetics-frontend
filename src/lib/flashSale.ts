// Hàm thuần cho flash sale, dùng chung cho thẻ sản phẩm, khối trang chủ, trang chi tiết, giỏ hàng và thanh toán.
// Giá do máy chủ quyết; ở đây chỉ quyết định HIỂN THỊ: hết giờ theo đồng hồ đã chỉnh lệch thì về giá thường ngay,
// không chờ dữ liệu cache (trang chủ giữ sản phẩm tới 5 phút) được tải lại.
import { getApiErrorInfo } from "./errors";
import { getDiscountPercent, getOriginalPrice, getSalePrice } from "./pricing";
import { priceSourceVariantId } from "./variantSelection";
import type { FlashInfo, FlashSaleStatus } from "../types/flashSale";
import type { Product } from "../types/product";

// Thanh "Đã bán x/y", tồn kho của suất: phần thuần ở `flashProgress.ts` (chạy được bằng `node --test`).
export { FLASH_ALMOST_GONE_RATIO, flashStockOf, getFlashProgress, readStock } from "./flashProgress";

const FLASH_STATUSES: FlashSaleStatus[] = ["UPCOMING", "ACTIVE", "ENDED", "STOPPED"];


const toCount = (value: unknown) => {
    const numeric = Number(value);
    return Number.isFinite(numeric) && numeric > 0 ? Math.floor(numeric) : 0;
};

const toMoney = (value: unknown) => {
    const numeric = Number(value);
    return Number.isFinite(numeric) && numeric > 0 ? numeric : 0;
};

export const toTimeMs = (iso: string | null | undefined) => {
    const time = iso ? Date.parse(iso) : Number.NaN;
    return Number.isFinite(time) ? time : Number.NaN;
};

export const toFlashStatus = (value: unknown): FlashSaleStatus | null => {
    const status = String(value ?? "").trim().toUpperCase() as FlashSaleStatus;
    return FLASH_STATUSES.includes(status) ? status : null;
};

/** Chuẩn hoá `flash_sale` từ API (số có thể là chuỗi); thiếu mốc giờ hoặc giá thì coi như không có. */
export function normalizeFlashInfo(raw: unknown): FlashInfo | null {
    if (!raw || typeof raw !== "object") return null;
    const source = raw as Record<string, unknown>;
    const startsAt = String(source.starts_at ?? "");
    const endsAt = String(source.ends_at ?? "");
    const flashPrice = toMoney(source.flash_price);
    if (!flashPrice || !Number.isFinite(toTimeMs(endsAt))) return null;
    const quota = toCount(source.quota);
    const sold = toCount(source.sold);
    const remaining =
        source.remaining === undefined || source.remaining === null
            ? Math.max(0, quota - sold)
            : toCount(source.remaining);
    return {
        item_id: String(source.item_id ?? ""),
        sale_code: String(source.sale_code ?? ""),
        flash_price: flashPrice,
        regular_price: toMoney(source.regular_price),
        quota,
        sold,
        remaining,
        per_order_limit: toCount(source.per_order_limit),
        starts_at: startsAt,
        ends_at: endsAt,
        status: toFlashStatus(source.status) ?? "ACTIVE",
        variant_id:
            source.variant_id === undefined || source.variant_id === null || source.variant_id === ""
                ? null
                : String(source.variant_id),
        variant_title: typeof source.variant_title === "string" && source.variant_title.trim() ? source.variant_title : null,
        ...(source.variant_stock === undefined || source.variant_stock === null
            ? {}
            : { variant_stock: Math.max(0, Math.floor(Number(source.variant_stock) || 0)) }),
    };
}

/** Giá flash có hợp lệ để hiển thị không (quy tắc 8: phải nhỏ hơn giá thường hiện tại). */
const hasValidFlashPrice = (info: FlashInfo) =>
    info.flash_price > 0 && (!info.regular_price || info.flash_price < info.regular_price);

/**
 * Đợt của dòng đang chạy theo đồng hồ máy chủ `nowMs` (chưa xét còn suất). Dùng cho nhãn và dải flash: hết giờ là
 * bỏ, không chờ API.
 */
export function isFlashWindowOpen(info: FlashInfo | null | undefined, nowMs: number): info is FlashInfo {
    if (!info || info.status !== "ACTIVE") return false;
    const start = toTimeMs(info.starts_at);
    const end = toTimeMs(info.ends_at);
    if (!Number.isFinite(end) || end <= nowMs) return false;
    return !Number.isFinite(start) || start <= nowMs;
}

/** Dòng đang hưởng giá flash: đợt ACTIVE (đã kiểm giờ ở `windowOpen`), còn suất, giá flash hợp lệ. */
export const isFlashPriceLive = (info: FlashInfo | null | undefined, windowOpen: boolean): boolean =>
    Boolean(info && windowOpen && info.status === "ACTIVE" && info.remaining > 0 && hasValidFlashPrice(info));

/**
 * Suất gắn với một biến thể không phải biến thể làm nguồn giá: `sale_price` / `original_price` của sản phẩm là của biến
 * thể làm nguồn giá (mua được đầu tiên theo id, `priceSourceVariantId`; VD 50ml) nên không đem gạch cạnh giá flash của
 * biến thể khác (VD 15ml); chỉ so với giá thường của suất. Phản hồi không mang `variants` (API danh sách) thì so với
 * `default_variant_id` (backend gửi đúng biến thể làm nguồn giá), trừ khi giá sản phẩm đã là giá flash (backend chỉ phủ
 * giá sản phẩm khi suất gắn đúng biến thể làm nguồn giá).
 */
const isOtherVariantFlash = (product: Product, info: FlashInfo) => {
    if (!info.variant_id) return false;
    const source = priceSourceVariantId(product);
    if (source) return info.variant_id !== source;
    return Boolean(
        product.default_variant_id &&
            info.variant_id !== String(product.default_variant_id) &&
            getSalePrice(product) !== info.flash_price,
    );
};

export interface DisplayPricing {
    salePrice: number;
    originalPrice: number | null;
    discountPercent: number;
    /** Giá đang hiện là giá flash. */
    flashLive: boolean;
}

/**
 * Giá hiển thị của một sản phẩm. `windowOpen`: đợt còn trong khung giờ theo đồng hồ đã chỉnh lệch (useFlashWindow).
 * - Đang hưởng flash: giá flash, giá gạch = max(giá gốc, giá thường).
 * - Không hưởng mà `sale_price` vẫn là giá flash (dữ liệu cache từ lúc đợt còn chạy): về giá thường.
 */
export function resolveDisplayPricing(product: Product, windowOpen: boolean): DisplayPricing {
    const info = product.flash_sale ?? null;
    const salePrice = getSalePrice(product);
    const originalPrice = getOriginalPrice(product, salePrice);

    if (info && isFlashPriceLive(info, windowOpen)) {
        const struck = isOtherVariantFlash(product, info) ? info.regular_price : Math.max(originalPrice ?? 0, info.regular_price);
        const flashOriginal = struck > info.flash_price ? struck : null;
        return {
            salePrice: info.flash_price,
            originalPrice: flashOriginal,
            discountPercent: getDiscountPercent({}, info.flash_price, flashOriginal),
            flashLive: true,
        };
    }

    if (info && !isOtherVariantFlash(product, info) && info.regular_price > salePrice && salePrice === info.flash_price) {
        const regular = info.regular_price;
        const regularOriginal = originalPrice && originalPrice > regular ? originalPrice : null;
        return {
            salePrice: regular,
            originalPrice: regularOriginal,
            discountPercent: getDiscountPercent({}, regular, regularOriginal),
            flashLive: false,
        };
    }

    return {
        salePrice,
        originalPrice,
        discountPercent: getDiscountPercent(product, salePrice, originalPrice),
        flashLive: false,
    };
}

/**
 * Giá thẻ ở khối Flash Sale: lấy từ `flash_sale` (dòng UPCOMING mang giá thường ở `sale_price`). `unavailable`: suất
 * đã hết hoặc biến thể được gắn suất hết hàng — thẻ không quảng cáo giá flash mà hiện giá thường của biến thể đó.
 * `isFlash` cho biết giá trả về có phải giá flash không.
 */
export function resolveFlashCardPricing(product: Product, unavailable = false) {
    const info = product.flash_sale ?? null;
    const salePrice = getSalePrice(product);
    const originalPrice = getOriginalPrice(product, salePrice);
    if (!info || !hasValidFlashPrice(info)) {
        return {
            flashPrice: salePrice,
            struckPrice: originalPrice,
            discountPercent: getDiscountPercent(product, salePrice, originalPrice),
            isFlash: false,
        };
    }
    if (unavailable) {
        const regular = info.regular_price || salePrice;
        const regularOriginal =
            !isOtherVariantFlash(product, info) && originalPrice && originalPrice > regular ? originalPrice : null;
        return {
            flashPrice: regular,
            struckPrice: regularOriginal,
            discountPercent: getDiscountPercent({}, regular, regularOriginal),
            isFlash: false,
        };
    }
    const struck = isOtherVariantFlash(product, info)
        ? info.regular_price
        : Math.max(originalPrice ?? 0, info.regular_price, salePrice);
    const struckPrice = struck > info.flash_price ? struck : null;
    return {
        flashPrice: info.flash_price,
        struckPrice,
        discountPercent: getDiscountPercent({}, info.flash_price, struckPrice),
        isFlash: true,
    };
}

// ---------- Thời gian ----------

export interface DurationParts {
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
}

export function splitDuration(ms: number): DurationParts {
    const total = Math.max(0, Math.floor(ms / 1000));
    return {
        days: Math.floor(total / 86_400),
        hours: Math.floor((total % 86_400) / 3600),
        minutes: Math.floor((total % 3600) / 60),
        seconds: total % 60,
    };
}

export const pad2 = (value: number) => String(value).padStart(2, "0");

/** Nhãn đọc được cho trình đọc màn hình, làm tròn tới phút: "2 ngày 3 giờ 15 phút". */
export function describeDuration(ms: number): string {
    const { days, hours, minutes } = splitDuration(ms);
    const parts: string[] = [];
    if (days) parts.push(`${days} ngày`);
    if (hours) parts.push(`${hours} giờ`);
    if (minutes || !parts.length) parts.push(`${minutes || (ms > 0 ? 1 : 0)} phút`);
    return parts.join(" ");
}

const SHOP_TIME_ZONE = "Asia/Ho_Chi_Minh";

/** "20:00 29/11" theo giờ Việt Nam (mốc giờ của cửa hàng, không theo múi giờ máy khách). */
export function formatShopDateTime(iso: string | null | undefined): string {
    const time = toTimeMs(iso);
    if (!Number.isFinite(time)) return "";
    const parts = new Intl.DateTimeFormat("vi-VN", {
        timeZone: SHOP_TIME_ZONE,
        hour: "2-digit",
        minute: "2-digit",
        day: "2-digit",
        month: "2-digit",
        hour12: false,
    }).formatToParts(new Date(time));
    const pick = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "";
    return `${pick("hour")}:${pick("minute")} ${pick("day")}/${pick("month")}`;
}

// ---------- Giỏ hàng, thanh toán ----------

/**
 * Dòng giỏ / tóm tắt thanh toán có hưởng giá flash không. Hợp đồng chưa chốt tên trường của dòng nên nhận cả
 * `flash_sale === true`, `flashSale === true` và `flashSaleItemId` (ở dòng hoặc ở object sản phẩm lồng trong dòng).
 */
export function isFlashSaleLine(raw: unknown): boolean {
    if (!raw || typeof raw !== "object") return false;
    const line = raw as Record<string, unknown>;
    const nested = line.productId && typeof line.productId === "object" ? (line.productId as Record<string, unknown>) : null;
    const flagged = (source: Record<string, unknown> | null) =>
        Boolean(
            source &&
                (source.flash_sale === true ||
                    source.flashSale === true ||
                    (typeof source.flashSaleItemId === "string" && source.flashSaleItemId.trim()) ||
                    (typeof source.flashSaleItemId === "number" && Number.isFinite(source.flashSaleItemId)) ||
                    (typeof source.flash_sale_item_id === "string" && source.flash_sale_item_id.trim())),
        );
    return flagged(line) || flagged(nested);
}

/**
 * Thông báo cho hai mã lỗi đặt hàng của flash sale; mã khác trả null để nơi gọi dùng thông báo sẵn có.
 * `nameOf` tra tên sản phẩm theo `details.productCode` (dòng giỏ / tóm tắt đang hiện).
 */
export function getFlashSaleErrorMessage(
    error: unknown,
    nameOf?: (productCode: string) => string | undefined,
): string | null {
    const { code, details } = getApiErrorInfo(error);
    if (code !== "FLASH_SALE_LIMIT_EXCEEDED" && code !== "FLASH_SALE_UNAVAILABLE") return null;
    const productCode = typeof details.productCode === "string" ? details.productCode : "";
    const name = (productCode && nameOf?.(productCode)) || "";
    const subject = name ? `"${name}"` : "Sản phẩm flash sale";
    if (code === "FLASH_SALE_LIMIT_EXCEEDED") {
        const limit = toCount(details.limit);
        return limit
            ? `${subject} chỉ được mua tối đa ${limit} sản phẩm mỗi đơn với giá flash. Bạn hãy về giỏ hàng giảm số lượng rồi đặt hàng lại.`
            : `${subject} vượt giới hạn số lượng mỗi đơn của flash sale. Bạn hãy về giỏ hàng giảm số lượng rồi đặt hàng lại.`;
    }
    // Catalog nạp lại suất mỗi 15 giây nên tóm tắt tải lại ngay có thể chưa đổi giá: không hứa "đã về giá thường".
    return `${subject} vừa hết suất flash sale hoặc chương trình đã kết thúc nên không còn giá flash. Bạn hãy kiểm tra lại giá trong đơn rồi đặt hàng lại.`;
}
