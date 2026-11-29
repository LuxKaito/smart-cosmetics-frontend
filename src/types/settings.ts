// Cài đặt cửa hàng: MỘT nguồn ở backend (bảng shop_settings của catalog), admin sửa ở /admin/settings.
// Kiểu khớp `libs/interfaces/src/lib/gateway/settings/settings.dto.ts` của backend.

/** Icon chọn được cho dải cam kết dịch vụ ở footer (`SHOP_HIGHLIGHT_ICONS` của backend); frontend tự vẽ. */
export const SHOP_HIGHLIGHT_ICONS = [
    "truck",
    "gift",
    "receipt",
    "lipstick",
    "refresh",
    "shield",
    "sparkles",
    "clock",
    "phone",
    "heart",
] as const;
export type ShopHighlightIcon = (typeof SHOP_HIGHLIGHT_ICONS)[number];

/** Một ô của dải cam kết dịch vụ; `title`, `subtitle` có thể chứa `{ngưỡng}`. */
export interface ShopHighlight {
    icon: ShopHighlightIcon;
    title: string;
    subtitle: string;
}

/** Một ô "Danh mục nổi bật" ở trang chủ (`ShopFeaturedCategoryDto` của backend). */
export interface ShopFeaturedCategory {
    /** Slug danh mục; link là `/collections/{collection}`. */
    collection: string;
    label: string;
    /** Ảnh icon (đã có sẵn vòng tròn hồng trong ảnh) do POST /media/upload trả về; null thì trang chủ dùng icon mặc định. */
    icon_url: string | null;
}

/** Mạng xã hội hiện ở footer (`SHOP_SOCIAL_KEYS` của backend); null thì ẩn biểu tượng. */
export const SHOP_SOCIAL_KEYS = ["facebook", "instagram", "tiktok", "youtube", "zalo"] as const;
export type ShopSocialKey = (typeof SHOP_SOCIAL_KEYS)[number];
export type ShopSocials = Record<ShopSocialKey, string | null>;

/** Chuỗi giữ chỗ cho ngưỡng miễn phí giao (`SETTINGS_THRESHOLD_TOKEN` của backend). */
export const SETTINGS_THRESHOLD_TOKEN = "{ngưỡng}";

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
    /** Dải cam kết dịch vụ ở footer (tối đa 6); rỗng thì ẩn dải. */
    highlights: ShopHighlight[];
    /** "Danh mục nổi bật" ở trang chủ theo thứ tự (tối đa 12); rỗng thì trang chủ tự chọn danh mục bán chạy. */
    featuredCategories: ShopFeaturedCategory[];
    socials: ShopSocials;
    /** Dòng chữ chạy đầu trang (tối đa 5); rỗng thì ẩn dòng chạy. */
    announcements: string[];
}

/** Số ngày giao dự kiến, `min ≤ max`, 0 – 30. */
export interface DayRange {
    min: number;
    max: number;
}

export interface ShippingSettings {
    /** Phí giao nội thành TP.HCM (đồng). */
    innerHcmFee: number;
    /** Phí giao tỉnh khác (đồng). */
    nationwideFee: number;
    /** Đơn từ mức này được miễn phí giao (đồng). */
    freeShippingThreshold: number;
    /** Các cách viết tên tỉnh tính là nội thành (1 – 20 mục). */
    innerProvinces: string[];
    innerDays: DayRange;
    nationwideDays: DayRange;
}

/** Phương thức thanh toán đang nhận; luôn có ít nhất một cái bật. */
export interface PaymentMethods {
    cod: boolean;
    sepay: boolean;
}

export interface PaymentSettings {
    /** Thời gian giữ đơn chờ chuyển khoản (phút). */
    holdMinutes: number;
    methods: PaymentMethods;
}

/** Một dịch vụ tư vấn tại cửa hàng (`booking.services[]`). */
export interface BookingServiceSetting {
    /** Mã cố định a-z, 0-9, _ (2 – 40 ký tự), không trùng; lịch hẹn lưu mã này. */
    code: string;
    name: string;
    /** Thời lượng (phút), 15 – 240, bội của 15. */
    minutes: number;
    description: string;
    /** Dặn khách chuẩn bị (tối đa 5 câu). */
    prepare: string[];
    /** false: tạm ngừng nhận lịch mới. */
    active: boolean;
}

export interface BookingSettings {
    /** Giờ bắt đầu nhận lịch tư vấn, HH:mm. */
    open: string;
    /** Giờ kết thúc nhận lịch tư vấn, HH:mm. */
    close: string;
    slotMinutes: number;
    /** Số phòng tư vấn nhận lịch cùng lúc; luôn bằng `rooms.length` (backend tính, không sửa trực tiếp). */
    consultants: number;
    /** Tên các phòng tư vấn theo thứ tự; ghế (seat) i của lịch hẹn là `rooms[i - 1]`. */
    rooms: string[];
    leadMinutes: number;
    maxDaysAhead: number;
    maxActivePerCustomer: number;
    /** Trang Cài đặt: mọi dịch vụ; `GET /shop`: chỉ dịch vụ đang nhận lịch. */
    services: BookingServiceSetting[];
}

