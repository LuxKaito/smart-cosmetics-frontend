import { apiRequest } from "../lib/apiClient";
import { ApiError } from "../lib/errors";
import type {
    InventorySettings,
    LoyaltySettings,
    LoyaltyTier,
    PaymentSettings,
    ShopSettings,
    ShopSettingsUpdate,
} from "../types/settings";
import { normalizeBooking, normalizePaymentMethods, normalizeShipping, normalizeShopInfo } from "./shopService";

// Trang Cài đặt của admin: GET/PUT /admin/settings (quyền settings.manage).

type RawRecord = Record<string, unknown>;

const isRecord = (value: unknown): value is RawRecord =>
    Boolean(value) && typeof value === "object" && !Array.isArray(value);

const numberOr = (value: unknown, fallback = 0) => {
    const numeric = Number(value);
    return Number.isFinite(numeric) ? numeric : fallback;
};

const normalizePayment = (raw: unknown): PaymentSettings => {
    const value = isRecord(raw) ? raw : {};
    return { holdMinutes: numberOr(value.holdMinutes), methods: normalizePaymentMethods(value.methods) };
};

const normalizeLoyalty = (raw: unknown): LoyaltySettings => {
    const value = isRecord(raw) ? raw : {};
    const tiers = Array.isArray(value.tiers)
        ? value.tiers
              .filter(isRecord)
              .map((tier): LoyaltyTier => ({
                  name: typeof tier.name === "string" ? tier.name.trim() : "",
                  minSpent: numberOr(tier.minSpent),
              }))
        : [];
    return { tiers };
};

const normalizeInventory = (raw: unknown): InventorySettings => {
    const value = isRecord(raw) ? raw : {};
    return {
        lowStockThreshold: numberOr(value.lowStockThreshold),
        bestSellerMinSold: numberOr(value.bestSellerMinSold),
    };
};

// BFF trả thẳng ShopSettingsDto trong `data`; nhận thêm dạng `{ settings }` cho chắc.
const normalizeSettings = (raw: unknown): ShopSettings => {
    const value = isRecord(raw) && isRecord(raw.settings) ? raw.settings : isRecord(raw) ? raw : {};
    return {
        shop: normalizeShopInfo(value.shop),
        shipping: normalizeShipping(value.shipping),
        payment: normalizePayment(value.payment),
        booking: normalizeBooking(value.booking),
        loyalty: normalizeLoyalty(value.loyalty),
        inventory: normalizeInventory(value.inventory),
        updatedAt: typeof value.updatedAt === "string" ? value.updatedAt : "",
        updatedBy: typeof value.updatedBy === "string" && value.updatedBy ? value.updatedBy : null,
    };
};

export const SETTINGS_GROUPS = ["shop", "shipping", "payment", "booking", "loyalty", "inventory"] as const;
export type SettingsGroup = (typeof SETTINGS_GROUPS)[number];

/** Lỗi gắn với một ô của form, `path` là tên ô trên form (ví dụ "booking.services.1.minutes"). */
export interface SettingsFieldError {
    path: string;
    message: string;
}

// "nhóm.trường", "nhóm.danhSách[1].trường" hoặc "nhóm.danhSách.1.trường", theo sau là ": thông báo" hoặc " thông báo".
const GROUP_PATH =
    /^(shop|shipping|payment|booking|loyalty|inventory)((?:\.[A-Za-z0-9_]+|\[\d+\])+)(?:\s*:\s*|\s+|$)([\s\S]*)$/;
const GROUP_PREFIX = /^(shop|shipping|payment|booking|loyalty|inventory)\./;

/**
 * Đọc lỗi kiểm tra (400) của PUT /admin/settings thành lỗi theo ô. BFF trả `data.details`:
 * - ValidationPipe: mảng chuỗi có tiền tố đường dẫn, ví dụ "shipping.innerHcmFee must not be greater than 10000000",
 *   "booking.services.1.minutes ...";
 * - catalog: mảng chuỗi "booking.services[1].minutes: dài hơn khung giờ…", hoặc mảng `{ field|path|property, message }`,
 *   hoặc object `{ "booking.close": "..." }`.
 * `resolveField` đổi đường dẫn của backend (đã đổi [1] thành .1) sang tên ô trên form, null nếu form không có ô đó;
 * dòng không gắn được vào ô nào trả về `others` để form hiện chung.
 */
export function extractSettingsErrors(
    error: unknown,
    resolveField: (path: string) => string | null,
): {
    fields: SettingsFieldError[];
    others: string[];
} {
    const fields: SettingsFieldError[] = [];
    const others: string[] = [];
    if (!(error instanceof ApiError) || error.status !== 400) return { fields, others };

    const body = isRecord(error.data) ? error.data : {};
    const details = isRecord(body.data) ? body.data.details : undefined;

    // `path` có thể là đường dẫn riêng (catalog) hoặc nằm ở đầu chuỗi thông báo (ValidationPipe).
    const push = (path: string, message: string) => {
        const match = GROUP_PATH.exec(path.trim());
        const backendPath = match ? `${match[1]}${match[2].replace(/\[(\d+)\]/g, ".$1")}` : "";
        const fieldMessage = (message || match?.[3] || "").trim();
        const formPath = match && fieldMessage ? resolveField(backendPath) : null;
        if (formPath) {
            fields.push({ path: formPath, message: fieldMessage });
            return;
        }
        const fallback = message ? message.trim() : path.replace(GROUP_PREFIX, "").trim();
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
