// Chuyển đổi giờ, kiểm tra dữ liệu và đổi mã lỗi cho form flash sale quản trị. Quy tắc kiểm tra bám đúng plan
// (1: khung giờ, 2: giá / suất / giới hạn, 7: sửa đợt, 8: giá flash < giá thường hiện tại) và luật tồn kho của catalog
// (suất còn lại không vượt tồn kho); máy chủ vẫn kiểm lại.
import { getApiErrorInfo, getErrorMessage } from "../../../lib/errors";
import { readStock } from "../../../lib/flashSale";
import { getVariantLabel, variantStock } from "../../../lib/variants";
import type { AdminFlashSaleDetail, AdminFlashSalePayload, FlashSaleStatus } from "../../../types/flashSale";
import type { Product, ProductVariant } from "../../../types/product";

/** Giờ cửa hàng là Asia/Ho_Chi_Minh (UTC+7, không đổi giờ mùa hè), không theo múi giờ máy của quản trị viên. */
const SHOP_OFFSET_MS = 7 * 3600_000;
export const MAX_WINDOW_MS = 7 * 24 * 3600_000;
export const MAX_QUOTA = 10_000;
export const DEFAULT_PER_ORDER_LIMIT = 2;
export const DEFAULT_QUOTA = 50;
/** Giới hạn của DTO backend (`FLASH_SALE_ITEMS_MAX`, tên tối đa 160 ký tự). */
export const MAX_ITEMS = 100;
export const MAX_NAME_LENGTH = 160;

/** ISO → giá trị ô datetime-local theo giờ Việt Nam ("2026-11-29T20:00"). */
export function isoToShopInput(iso: string | null | undefined): string {
    const time = iso ? Date.parse(iso) : Number.NaN;
    if (!Number.isFinite(time)) return "";
    return new Date(time + SHOP_OFFSET_MS).toISOString().slice(0, 16);
}

/** Giá trị ô datetime-local (giờ Việt Nam) → mốc ms; sai định dạng trả NaN. */
export function shopInputToMs(value: string): number {
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return Number.NaN;
    return Date.parse(`${value}:00+07:00`);
}

/** "29/11/2026 20:00" theo giờ Việt Nam. */
export function formatShopDateTimeFull(iso: string | null | undefined): string {
    const time = iso ? Date.parse(iso) : Number.NaN;
    if (!Number.isFinite(time)) return "--";
    return new Intl.DateTimeFormat("vi-VN", {
        timeZone: "Asia/Ho_Chi_Minh",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
    }).format(new Date(time));
}

export const formatMoney = (value?: number | null) => `${Number(value || 0).toLocaleString("vi-VN")}đ`;

export const percentOff = (regular: number, flash: number) =>
    regular > 0 && flash > 0 && flash < regular ? Math.round(((regular - flash) / regular) * 100) : 0;

export const STATUS_LABELS: Record<FlashSaleStatus, string> = {
    UPCOMING: "Sắp diễn ra",
    ACTIVE: "Đang diễn ra",
    ENDED: "Đã kết thúc",
    STOPPED: "Đã dừng",
};

export const STATUS_TONES: Record<FlashSaleStatus, "blue" | "green" | "gray" | "orange"> = {
    UPCOMING: "blue",
    ACTIVE: "green",
    ENDED: "gray",
    STOPPED: "orange",
};

/** Một dòng sản phẩm đang sửa trong form; số giữ dạng chuỗi để ô nhập để trống được. */
export interface FlashSaleFormRow {
    product_code: string;
    name: string;
    image_url: string | null;
    /** Biến thể được gắn suất; null = chưa biết (dòng mới chờ tra sản phẩm) thì máy chủ dùng biến thể mặc định. */
    variant_id: string | null;
    variant_title: string | null;
    /** Nhãn phân loại của sản phẩm ("Dung tích"); null / thiếu = "Phân loại". */
    variant_label?: string | null;
    /** Biến thể đã lưu (null với dòng mới): đổi biến thể thì catalog kiểm tồn kho lại như dòng mới. */
    saved_variant_id: string | null;
    /** Giá bán thường của biến thể được gắn suất (giá flash phải thấp hơn). */
    regular_price: number;
    flash_price: string;
    quota: string;
    per_order_limit: string;
    /** Số suất đã bán (0 với dòng mới). */
    sold: number;
    /** Dòng đã lưu trong đợt (đợt ACTIVE thì không đổi được giá flash của dòng này). */
    existing: boolean;
    /** Số suất đã lưu (0 với dòng mới): catalog chỉ kiểm tồn kho cho dòng mới hoặc dòng tăng suất. */
    saved_quota: number;
    /** Tồn kho còn bán được; null = chưa biết (dòng đã lưu đang chờ tra sản phẩm) thì bỏ qua kiểm tồn kho. */
    stock: number | null;
}

