import type { Pagination } from "./api";
import type { Product } from "./product";

/**
 * Trạng thái suy ra của một đợt (backend tính, không lưu): UPCOMING chưa tới giờ, ACTIVE đang chạy, ENDED đã qua
 * `ends_at`, STOPPED quản trị đã dừng sớm.
 */
export type FlashSaleStatus = "UPCOMING" | "ACTIVE" | "ENDED" | "STOPPED";

/**
 * `flash_sale` gắn vào sản phẩm (`GET /products`, `GET /products/:id` khi sản phẩm thuộc đợt ACTIVE; ngược lại null)
 * và vào từng dòng của `GET /flash-sales/current`. Thời điểm là ISO UTC; số tiền là đồng.
 */
export interface FlashInfo {
    item_id: string;
    sale_code: string;
    flash_price: number;
    /** Giá bán thường hiện tại (trước khi phủ giá flash). */
    regular_price: number;
    quota: number;
    sold: number;
    remaining: number;
    per_order_limit: number;
    starts_at: string;
    ends_at: string;
    status: FlashSaleStatus;
}

/** Đợt trả về ở `GET /flash-sales/current`: ACTIVE kết thúc sớm nhất, không có thì UPCOMING gần nhất trong 7 ngày. */
export interface CurrentFlashSale {
    code: string;
    name: string;
    status: Extract<FlashSaleStatus, "ACTIVE" | "UPCOMING">;
    starts_at: string;
    ends_at: string;
    /** Theo `sort_order`, gồm cả dòng hết suất (`flash_sale.remaining` = 0). */
    items: Product[];
}

/** Kết quả đã chuẩn hoá của `GET /flash-sales/current` kèm độ lệch đồng hồ đo được lúc gọi. */
export interface CurrentFlashSaleResult {
    serverTime: string;
    /** Giờ máy chủ − giờ máy khách (ms), đã trừ nửa thời gian đi về của request. */
    offsetMs: number;
    sale: CurrentFlashSale | null;
}

// ---------- Quản trị ----------

/** Một dòng ở danh sách `GET /admin/flash-sales`. */
export interface AdminFlashSaleSummary {
    code: string;
    name: string;
    status: FlashSaleStatus;
    starts_at: string;
    ends_at: string;
    is_active: boolean;
    item_count: number;
    total_quota: number;
    total_sold: number;
}

/** Một sản phẩm của đợt ở `GET /admin/flash-sales/:code`. */
export interface AdminFlashSaleItem {
    product_code: string;
    name: string;
    image_url: string | null;
    regular_price: number;
    flash_price: number;
    quota: number;
    sold: number;
    per_order_limit: number;
    sort_order: number;
    /** Tồn kho còn bán được của sản phẩm, nếu máy chủ trả kèm (hiện chưa có: form tự tra `GET /admin/products/:id`). */
    stock?: number;
}

export interface AdminFlashSaleDetail extends AdminFlashSaleSummary {
    items: AdminFlashSaleItem[];
}

export interface AdminFlashSaleListResult {
    items: AdminFlashSaleSummary[];
    pagination: Pagination;
}

export interface AdminFlashSaleQuery {
    status?: FlashSaleStatus;
    page?: number;
    limit?: number;
}

/** Thân `POST /admin/flash-sales` và `PUT /admin/flash-sales/:code`; thời điểm gửi dạng ISO. */
export interface AdminFlashSalePayload {
    name: string;
    starts_at: string;
    ends_at: string;
    items: Array<{
        product_code: string;
        flash_price: number;
        quota: number;
        per_order_limit: number;
    }>;
}
