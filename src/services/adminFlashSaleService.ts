import { apiRequest } from "../lib/apiClient";
import { toFlashStatus } from "../lib/flashSale";
import type {
    AdminFlashSaleDetail,
    AdminFlashSaleItem,
    AdminFlashSaleListResult,
    AdminFlashSalePayload,
    AdminFlashSaleQuery,
    AdminFlashSaleSummary,
} from "../types/flashSale";
import { cleanQuery, normalizePagination } from "./adminShared";

type RawRecord = Record<string, unknown>;

const asRecord = (value: unknown): RawRecord => (value && typeof value === "object" ? (value as RawRecord) : {});
const num = (...values: unknown[]) => {
    for (const value of values) {
        const numeric = Number(value);
        if (value !== undefined && value !== null && value !== "" && Number.isFinite(numeric)) return numeric;
    }
    return 0;
};
const str = (...values: unknown[]) => {
    for (const value of values) {
        if (typeof value === "string" && value.trim()) return value;
    }
    return "";
};

/** Mã biến thể (bigint) gửi dạng chuỗi hoặc số; trống thì null. */
const id = (...values: unknown[]): string | null => {
    for (const value of values) {
        if ((typeof value === "string" && value.trim()) || (typeof value === "number" && Number.isFinite(value))) {
            return String(value);
        }
    }
    return null;
};

const normalizeItem = (raw: unknown, index: number): AdminFlashSaleItem => {
    const item = asRecord(raw);
    return {
        product_code: str(item.product_code, item.productCode),
        name: str(item.name, item.product_name),
        image_url: str(item.image_url, item.imageUrl) || null,
        variant_id: id(item.variant_id, item.variantId),
        variant_title: str(item.variant_title, item.variantTitle) || null,
        variant_label: str(item.variant_label, item.variantLabel) || null,
        regular_price: num(item.regular_price, item.regularPrice),
        flash_price: num(item.flash_price, item.flashPrice),
        quota: num(item.quota),
        sold: num(item.sold),
        per_order_limit: num(item.per_order_limit, item.perOrderLimit),
        sort_order: num(item.sort_order, item.sortOrder, index),
        // Tồn kho của biến thể gắn suất (`variant_stock`); backend cũ không có thì form tự tra sản phẩm.
        ...(item.variant_stock !== undefined && item.variant_stock !== null
            ? { stock: num(item.variant_stock) }
            : {}),
    };
};

/**
 * Hợp đồng mới chốt "danh sách kèm số dòng, tổng suất, đã bán" mà chưa chốt tên trường: nhận cả snake_case lẫn
 * camelCase, thiếu thì tính từ `items` nếu có.
 */
const normalizeSummary = (raw: unknown): AdminFlashSaleSummary => {
    const sale = asRecord(raw);
    const items = Array.isArray(sale.items) ? sale.items.map(normalizeItem) : [];
    const isActive = sale.is_active ?? sale.isActive;
    return {
        code: str(sale.code),
        name: str(sale.name),
        status: toFlashStatus(sale.status) ?? (isActive === false ? "STOPPED" : "UPCOMING"),
        starts_at: str(sale.starts_at, sale.startsAt),
        ends_at: str(sale.ends_at, sale.endsAt),
        is_active: isActive !== false,
        item_count: num(sale.item_count, sale.itemCount, sale.items_count, sale.itemsCount, items.length),
        total_quota: num(
            sale.total_quota,
            sale.totalQuota,
            items.reduce((sum, item) => sum + item.quota, 0),
        ),
        total_sold: num(
            sale.total_sold,
            sale.totalSold,
            sale.sold,
            items.reduce((sum, item) => sum + item.sold, 0),
        ),
    };
};

const normalizeDetail = (raw: unknown): AdminFlashSaleDetail => {
    const sale = asRecord(raw);
    const items = (Array.isArray(sale.items) ? sale.items : [])
        .map(normalizeItem)
        .sort((a, b) => a.sort_order - b.sort_order);
    return { ...normalizeSummary(sale), items };
};

/** BFF bọc đợt trong `flash_sale` / `flashSale` như các API khác (`{ voucher }`, `{ product }`); không bọc cũng nhận. */
const unwrapSale = (data: unknown) => {
    const record = asRecord(data);
    return record.flash_sale ?? record.flashSale ?? record.sale ?? data;
};

export const ADMIN_FLASH_SALES_QUERY_KEY = ["admin-flash-sales"] as const;

export const adminFlashSaleService = {
    async list(query: AdminFlashSaleQuery = {}): Promise<AdminFlashSaleListResult> {
        const data = await apiRequest<unknown>({
            url: "/admin/flash-sales",
            params: cleanQuery(query),
        });
        const record = asRecord(data);
        const rawItems = Array.isArray(data)
            ? data
            : Array.isArray(record.items)
              ? record.items
              : Array.isArray(record.flash_sales)
                ? record.flash_sales
                : Array.isArray(record.flashSales)
                  ? record.flashSales
                  : [];
        return {
            items: rawItems.map(normalizeSummary),
            pagination: normalizePagination(
                record.pagination as Parameters<typeof normalizePagination>[0],
            ),
        };
    },
    async get(code: string): Promise<AdminFlashSaleDetail> {
        const data = await apiRequest<unknown>({ url: `/admin/flash-sales/${encodeURIComponent(code)}` });
        return normalizeDetail(unwrapSale(data));
    },
    async create(payload: AdminFlashSalePayload): Promise<AdminFlashSaleDetail> {
        const data = await apiRequest<unknown>({ url: "/admin/flash-sales", method: "POST", data: payload });
        return normalizeDetail(unwrapSale(data));
    },
    async update(code: string, payload: AdminFlashSalePayload): Promise<AdminFlashSaleDetail> {
        const data = await apiRequest<unknown>({
            url: `/admin/flash-sales/${encodeURIComponent(code)}`,
            method: "PUT",
            data: payload,
        });
        return normalizeDetail(unwrapSale(data));
    },
    stop(code: string) {
        return apiRequest<unknown>({ url: `/admin/flash-sales/${encodeURIComponent(code)}/stop`, method: "POST" });
    },
    remove(code: string) {
        return apiRequest<unknown>({ url: `/admin/flash-sales/${encodeURIComponent(code)}`, method: "DELETE" });
    },
};