export interface FlashSaleFormValues {
    name: string;
    startsAt: string;
    endsAt: string;
    rows: FlashSaleFormRow[];
}

export interface FlashSaleFormErrors {
    name?: string;
    startsAt?: string;
    endsAt?: string;
    items?: string;
    rows: Record<string, Partial<Record<"flash_price" | "quota" | "per_order_limit" | "product", string>>>;
}

export const toFormValues = (detail: AdminFlashSaleDetail | null): FlashSaleFormValues => ({
    name: detail?.name ?? "",
    startsAt: isoToShopInput(detail?.starts_at),
    endsAt: isoToShopInput(detail?.ends_at),
    rows: (detail?.items ?? []).map((item) => ({
        product_code: item.product_code,
        name: item.name,
        image_url: item.image_url,
        variant_id: item.variant_id,
        variant_title: item.variant_title,
        variant_label: item.variant_label ?? null,
        saved_variant_id: item.variant_id,
        regular_price: item.regular_price,
        flash_price: String(item.flash_price || ""),
        quota: String(item.quota || ""),
        per_order_limit: String(item.per_order_limit || ""),
        sold: item.sold,
        existing: true,
        saved_quota: item.quota,
        stock: readStock(item.stock),
    })),
});

/**
 * Dòng có phải kiểm tồn kho không, khớp catalog (`checkProducts` khi sửa): chỉ dòng mới hoặc dòng tăng suất. Đợt đang
 * chạy mà kho giảm (bán kênh khác) thì vẫn sửa tên, giờ kết thúc được; phần suất vượt kho tự hết khi giữ hàng không đủ.
 */
export const isStockChecked = (row: FlashSaleFormRow, quota: number) =>
    !row.existing || quota > row.saved_quota || (row.variant_id ?? null) !== (row.saved_variant_id ?? null);

/**
 * Biến thể của sản phẩm (tra `GET /admin/products/:id`) khi backend đã bán theo biến thể (biến thể có `stock_quantity`);
 * backend cũ trả rỗng thì form giữ cách cũ: giá và tồn kho theo sản phẩm, không có ô chọn biến thể.
 */
export function sellableVariants(product: Product | undefined): ProductVariant[] {
    const variants = (product?.variants ?? []).filter((variant) => Boolean(variant.variant_id));
    return variants.some((variant) => variant.stock_quantity !== undefined && variant.stock_quantity !== null)
        ? variants
        : [];
}

/** Biến thể mặc định của sản phẩm: `default_variant_id`, không có thì biến thể đầu (theo id). */
const defaultVariantOf = (product: Product | undefined, variants: ProductVariant[]) =>
    variants.find((variant) => variant.variant_id === String(product?.default_variant_id ?? "")) ?? variants[0];

/**
 * Ghép dữ liệu biến thể vừa tra vào dòng: biến thể đang chọn (thiếu thì mặc định), giá thường và tồn kho của nó.
 * Không có dữ liệu biến thể thì trả nguyên dòng (tồn kho sản phẩm vừa tra lấp chỗ trống như trước).
 */
