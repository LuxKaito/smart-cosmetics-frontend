// Phần thuần của bảng phân loại trong form sản phẩm quản trị: dòng đang sửa, kiểm tra, dựng `variants[]` gửi lên, nạp lại
// dòng khi tồn kho vừa đổi (409 VARIANT_STOCK_CHANGED). Chỉ `import type` để chạy được bằng `node --test`.
// Hợp đồng: plan backend `2026-11-29-bien-the-san-pham.md` (mục "Admin sản phẩm").
import type { AdminProductVariantInput } from "../../../services/adminProductService";
import type { Product, ProductVariant } from "../../../types/product";

/** Giới hạn của DTO backend (`AdminProductVariantInputDto`, `PRODUCT_VARIANTS_MAX`). */
export const MAX_VARIANTS = 100;
const MAX_TITLE_LENGTH = 255;
const MAX_SKU_LENGTH = 80;
const MAX_IMAGE_URL_LENGTH = 1000;
/**
 * Tên lưu cho phân loại duy nhất khi admin để trống ô tên (sản phẩm chỉ có một loại). Trang khách ẩn tên này
 * (`isShownVariantTitle`), nên form cũng hiện ô trống thay cho chữ "Mặc định".
 */
export const DEFAULT_VARIANT_TITLE = "Mặc định";

const isDefaultTitle = (title: string) => title.trim().toLocaleLowerCase("vi") === DEFAULT_VARIANT_TITLE.toLocaleLowerCase("vi");

/** Một dòng của bảng; số giữ dạng chuỗi để ô nhập để trống được. */
export interface VariantRow {
    /** Khoá React của dòng (mã biến thể, hoặc khoá tạm cho dòng mới). */
    key: string;
    /** Mã biến thể đang có; thiếu = tạo mới khi lưu. */
    variantId?: string;
    title: string;
    sku: string;
    salePrice: string;
    originalPrice: string;
    stockQuantity: string;
    /**
     * Tồn kho lúc tải form (dòng đang có). Gửi lên làm `expectedStockQuantity`: ô tồn kho không sửa thì backend không
     * đụng tồn kho (kể cả khi vừa có đơn giữ hàng); ô đã sửa mà kho đã khác số này thì 409 VARIANT_STOCK_CHANGED.
     */
    loadedStock?: number;
    /** "Đang bán". Tắt: hàng tặng, tester, mã chưa giá — không bán, được để giá 0đ. */
    isSellable: boolean;
    imageUrl: string;
}

export type VariantField = "title" | "sku" | "salePrice" | "originalPrice" | "stockQuantity" | "imageUrl";
export type VariantRowErrors = Record<string, Partial<Record<VariantField, string>>>;

let draftCounter = 0;
const draftKey = () => `new-${Date.now().toString(36)}-${(draftCounter += 1)}`;

export const emptyVariantRow = (title = ""): VariantRow => ({
    key: draftKey(),
    title,
    sku: "",
    salePrice: "",
    originalPrice: "",
    stockQuantity: "0",
    isSellable: true,
    imageUrl: "",
});

/**
 * Sản phẩm (chi tiết quản trị) có bán theo biến thể không: biến thể có mã và `stock_quantity` (backend mới). Backend
 * cũ chỉ có `inventory_quantity` (số nạp, không phải tồn kho thật) thì form giữ cách cũ: giá và tồn kho theo sản phẩm.
 */
export function hasEditableVariants(product: Product | null | undefined): boolean {
    return (product?.variants ?? []).some(
        (variant) => Boolean(variant.variant_id) && variant.stock_quantity !== undefined && variant.stock_quantity !== null,
    );
}

const stockOf = (variant: ProductVariant): number => {
    const numeric = Number(variant.stock_quantity ?? variant.inventory_quantity ?? 0);
    return Number.isFinite(numeric) ? Math.max(0, Math.floor(numeric)) : 0;
};

