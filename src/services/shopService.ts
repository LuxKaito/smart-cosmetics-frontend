// Thông tin cửa hàng công khai lấy từ BFF: GET /shop → { shop, shipping, booking, payment }.
// API là nguồn duy nhất (admin sửa ở /admin/settings): không giữ bản sao địa chỉ, hotline, phí ship trong code.
// API lỗi thì trả null; nơi hiển thị ẩn dòng tương ứng, không hiện số cũ.
import { cache } from "react";
import { API_PREFIX, SERVER_API_PREFIX, serverApiHeaders } from "../lib/config";
import {
    SETTINGS_THRESHOLD_TOKEN,
    SHOP_HIGHLIGHT_ICONS,
    SHOP_SOCIAL_KEYS,
    type BookingServiceSetting,
    type BookingSettings,
    type DayRange,
    type PaymentMethods,
    type PublicShopInfo,
    type ShippingSettings,
    type ShopFeaturedCategory,
    type ShopHighlight,
    type ShopHighlightIcon,
    type ShopInfo,
    type ShopSocials,
} from "../types/settings";

const REQUEST_TIMEOUT_MS = 8000;

type RawRecord = Record<string, unknown>;

const isRecord = (value: unknown): value is RawRecord =>
    Boolean(value) && typeof value === "object" && !Array.isArray(value);

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

const amount = (value: unknown) => {
    const numeric = Number(value);
    return Number.isFinite(numeric) && numeric >= 0 ? numeric : 0;
};

const isHighlightIcon = (value: unknown): value is ShopHighlightIcon =>
    typeof value === "string" && (SHOP_HIGHLIGHT_ICONS as readonly string[]).includes(value);

// BFF cũ chưa trả các trường này thì nhận mảng rỗng / link null: nơi hiển thị tự ẩn.
const normalizeHighlights = (raw: unknown): ShopHighlight[] =>
    Array.isArray(raw)
        ? raw
              .filter(isRecord)
              .map((item) => ({
                  icon: isHighlightIcon(item.icon) ? item.icon : "sparkles",
                  title: text(item.title),
                  subtitle: text(item.subtitle),
              }))
              .filter((item) => item.title)
        : [];

// Ô "Danh mục nổi bật": bỏ ô thiếu slug, link icon không phải http(s) thì coi như chưa có icon. Nhãn trống (dữ liệu
// cũ) thì tạm hiện slug để ô vẫn có tên truy cập được.
const normalizeFeaturedCategories = (raw: unknown): ShopFeaturedCategory[] =>
    Array.isArray(raw)
        ? raw
              .filter(isRecord)
              .map((item) => {
                  const collection = text(item.collection);
                  const icon = text(item.icon_url);
                  return {
                      collection,
                      label: text(item.label) || collection,
                      icon_url: /^https?:\/\//i.test(icon) ? icon : null,
                  };
              })
              .filter((item) => item.collection)
        : [];

