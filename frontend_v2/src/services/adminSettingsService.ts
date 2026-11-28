import { apiRequest } from "../lib/apiClient";
import { ApiError } from "../lib/errors";
import type { PaymentSettings, ShopSettings, ShopSettingsUpdate } from "../types/settings";
import { normalizeBooking, normalizeShipping, normalizeShopInfo } from "./shopService";

// Trang Cài đặt của admin: GET/PUT /admin/settings (quyền settings.manage).

type RawRecord = Record<string, unknown>;

const isRecord = (value: unknown): value is RawRecord =>
    Boolean(value) && typeof value === "object" && !Array.isArray(value);

const normalizePayment = (raw: unknown): PaymentSettings => {
    const value = isRecord(raw) ? raw : {};
    const holdMinutes = Number(value.holdMinutes);
    return { holdMinutes: Number.isFinite(holdMinutes) ? holdMinutes : 0 };
};

// BFF trả thẳng ShopSettingsDto trong `data`; nhận thêm dạng `{ settings }` cho chắc.
const normalizeSettings = (raw: unknown): ShopSettings => {
    const value = isRecord(raw) && isRecord(raw.settings) ? raw.settings : isRecord(raw) ? raw : {};
    return {
        shop: normalizeShopInfo(value.shop),
        shipping: normalizeShipping(value.shipping),
        payment: normalizePayment(value.payment),
        booking: normalizeBooking(value.booking),
        updatedAt: typeof value.updatedAt === "string" ? value.updatedAt : "",
        updatedBy: typeof value.updatedBy === "string" && value.updatedBy ? value.updatedBy : null,
    };
};

export const SETTINGS_GROUPS = ["shop", "shipping", "payment", "booking"] as const;
export type SettingsGroup = (typeof SETTINGS_GROUPS)[number];

/** Lỗi gắn với một trường, `path` dạng "booking.close". */
export interface SettingsFieldError {
    path: `${SettingsGroup}.${string}`;
    message: string;
}

const GROUP_PATH = /^(shop|shipping|payment|booking)\.([A-Za-z]+)(?:\s+|:\s*|$)([\s\S]*)$/;

/**
 * Đọc lỗi kiểm tra (400) của PUT /admin/settings thành lỗi theo trường. BFF trả `data.details`:
 * - ValidationPipe: mảng chuỗi có tiền tố nhóm, ví dụ "shipping.innerHcmFee must not be greater than 10000000";
 * - catalog: mảng `{ field|path|property, message }` hoặc object `{ "booking.close": "..." }`.
 * `isField` cho biết "nhóm.trường" có trên form không; dòng không gắn được vào trường nào trả về `others`
 * để form hiện chung (ví dụ "shop.Email không hợp lệ": thông báo tự đặt của ValidationPipe mất tên trường).
 */
export function extractSettingsErrors(
    error: unknown,
    isField: (path: string) => boolean,
): {
    fields: SettingsFieldError[];
    others: string[];
} {
    const fields: SettingsFieldError[] = [];
    const others: string[] = [];
    if (!(error instanceof ApiError) || error.status !== 400) return { fields, others };

    const body = isRecord(error.data) ? error.data : {};
    const details = isRecord(body.data) ? body.data.details : undefined;

    // `path` có thể là "nhóm.trường" riêng (catalog) hoặc nằm ở đầu chuỗi thông báo (ValidationPipe).
    const push = (path: string, message: string) => {
        const match = GROUP_PATH.exec(path.trim());
        const fieldPath = match ? `${match[1]}.${match[2]}` : "";
        const fieldMessage = (message || match?.[3] || "").trim();
        if (match && fieldMessage && isField(fieldPath)) {
            fields.push({ path: fieldPath as SettingsFieldError["path"], message: fieldMessage });
            return;
        }
        const fallback = message ? message.trim() : path.replace(/^(shop|shipping|payment|booking)\./, "").trim();
        if (fallback) others.push(fallback);
    };

    if (Array.isArray(details)) {
        details.forEach((item) => {
            if (typeof item === "string") {
                push(item, "");
                return;
            }
            if (!isRecord(item)) return;
            const path = [item.field, item.path, item.property].find(
                (value): value is string => typeof value === "string",
            );
            const message = typeof item.message === "string" ? item.message : "";
            if (path) push(path, message);
            else if (message) others.push(message);
        });
    } else if (isRecord(details)) {
        Object.entries(details).forEach(([path, message]) => {
            push(path, Array.isArray(message) ? message.join(", ") : String(message ?? ""));
        });
    } else if (typeof details === "string") {
        push(details, "");
    }

    return { fields, others };
}

export const adminSettingsService = {
    async get(): Promise<ShopSettings> {
        const data = await apiRequest<unknown>({ url: "/admin/settings" });
        return normalizeSettings(data);
    },
    async update(payload: ShopSettingsUpdate): Promise<ShopSettings> {
        const data = await apiRequest<unknown>({
            url: "/admin/settings",
            method: "PUT",
            data: payload,
        });
        return normalizeSettings(data);
    },
};
