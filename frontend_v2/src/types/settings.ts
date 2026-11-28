// Cài đặt cửa hàng: MỘT nguồn ở backend (bảng shop_settings của catalog), admin sửa ở /admin/settings.
// Kiểu khớp `libs/interfaces/src/lib/gateway/settings/settings.dto.ts` của backend.

export interface ShopInfo {
    name: string;
    address: string;
    hotline: string;
    email: string;
    /** Link Google Maps (nút "Chỉ đường"). */
    mapsUrl: string;
    openingHours: string;
    /** Địa chỉ website, backend lấy từ FRONTEND_URL; chỉ đọc. */
    websiteUrl: string;
}

export interface ShippingSettings {
    /** Phí giao nội thành TP.HCM (đồng). */
    innerHcmFee: number;
    /** Phí giao tỉnh khác (đồng). */
    nationwideFee: number;
    /** Đơn từ mức này được miễn phí giao (đồng). */
    freeShippingThreshold: number;
}

export interface PaymentSettings {
    /** Thời gian giữ đơn chờ chuyển khoản (phút). */
    holdMinutes: number;
}

export interface BookingSettings {
    /** Giờ bắt đầu nhận lịch tư vấn, HH:mm. */
    open: string;
    /** Giờ kết thúc nhận lịch tư vấn, HH:mm. */
    close: string;
    slotMinutes: number;
    consultants: number;
    leadMinutes: number;
    maxDaysAhead: number;
    maxActivePerCustomer: number;
}

/** `GET /admin/settings`, `PUT /admin/settings`. */
export interface ShopSettings {
    shop: ShopInfo;
    shipping: ShippingSettings;
    payment: PaymentSettings;
    booking: BookingSettings;
    updatedAt: string;
    /** Email admin sửa lần cuối. */
    updatedBy: string | null;
}

/** `GET /shop` (công khai): không có payment, updatedBy. */
export interface PublicShopInfo {
    shop: ShopInfo;
    shipping: ShippingSettings;
    booking: BookingSettings;
}

/** Thân `PUT /admin/settings`: chỉ gửi nhóm/trường cần đổi; `websiteUrl` không sửa được. */
export interface ShopSettingsUpdate {
    shop?: Partial<Omit<ShopInfo, "websiteUrl">>;
    shipping?: Partial<ShippingSettings>;
    payment?: Partial<PaymentSettings>;
    booking?: Partial<BookingSettings>;
}

/** Giống luật kiểm tra của backend (`SETTINGS_*` trong settings.dto.ts). */
export const SETTINGS_MONEY_MAX = 10_000_000;
export const SETTINGS_SLOT_MINUTES = [15, 30, 45, 60] as const;
export const SETTINGS_TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