export function applyVariantData(row: FlashSaleFormRow, product: Product | undefined): FlashSaleFormRow {
    const variants = sellableVariants(product);
    if (!variants.length) {
        const stock = row.stock ?? readStock(product?.stock);
        return stock === row.stock ? row : { ...row, stock };
    }
    const variant = variants.find((item) => item.variant_id === row.variant_id) ?? defaultVariantOf(product, variants);
    return {
        ...row,
        variant_id: variant.variant_id ?? row.variant_id,
        variant_title: variant.variant_title || getVariantLabel(variant),
        variant_label: product?.variant_label ?? row.variant_label ?? null,
        regular_price: Number(variant.sale_price || 0) || row.regular_price,
        stock: variantStock(variant),
    };
}

export const quotaExceedsStockMessage = (stock: number) =>
    stock > 0 ? `Suất vượt tồn kho (còn ${stock.toLocaleString("vi-VN")} sản phẩm).` : "Sản phẩm đã hết hàng, hãy bỏ khỏi đợt hoặc nhập thêm hàng.";

/** Đợt ACTIVE: giá flash của dòng đã lưu bị khoá (quy tắc 7: muốn đổi giá thì dừng đợt rồi tạo đợt mới). */
export const isFlashPriceLocked = (row: FlashSaleFormRow, status: FlashSaleStatus | null) =>
    status === "ACTIVE" && row.existing;

const isPositiveInteger = (value: number) => Number.isInteger(value) && value > 0;

/**
 * Kiểm tra phía trình duyệt. `status`: trạng thái đợt khi sửa (null khi tạo). Đợt ACTIVE không đổi được giá flash
 * (ô đã khoá) nên không kiểm giá flash so với giá thường mới của dòng cũ: máy chủ quyết.
 */
export function validateFlashSaleForm(
    values: FlashSaleFormValues,
    status: FlashSaleStatus | null,
    nowMs = Date.now(),
): FlashSaleFormErrors {
    const errors: FlashSaleFormErrors = { rows: {} };
    const name = values.name.trim();
    if (!name) errors.name = "Nhập tên đợt.";
    else if (name.length > MAX_NAME_LENGTH) errors.name = `Tên đợt tối đa ${MAX_NAME_LENGTH} ký tự.`;

    const start = shopInputToMs(values.startsAt);
    const end = shopInputToMs(values.endsAt);
    if (!Number.isFinite(start)) errors.startsAt = "Chọn giờ bắt đầu.";
    if (!Number.isFinite(end)) errors.endsAt = "Chọn giờ kết thúc.";
    if (Number.isFinite(start) && Number.isFinite(end)) {
        if (end <= start) errors.endsAt = "Giờ kết thúc phải sau giờ bắt đầu.";
        else if (end - start > MAX_WINDOW_MS) errors.endsAt = "Một đợt dài tối đa 7 ngày.";
        else if (end <= nowMs && status !== "ENDED" && status !== "STOPPED") {
            errors.endsAt = "Giờ kết thúc phải ở tương lai.";
        }
    }

    if (!values.rows.length) errors.items = "Chọn ít nhất một sản phẩm.";
    else if (values.rows.length > MAX_ITEMS) errors.items = `Một đợt có tối đa ${MAX_ITEMS} sản phẩm.`;
    for (const row of values.rows) {
        const rowErrors: FlashSaleFormErrors["rows"][string] = {};
        const flashPrice = Number(row.flash_price);
        const quota = Number(row.quota);
        const limit = Number(row.per_order_limit);

        if (!row.flash_price.trim() || !isPositiveInteger(flashPrice)) {
            rowErrors.flash_price = "Giá flash phải là số nguyên lớn hơn 0.";
        } else if (!isFlashPriceLocked(row, status) && row.regular_price > 0 && flashPrice >= row.regular_price) {
            rowErrors.flash_price = `Phải nhỏ hơn giá thường ${formatMoney(row.regular_price)}.`;
        }

        if (!row.quota.trim() || !isPositiveInteger(quota) || quota > MAX_QUOTA) {
            rowErrors.quota = `Số suất từ 1 đến ${MAX_QUOTA.toLocaleString("vi-VN")}.`;
        } else if (quota < row.sold) {
            rowErrors.quota = `Đã bán ${row.sold} suất, không hạ thấp hơn.`;
        } else if (row.stock !== null && isStockChecked(row, quota) && quota - row.sold > row.stock) {
            // Suất còn lại (trừ số đã bán) phải có hàng thật trong kho, giống FLASH_SALE_QUOTA_EXCEEDS_STOCK của catalog.
            rowErrors.quota = quotaExceedsStockMessage(row.stock);
        }

        if (!row.per_order_limit.trim() || !isPositiveInteger(limit) || limit > MAX_QUOTA) {
            rowErrors.per_order_limit = "Giới hạn mỗi đơn ít nhất là 1.";
        } else if (isPositiveInteger(quota) && limit > quota) {
            rowErrors.per_order_limit = "Không vượt quá số suất.";
        }

        if (Object.keys(rowErrors).length) errors.rows[row.product_code] = rowErrors;
    }
    return errors;
}