/** Một hạng thành viên: tổng chi (đơn "Hoàn thành") từ `minSpent` trở lên. */
export interface LoyaltyTier {
    name: string;
    minSpent: number;
}

/** Hạng thành viên (chỉ trang Cài đặt và backend đọc): `minSpent` giảm dần, hạng cuối từ 0 đồng. */
export interface LoyaltySettings {
    tiers: LoyaltyTier[];
}

/** Ngưỡng tồn kho (chỉ trang Cài đặt và backend đọc). */
export interface InventorySettings {
    /** Còn từ 1 tới mức này là "sắp hết hàng". */
    lowStockThreshold: number;
    /** Đã bán từ mức này là "bán chạy". */
    bestSellerMinSold: number;
}

/** `GET /admin/settings`, `PUT /admin/settings`. */
export interface ShopSettings {
    shop: ShopInfo;
    shipping: ShippingSettings;
    payment: PaymentSettings;
    booking: BookingSettings;
    loyalty: LoyaltySettings;
    inventory: InventorySettings;
    updatedAt: string;
    /** Email admin sửa lần cuối. */
    updatedBy: string | null;
}

/** `GET /shop` (công khai): không có holdMinutes, loyalty, inventory, updatedBy; payment chỉ có phương thức đang nhận. */
export interface PublicShopInfo {
    shop: ShopInfo;
    shipping: ShippingSettings;
    booking: BookingSettings;
    /** BFF cũ chưa trả nhóm này thì null. */
    payment: { methods: PaymentMethods } | null;
}

/** Thân `PUT /admin/settings`: chỉ gửi nhóm/trường cần đổi; `websiteUrl` không sửa được. */
// Trường dạng danh sách (highlights, announcements, innerProvinces, services, tiers) gửi CẢ danh sách mới.
export interface ShopSettingsUpdate {
    shop?: Partial<Omit<ShopInfo, "websiteUrl">>;
    shipping?: Partial<ShippingSettings>;
    payment?: Partial<PaymentSettings>;
    booking?: Partial<BookingSettings>;
    loyalty?: Partial<LoyaltySettings>;
    inventory?: Partial<InventorySettings>;
}

/** Giống luật kiểm tra của backend (`SETTINGS_*` trong settings.dto.ts). */
export const SETTINGS_MONEY_MAX = 10_000_000;
export const SETTINGS_SLOT_MINUTES = [15, 30, 45, 60] as const;
export const SETTINGS_TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export const SHOP_HIGHLIGHTS_MAX = 6;
export const SHOP_HIGHLIGHT_TITLE_MAX = 60;
export const SHOP_HIGHLIGHT_SUBTITLE_MAX = 120;
export const SHOP_FEATURED_CATEGORIES_MAX = 12;
export const SHOP_FEATURED_LABEL_MAX = 40;
export const SHOP_FEATURED_ICON_URL_MAX = 500;
/** Slug danh mục (`COLLECTION_SLUG_PATTERN` của backend). */
export const COLLECTION_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const SHOP_SOCIAL_URL_MAX = 500;
export const SHOP_ANNOUNCEMENTS_MAX = 5;
export const SHOP_ANNOUNCEMENT_MAX_LENGTH = 120;
export const SHIPPING_INNER_PROVINCES_MAX = 20;
export const SHIPPING_PROVINCE_MAX_LENGTH = 60;
export const SHIPPING_DAYS_MAX = 30;
export const BOOKING_ROOMS_MIN = 1;
export const BOOKING_ROOMS_MAX = 20;
export const BOOKING_ROOM_NAME_MAX = 60;
export const BOOKING_SERVICE_CODE_PATTERN = /^[a-z0-9_]{2,40}$/;
export const BOOKING_SERVICES_MIN = 1;
export const BOOKING_SERVICES_MAX = 20;
export const BOOKING_SERVICE_MINUTES_MIN = 15;
export const BOOKING_SERVICE_MINUTES_MAX = 240;
export const BOOKING_SERVICE_MINUTES_STEP = 15;
export const BOOKING_SERVICE_NAME_MAX = 120;
export const BOOKING_SERVICE_DESCRIPTION_MAX = 500;
export const BOOKING_SERVICE_PREPARE_MAX = 5;
export const BOOKING_SERVICE_PREPARE_LENGTH_MAX = 200;
export const LOYALTY_TIERS_MIN = 1;
export const LOYALTY_TIERS_MAX = 10;
export const LOYALTY_TIER_NAME_MAX = 60;
export const LOYALTY_MIN_SPENT_MAX = 10_000_000_000;
export const INVENTORY_LOW_STOCK_MAX = 10_000;
export const INVENTORY_BEST_SELLER_MAX = 1_000_000;