const normalizeSocials = (raw: unknown): ShopSocials => {
    const value = isRecord(raw) ? raw : {};
    return Object.fromEntries(
        SHOP_SOCIAL_KEYS.map((key) => {
            const link = text(value[key]);
            return [key, /^https?:\/\//i.test(link) ? link : null];
        }),
    ) as ShopSocials;
};

const normalizeAnnouncements = (raw: unknown): string[] =>
    Array.isArray(raw) ? raw.map(text).filter(Boolean) : [];

export const normalizeShopInfo = (raw: unknown): ShopInfo => {
    const value = isRecord(raw) ? raw : {};
    return {
        name: text(value.name),
        address: text(value.address),
        hotline: text(value.hotline),
        email: text(value.email),
        mapsUrl: text(value.mapsUrl),
        openingHours: text(value.openingHours),
        websiteUrl: text(value.websiteUrl),
        highlights: normalizeHighlights(value.highlights),
        featuredCategories: normalizeFeaturedCategories(value.featuredCategories),
        socials: normalizeSocials(value.socials),
        announcements: normalizeAnnouncements(value.announcements),
    };
};

const textList = (raw: unknown): string[] => (Array.isArray(raw) ? raw.map(text).filter(Boolean) : []);

const normalizeDayRange = (raw: unknown): DayRange => {
    const value = isRecord(raw) ? raw : {};
    return { min: amount(value.min), max: amount(value.max) };
};

export const normalizeShipping = (raw: unknown): ShippingSettings => {
    const value = isRecord(raw) ? raw : {};
    return {
        innerHcmFee: amount(value.innerHcmFee),
        nationwideFee: amount(value.nationwideFee),
        freeShippingThreshold: amount(value.freeShippingThreshold),
        // BFF cũ chưa trả các trường dưới: danh sách rỗng / 0 ngày (nơi hiển thị tự ẩn).
        innerProvinces: textList(value.innerProvinces),
        innerDays: normalizeDayRange(value.innerDays),
        nationwideDays: normalizeDayRange(value.nationwideDays),
    };
};

/** BFF cũ chưa có `methods`: coi như cả hai đang bật (đúng hành vi trước khi có cài đặt này). */
export const normalizePaymentMethods = (raw: unknown): PaymentMethods => {
    const value = isRecord(raw) ? raw : {};
    return { cod: value.cod !== false, sepay: value.sepay !== false };
};

const normalizeBookingService = (raw: unknown): BookingServiceSetting | null => {
    if (!isRecord(raw)) return null;
    const code = text(raw.code);
    if (!code) return null;
    return {
        code,
        name: text(raw.name),
        minutes: amount(raw.minutes),
        description: text(raw.description),
        prepare: textList(raw.prepare),
        active: raw.active !== false,
    };
};

export const normalizeBooking = (raw: unknown): BookingSettings => {
    const value = isRecord(raw) ? raw : {};
    const consultants = amount(value.consultants);
    const listed = textList(value.rooms);
    // BFF cũ chưa có `rooms`: sinh "Phòng tư vấn 1…n" từ số phòng (giống mapper của backend).
    const rooms = listed.length
        ? listed
        : Array.from({ length: consultants }, (_, index) => `Phòng tư vấn ${index + 1}`);
    return {
        open: text(value.open),
        close: text(value.close),
        slotMinutes: amount(value.slotMinutes),
        consultants: rooms.length || consultants,
        rooms,
        leadMinutes: amount(value.leadMinutes),
        maxDaysAhead: amount(value.maxDaysAhead),
        maxActivePerCustomer: amount(value.maxActivePerCustomer),
        services: Array.isArray(value.services)
            ? value.services
                  .map(normalizeBookingService)
                  .filter((item): item is BookingServiceSetting => Boolean(item))
            : [],
    };
};

// Server component gọi BFF qua địa chỉ nội bộ (Docker: http://bff:3300), trình duyệt gọi địa chỉ công khai.
const prefix = () =>
    typeof window === "undefined" ? SERVER_API_PREFIX : API_PREFIX;

/** Gọi GET /shop; ném lỗi khi không gọi được hoặc phản hồi sai dạng (React Query dựa vào đó để biết lỗi). */
export async function requestShopInfo(): Promise<PublicShopInfo> {
    const response = await fetch(`${prefix()}/shop`, {
        headers: { Accept: "application/json", ...serverApiHeaders() },
        // Admin đổi cài đặt thì lần mở sau thấy ngay, không qua cache của Next.
        cache: "no-store",
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) {
        throw new Error(`Không tải được thông tin cửa hàng (${response.status}).`);
    }
    const body: unknown = await response.json().catch(() => null);
    if (!isRecord(body) || body.success === false || !isRecord(body.data)) {
        throw new Error("Phản hồi thông tin cửa hàng không hợp lệ.");
    }
    const payment = isRecord(body.data.payment) ? body.data.payment : null;
    return {
        shop: normalizeShopInfo(body.data.shop),
        shipping: normalizeShipping(body.data.shipping),
        booking: normalizeBooking(body.data.booking),
        payment: payment ? { methods: normalizePaymentMethods(payment.methods) } : null,
    };
}

/**
 * Dùng ở server component. `cache` của React gộp các lời gọi trong cùng một request thành một lần gọi API.
 * Trang dùng hàm này phải `export const dynamic = "force-dynamic"` (lúc build image không có BFF).
 */
export const fetchShopInfo = cache(async (): Promise<PublicShopInfo | null> => {
    try {
        return await requestShopInfo();
    } catch {
        return null;
    }
});

/** Link Google Maps tìm theo địa chỉ; dùng khi cài đặt chưa có `mapsUrl`. */
export const buildMapsSearchUrl = (address: string) =>
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;

/** Bản đồ nhúng theo địa chỉ (link `mapsUrl` dạng tìm kiếm không nhúng được vào iframe). */
export const buildMapsEmbedUrl = (address: string) =>
    `https://www.google.com/maps?q=${encodeURIComponent(address)}&output=embed`;

/** Hotline → giá trị cho `tel:` (chỉ giữ chữ số và dấu +). */
export const toTelHref = (hotline: string) => {
    const digits = hotline.replace(/[^\d+]/g, "");
    return digits ? `tel:${digits}` : "";
};

/** Tiền đồng kiểu "120.000 đ", giống cách giỏ hàng và thanh toán đang hiển thị. */
export const formatShopMoney = (value: number) =>
    `${value.toLocaleString("vi-VN")} đ`;

/** Ngưỡng miễn phí giao trong câu chữ cài đặt, dạng "500.000đ" (như ví dụ trong DTO của backend). */
export const formatThresholdMoney = (value: number) => `${value.toLocaleString("vi-VN")}đ`;

/**
 * Thay mọi chuỗi `{ngưỡng}` trong câu của Cài đặt (dải cam kết, dòng chữ chạy) bằng ngưỡng miễn phí giao đã định dạng.
 * Chuẩn hoá NFC trước khi tìm vì "ư", "ỡ" có thể được gõ ở dạng tổ hợp.
 */
export const fillThreshold = (value: string, threshold: number) =>
    value.normalize("NFC").split(SETTINGS_THRESHOLD_TOKEN.normalize("NFC")).join(formatThresholdMoney(threshold));