/** Giá trong ô: dòng đang bán bỏ trống giá ≤ 0 (bắt nhập lại); dòng không bán giữ cả 0đ. */
const moneyText = (value: unknown, allowZero: boolean) => {
    const numeric = Number(value);
    return value === undefined || value === null || value === "" || !Number.isFinite(numeric) || numeric < 0 || (numeric === 0 && !allowZero)
        ? ""
        : String(numeric);
};

/**
 * Dòng của bảng từ chi tiết sản phẩm, theo thứ tự backend trả (id tăng dần; dòng đầu là biến thể mặc định). Sản phẩm chỉ
 * có một phân loại tên "Mặc định" thì ô tên để trống (lưu lại vẫn gửi "Mặc định", xem `toVariantPayload`).
 */
export function toVariantRows(product: Pick<Product, "variants">): VariantRow[] {
    const variants = (product.variants ?? []).filter((variant) => Boolean(variant.variant_id));
    const single = variants.length === 1;
    return variants
        .map((variant) => {
            const isSellable = variant.is_sellable !== false;
            const stock = stockOf(variant);
            return {
                key: String(variant.variant_id),
                variantId: String(variant.variant_id),
                title: single && isDefaultTitle(variant.variant_title || "") ? "" : variant.variant_title || "",
                sku: variant.sku || "",
                salePrice: moneyText(variant.sale_price, !isSellable),
                originalPrice: moneyText(variant.original_price, false),
                stockQuantity: String(stock),
                loadedStock: stock,
                isSellable,
                imageUrl: variant.image_url || "",
            };
        });
}

const toInt = (value: string) => (value.trim() === "" ? Number.NaN : Number(value));
const isWholeNumber = (value: number, min: number) => Number.isInteger(value) && value >= min;

/** Tổng tồn kho (chỉ đọc) = tổng các ô tồn kho hợp lệ. */
export const totalStock = (rows: VariantRow[]) =>
    rows.reduce((sum, row) => {
        const stock = toInt(row.stockQuantity);
        return isWholeNumber(stock, 0) ? sum + stock : sum;
    }, 0);

/**
 * Khoá so trùng tên: bỏ khoảng trắng hai đầu, gộp khoảng trắng giữa, chữ thường. Backend gộp khoảng trắng trước khi lưu
 * và database có chỉ mục duy nhất trên `lower(btrim(title))`, nên hai khoá bằng nhau thì backend cũng coi là trùng.
 */
export const variantTitleKey = (title: string) => title.normalize("NFC").replace(/\s+/g, " ").trim().toLocaleLowerCase("vi");

/**
 * Kiểm tra phía trình duyệt, khớp DTO backend: giá bán > 0 với dòng đang bán (dòng "Không bán" được 0), giá gốc trống
 * hoặc > giá bán, tồn kho ≥ 0, tên không trùng.
 */