export const hasFormErrors = (errors: FlashSaleFormErrors) =>
    Boolean(errors.name || errors.startsAt || errors.endsAt || errors.items || Object.keys(errors.rows).length);

export function toPayload(values: FlashSaleFormValues): AdminFlashSalePayload {
    return {
        name: values.name.trim(),
        starts_at: new Date(shopInputToMs(values.startsAt)).toISOString(),
        ends_at: new Date(shopInputToMs(values.endsAt)).toISOString(),
        items: values.rows.map((row) => ({
            product_code: row.product_code,
            // Bỏ trống = biến thể mặc định (backend cũ không biết trường này và bỏ qua).
            ...(row.variant_id ? { variantId: row.variant_id } : {}),
            flash_price: Number(row.flash_price),
            quota: Number(row.quota),
            per_order_limit: Number(row.per_order_limit),
        })),
    };
}

/**
 * Lỗi máy chủ → thông báo tiếng Việt. Lỗi gắn với một sản phẩm (`details.productCode`) trả kèm mã sản phẩm để form
 * báo đỏ đúng dòng; `regularPrice` (giá thường hiện tại) để cập nhật giá thường đang hiện của dòng, `stock` (tồn kho
 * hiện tại) để cập nhật tồn kho đang hiện.
 */
export function mapFlashSaleError(error: unknown): {
    message: string;
    productCode?: string;
    field?: "flash_price" | "quota" | "product";
    regularPrice?: number;
    stock?: number;
    /** Thông báo ngắn đặt dưới ô của dòng (mặc định dùng `message`). */
    rowMessage?: string;
} {
    const { code, details } = getApiErrorInfo(error);
    const productCode = typeof details.productCode === "string" ? details.productCode : undefined;
    switch (code) {
        case "FLASH_SALE_NOT_FOUND":
            return { message: "Không tìm thấy đợt flash sale (có thể đã bị xoá). Hãy tải lại danh sách." };
        case "FLASH_SALE_INVALID_WINDOW": {
            const reason = String(details.reason ?? "");
            const message =
                reason === "TOO_LONG"
                    ? `Một đợt dài tối đa ${Number(details.maxDays) || 7} ngày.`
                    : reason === "ALREADY_ENDED"
                      ? "Giờ kết thúc đã qua, hãy chọn giờ kết thúc ở tương lai."
                      : reason === "STARTS_AFTER_ENDS"
                        ? "Giờ bắt đầu phải trước giờ kết thúc."
                        : "Khung giờ không hợp lệ: giờ bắt đầu phải trước giờ kết thúc, dài tối đa 7 ngày và chưa kết thúc.";
            return { message };
        }
        case "FLASH_SALE_OVERLAP": {
            const saleCode = typeof details.saleCode === "string" ? details.saleCode : "";
            return {
                message: `Sản phẩm ${productCode ?? ""} đã thuộc đợt ${saleCode || "khác"} có khung giờ chồng lên. Mỗi sản phẩm chỉ ở một đợt trong cùng thời gian.`.replace(/\s+/g, " "),
                productCode,
                field: "product",
            };
        }
        case "FLASH_SALE_PRICE_INVALID": {
            const regularPrice = Number(details.regularPrice);
            const hasRegular = Number.isFinite(regularPrice) && regularPrice > 0;
            return {
                message: hasRegular
                    ? `Giá flash của ${productCode ?? "sản phẩm"} phải lớn hơn 0 và nhỏ hơn giá thường hiện tại ${formatMoney(regularPrice)}.`
                    : `Giá flash của ${productCode ?? "sản phẩm"} phải lớn hơn 0 và nhỏ hơn giá bán thường hiện tại.`,
                productCode,
                field: "flash_price",
                regularPrice: hasRegular ? regularPrice : undefined,
            };
        }
        case "FLASH_SALE_QUOTA_EXCEEDS_STOCK": {
            // details: { productCode, stock, remaining } — stock 0 nghĩa là sản phẩm đã hết hàng.
            const stock = readStock(details.stock);
            const product = productCode ?? "sản phẩm";
            return {
                message:
                    stock === null
                        ? `Số suất còn lại của ${product} vượt tồn kho hiện tại.`
                        : stock > 0
                          ? `Số suất còn lại của ${product} vượt tồn kho (còn ${stock.toLocaleString("vi-VN")} sản phẩm).`
                          : `${product} đã hết hàng nên không đưa vào flash sale được. Hãy bỏ khỏi đợt hoặc nhập thêm hàng.`,
                rowMessage: stock === null ? "Suất vượt tồn kho." : quotaExceedsStockMessage(stock),
                productCode,
                field: "quota",
                stock: stock ?? undefined,
            };
        }
        case "FLASH_SALE_LOCKED": {
            // `details.reason` của catalog: SALE_CLOSED, ITEM_HAS_SALES, QUOTA_BELOW_SOLD, PRICE_LOCKED, HAS_SALES.
            const reason = String(details.reason ?? "");
            const sold = Number(details.sold);
            const soldText = Number.isFinite(sold) && sold > 0 ? ` (đã bán ${sold})` : "";
            const product = productCode ?? "sản phẩm";
            if (reason === "SALE_CLOSED") {
                return { message: "Đợt đã kết thúc hoặc đã dừng nên không sửa được nữa. Hãy tạo đợt mới." };
            }
            if (reason === "ITEM_HAS_SALES") {
                return { message: `Không bỏ được ${product} khỏi đợt vì đã bán suất${soldText}.`, productCode, field: "product" };
            }
            if (reason === "QUOTA_BELOW_SOLD") {
                return { message: `Số suất của ${product} không được thấp hơn số đã bán${soldText}.`, productCode, field: "quota" };
            }
            if (reason === "PRICE_LOCKED") {
                return {
                    message: `Đợt đang chạy nên không đổi được giá flash của ${product}. Muốn đổi giá, hãy dừng đợt rồi tạo đợt mới.`,
                    productCode,
                    field: "flash_price",
                };
            }
            if (reason === "HAS_SALES") {
                return { message: `Đợt đã bán suất${soldText} nên không xoá được. Hãy dùng "Dừng ngay".` };
            }
            return {
                message:
                    'Đợt đang chạy, đã kết thúc hoặc đã bán suất nên không đổi được phần này. Hãy dùng "Dừng ngay" rồi tạo đợt mới.',
            };
        }
        case "VALIDATION_ERROR":
            if (productCode) {
                const reason = typeof details.reason === "string" ? details.reason : "";
                return {
                    message: reason || `Dữ liệu của ${productCode} chưa hợp lệ (giá flash, số suất, giới hạn mỗi đơn).`,
                    productCode,
                    field: String(details.field ?? "").endsWith("quota") ? "quota" : "product",
                };
            }
            return { message: getErrorMessage(error, "Dữ liệu chưa hợp lệ, hãy kiểm tra lại các ô.") };
        case "VARIANT_INVALID":
        case "VARIANT_REQUIRED":
            return {
                message: `Phân loại đã chọn của ${productCode ?? "sản phẩm"} không còn bán hoặc không thuộc sản phẩm. Hãy chọn lại phân loại.`,
                productCode,
                field: "product",
            };
        case "PRODUCT_NOT_FOUND":
        case "PRODUCT_INACTIVE":
            return { message: `Sản phẩm ${productCode ?? ""} không còn bán, hãy bỏ khỏi đợt.`.replace(/\s+/g, " "), productCode, field: "product" };
        default:
            return { message: getErrorMessage(error, "Không lưu được đợt flash sale.") };
    }
}