export function validateVariantRows(rows: VariantRow[]): { form?: string; rows: VariantRowErrors } {
    const errors: VariantRowErrors = {};
    const form = !rows.length
        ? "Sản phẩm cần ít nhất một phân loại."
        : rows.length > MAX_VARIANTS
          ? `Một sản phẩm có tối đa ${MAX_VARIANTS} phân loại.`
          : undefined;
    const seen = new Set<string>();
    for (const row of rows) {
        const rowErrors: Partial<Record<VariantField, string>> = {};
        const title = row.title.trim();
        const titleKey = variantTitleKey(row.title);
        // Một phân loại duy nhất được để trống tên: lưu thành "Mặc định" (sản phẩm chỉ có một loại).
        if (!title && rows.length > 1) rowErrors.title = "Nhập tên phân loại (VD: 50ml).";
        else if (title.length > MAX_TITLE_LENGTH) rowErrors.title = `Tối đa ${MAX_TITLE_LENGTH} ký tự.`;
        else if (seen.has(titleKey)) rowErrors.title = "Trùng tên với phân loại khác.";
        if (title) seen.add(titleKey);

        if (row.sku.trim().length > MAX_SKU_LENGTH) rowErrors.sku = `Tối đa ${MAX_SKU_LENGTH} ký tự.`;

        const minPrice = row.isSellable ? 1 : 0;
        const salePrice = toInt(row.salePrice);
        if (!isWholeNumber(salePrice, minPrice)) {
            rowErrors.salePrice = row.isSellable
                ? "Giá bán là số nguyên lớn hơn 0."
                : "Giá bán là số nguyên từ 0 (phân loại không bán được để 0đ).";
        }

        if (row.originalPrice.trim()) {
            const originalPrice = toInt(row.originalPrice);
            if (!isWholeNumber(originalPrice, 1)) rowErrors.originalPrice = "Giá gốc là số nguyên lớn hơn 0.";
            else if (isWholeNumber(salePrice, minPrice) && originalPrice <= salePrice) {
                rowErrors.originalPrice = "Phải lớn hơn giá bán (bỏ trống nếu không giảm giá).";
            }
        }

        if (!isWholeNumber(toInt(row.stockQuantity), 0)) rowErrors.stockQuantity = "Tồn kho là số nguyên ≥ 0.";
        if (row.imageUrl.trim().length > MAX_IMAGE_URL_LENGTH) rowErrors.imageUrl = "Đường dẫn ảnh quá dài.";

        if (Object.keys(rowErrors).length) errors[row.key] = rowErrors;
    }
    return { form, rows: errors };
}

export const hasVariantErrors = (result: ReturnType<typeof validateVariantRows>) =>
    Boolean(result.form || Object.keys(result.rows).length);

/**
 * `variants[]` gửi lên. Mọi dòng đang có gửi `expectedStockQuantity` = tồn kho lúc tải form: backend chỉ ghi tồn kho
 * khi ô đã sửa (khác số này), và từ chối khi kho đã đổi trong lúc đó.
 */
export function toVariantPayload(rows: VariantRow[]): AdminProductVariantInput[] {
    return rows.map((row) => ({
        ...(row.variantId ? { variantId: row.variantId } : {}),
        title: row.title.trim() || (rows.length === 1 ? DEFAULT_VARIANT_TITLE : ""),
        sku: row.sku.trim() || null,
        salePrice: Number(row.salePrice),
        originalPrice: row.originalPrice.trim() ? Number(row.originalPrice) : null,
        stockQuantity: Number(row.stockQuantity),
        ...(row.variantId && row.loadedStock !== undefined ? { expectedStockQuantity: row.loadedStock } : {}),
        isSellable: row.isSellable,
        imageUrl: row.imageUrl.trim() || null,
    }));
}

/** Dòng làm nguồn giá cấp sản phẩm: phân loại đang bán đầu tiên, không có thì dòng đầu (như backend). */
export const priceSourceRow = (rows: VariantRow[]): VariantRow | undefined => rows.find((row) => row.isSellable) ?? rows[0];

export const stockChangedMessage = (title: string | undefined, current: number) =>
    `Tồn kho phân loại ${title || "này"} vừa thay đổi (hiện còn ${current.toLocaleString("vi-VN")}) — tải lại để sửa`;

/**
 * 409 VARIANT_STOCK_CHANGED { variantId, current }: nạp số hiện tại vào ô tồn kho và số "đã tải" của đúng dòng (lần lưu
 * sau so với số mới), kèm lỗi ở ô tồn kho để quản trị nhập lại. `title` undefined khi không tìm thấy dòng.
 */
export function applyStockChanged(
    rows: VariantRow[],
    variantId: string,
    current: number,
): { rows: VariantRow[]; title?: string; errors: VariantRowErrors } {
    const target = rows.find((row) => row.variantId === variantId);
    if (!target) return { rows, errors: {} };
    const stock = Math.max(0, Math.floor(current));
    return {
        rows: rows.map((row) => (row === target ? { ...row, stockQuantity: String(stock), loadedStock: stock } : row)),
        title: target.title.trim() || undefined,
        errors: { [target.key]: { stockQuantity: stockChangedMessage(target.title.trim(), stock) } },
    };
}
