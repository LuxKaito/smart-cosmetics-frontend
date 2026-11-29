import { z } from "zod";
import {
    BOOKING_ROOM_NAME_MAX,
    BOOKING_ROOMS_MAX,
    BOOKING_ROOMS_MIN,
    BOOKING_SERVICE_CODE_PATTERN,
    BOOKING_SERVICE_DESCRIPTION_MAX,
    BOOKING_SERVICE_MINUTES_MAX,
    BOOKING_SERVICE_MINUTES_MIN,
    BOOKING_SERVICE_MINUTES_STEP,
    BOOKING_SERVICE_NAME_MAX,
    BOOKING_SERVICE_PREPARE_LENGTH_MAX,
    BOOKING_SERVICE_PREPARE_MAX,
    BOOKING_SERVICES_MAX,
    BOOKING_SERVICES_MIN,
    COLLECTION_SLUG_PATTERN,
    INVENTORY_BEST_SELLER_MAX,
    INVENTORY_LOW_STOCK_MAX,
    LOYALTY_MIN_SPENT_MAX,
    LOYALTY_TIER_NAME_MAX,
    LOYALTY_TIERS_MAX,
    LOYALTY_TIERS_MIN,
    SETTINGS_MONEY_MAX,
    SETTINGS_SLOT_MINUTES,
    SETTINGS_TIME_PATTERN,
    SHIPPING_DAYS_MAX,
    SHIPPING_INNER_PROVINCES_MAX,
    SHIPPING_PROVINCE_MAX_LENGTH,
    SHOP_ANNOUNCEMENT_MAX_LENGTH,
    SHOP_ANNOUNCEMENTS_MAX,
    SHOP_FEATURED_CATEGORIES_MAX,
    SHOP_FEATURED_ICON_URL_MAX,
    SHOP_FEATURED_LABEL_MAX,
    SHOP_HIGHLIGHT_ICONS,
    SHOP_HIGHLIGHT_SUBTITLE_MAX,
    SHOP_HIGHLIGHT_TITLE_MAX,
    SHOP_HIGHLIGHTS_MAX,
    SHOP_SOCIAL_KEYS,
    SHOP_SOCIAL_URL_MAX,
    type ShopSettings,
    type ShopSettingsUpdate,
} from "../../../types/settings";

// Luật zod của trang Cài đặt: giống class-validator ở BFF (settings.dto.ts) và phần kiểm tra lại của catalog
// (settings-input.util.ts: open < close, dịch vụ không dài hơn khung giờ, hạng giảm dần, hạng cuối 0 đồng…).

const requiredText = (label: string, max: number) =>
    z
        .string()
        .trim()
        .min(1, `Nhập ${label}.`)
        .max(max, `${label[0].toUpperCase()}${label.slice(1)} tối đa ${max} ký tự.`);

const integer = (min: number, max: number, unit = "") =>
    z
        .number({ invalid_type_error: "Nhập một số." })
        .int("Phải là số nguyên.")
        .min(min, `Tối thiểu ${min.toLocaleString("vi-VN")}${unit}.`)
        .max(max, `Tối đa ${max.toLocaleString("vi-VN")}${unit}.`);

const money = integer(0, SETTINGS_MONEY_MAX, " đ");

const time = z.string().regex(SETTINGS_TIME_PATTERN, "Giờ phải có dạng HH:mm (ví dụ 09:00).");

export const isHttpUrl = (value: string) => {
    try {
        const url = new URL(value);
        return (url.protocol === "http:" || url.protocol === "https:") && Boolean(url.hostname);
    } catch {
        return false;
    }
};

const socialUrl = z
    .string()
    .trim()
    .max(SHOP_SOCIAL_URL_MAX, `Link tối đa ${SHOP_SOCIAL_URL_MAX} ký tự.`)
    .refine((value) => !value || isHttpUrl(value), "Link mạng xã hội phải bắt đầu bằng http:// hoặc https://");

const dayRange = z.object({
    min: integer(0, SHIPPING_DAYS_MAX, " ngày"),
    max: integer(0, SHIPPING_DAYS_MAX, " ngày"),
});

const minutesOfDay = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));

/** Dặn chuẩn bị nhập mỗi dòng một câu. */
export const prepareLines = (value: string) =>
    value
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);

export const settingsSchema = z
    .object({
        shop: z.object({
            name: requiredText("tên cửa hàng", 255),
            address: requiredText("địa chỉ", 500),
            hotline: requiredText("hotline", 255),
            email: z.string().trim().min(1, "Nhập email.").max(255, "Email tối đa 255 ký tự.").email("Email không hợp lệ."),
            mapsUrl: z
                .string()
                .trim()
                .min(1, "Nhập link bản đồ.")
                .max(500, "Link bản đồ tối đa 500 ký tự.")
                .refine(isHttpUrl, "Link bản đồ phải bắt đầu bằng http:// hoặc https://"),
            openingHours: requiredText("giờ mở cửa", 255),
            highlights: z
                .array(
                    z.object({
                        icon: z.enum(SHOP_HIGHLIGHT_ICONS),
                        title: requiredText("tiêu đề", SHOP_HIGHLIGHT_TITLE_MAX),
                        subtitle: z
                            .string()
                            .trim()
                            .max(SHOP_HIGHLIGHT_SUBTITLE_MAX, `Dòng phụ tối đa ${SHOP_HIGHLIGHT_SUBTITLE_MAX} ký tự.`),
                    }),
                )
                .max(SHOP_HIGHLIGHTS_MAX, `Tối đa ${SHOP_HIGHLIGHTS_MAX} ô cam kết.`),
            // "Danh mục nổi bật" ở trang chủ. Icon giữ dạng chuỗi ("" = chưa có) để dirty tracking không lẫn null với "";
            // toPayloadValue đổi "" thành null khi gửi.
            featuredCategories: z
                .array(
                    z.object({
                        collection: z
                            .string()
                            .trim()
                            .min(1, "Chọn danh mục.")
                            .regex(COLLECTION_SLUG_PATTERN, "Danh mục không hợp lệ."),
                        label: requiredText("tên hiển thị", SHOP_FEATURED_LABEL_MAX),
                        icon_url: z
                            .string()
                            .trim()
                            .max(SHOP_FEATURED_ICON_URL_MAX, `Link icon tối đa ${SHOP_FEATURED_ICON_URL_MAX} ký tự.`)
                            .refine((value) => !value || isHttpUrl(value), "Link icon phải bắt đầu bằng http:// hoặc https://"),
                    }),
                )
                .max(SHOP_FEATURED_CATEGORIES_MAX, `Tối đa ${SHOP_FEATURED_CATEGORIES_MAX} danh mục.`),
            socials: z.object(
                Object.fromEntries(SHOP_SOCIAL_KEYS.map((key) => [key, socialUrl])) as Record<
                    (typeof SHOP_SOCIAL_KEYS)[number],
                    typeof socialUrl
                >,
            ),
            announcements: z
                .array(z.object({ value: requiredText("nội dung", SHOP_ANNOUNCEMENT_MAX_LENGTH) }))
                .max(SHOP_ANNOUNCEMENTS_MAX, `Tối đa ${SHOP_ANNOUNCEMENTS_MAX} dòng.`),
        }),
        shipping: z.object({
            innerHcmFee: money,
            nationwideFee: money,
            freeShippingThreshold: money,
            innerProvinces: z
                .array(
                    z
                        .string()
                        .trim()
                        .min(1, "Tên tỉnh không được trống.")
                        .max(SHIPPING_PROVINCE_MAX_LENGTH, `Mỗi tên tối đa ${SHIPPING_PROVINCE_MAX_LENGTH} ký tự.`),
                )
                .min(1, "Cần ít nhất một tên tỉnh nội thành.")
                .max(SHIPPING_INNER_PROVINCES_MAX, `Tối đa ${SHIPPING_INNER_PROVINCES_MAX} tên.`),
            innerDays: dayRange,
            nationwideDays: dayRange,
        }),
        payment: z.object({
            holdMinutes: integer(5, 1440, " phút"),
            methods: z.object({ cod: z.boolean(), sepay: z.boolean() }),
        }),
        booking: z.object({
            open: time,
            close: time,
            slotMinutes: z
                .number({ invalid_type_error: "Chọn độ dài khung giờ." })
                .refine(
                    (value) => (SETTINGS_SLOT_MINUTES as readonly number[]).includes(value),
                    "Khung giờ chỉ được 15, 30, 45 hoặc 60 phút.",
                ),
            // Phòng tư vấn: mỗi phòng nhận một lịch cùng lúc; số phòng = số lịch tối đa trong một khung giờ.
            rooms: z
                .array(z.object({ value: requiredText("tên phòng", BOOKING_ROOM_NAME_MAX) }))
                .min(BOOKING_ROOMS_MIN, "Cần ít nhất một phòng tư vấn.")
                .max(BOOKING_ROOMS_MAX, `Tối đa ${BOOKING_ROOMS_MAX} phòng tư vấn.`),
            leadMinutes: integer(0, 2880, " phút"),
            maxDaysAhead: integer(1, 90, " ngày"),
            maxActivePerCustomer: integer(1, 10, " lịch"),
            services: z
                .array(
                    z.object({
                        code: z
                            .string()
                            .trim()
                            .regex(BOOKING_SERVICE_CODE_PATTERN, "Mã chỉ gồm a-z, 0-9, dấu _ (2 – 40 ký tự)."),
                        name: requiredText("tên dịch vụ", BOOKING_SERVICE_NAME_MAX),
                        minutes: integer(BOOKING_SERVICE_MINUTES_MIN, BOOKING_SERVICE_MINUTES_MAX, " phút").refine(
                            (value) => value % BOOKING_SERVICE_MINUTES_STEP === 0,
                            "Thời lượng phải là bội của 15 phút.",
                        ),
                        description: z
                            .string()
                            .trim()
                            .max(BOOKING_SERVICE_DESCRIPTION_MAX, `Mô tả tối đa ${BOOKING_SERVICE_DESCRIPTION_MAX} ký tự.`),
                        prepareText: z.string().superRefine((value, ctx) => {
                            const lines = prepareLines(value);
                            if (lines.length > BOOKING_SERVICE_PREPARE_MAX) {
                                ctx.addIssue({
                                    code: z.ZodIssueCode.custom,
                                    message: `Tối đa ${BOOKING_SERVICE_PREPARE_MAX} câu dặn (mỗi dòng một câu).`,
                                });
                            }
                            if (lines.some((line) => line.length > BOOKING_SERVICE_PREPARE_LENGTH_MAX)) {
                                ctx.addIssue({
                                    code: z.ZodIssueCode.custom,
                                    message: `Mỗi câu dặn tối đa ${BOOKING_SERVICE_PREPARE_LENGTH_MAX} ký tự.`,
                                });
                            }
                        }),
                        active: z.boolean(),
                    }),
                )
                .min(BOOKING_SERVICES_MIN, "Cần ít nhất một dịch vụ tư vấn.")
                .max(BOOKING_SERVICES_MAX, `Tối đa ${BOOKING_SERVICES_MAX} dịch vụ.`),
        }),
        loyalty: z.object({
            tiers: z
                .array(
                    z.object({
                        name: requiredText("tên hạng", LOYALTY_TIER_NAME_MAX),
                        minSpent: integer(0, LOYALTY_MIN_SPENT_MAX, " đ"),
                    }),
                )
                .min(LOYALTY_TIERS_MIN, "Cần ít nhất một hạng.")
                .max(LOYALTY_TIERS_MAX, `Tối đa ${LOYALTY_TIERS_MAX} hạng.`),
        }),
        inventory: z.object({
            lowStockThreshold: integer(0, INVENTORY_LOW_STOCK_MAX, " sản phẩm"),
            bestSellerMinSold: integer(1, INVENTORY_BEST_SELLER_MAX, " đã bán"),
        }),
    })
    .superRefine((data, ctx) => {
        const issue = (path: (string | number)[], message: string) =>
            ctx.addIssue({ code: z.ZodIssueCode.custom, message, path });

        // Catalog từ chối danh mục lặp ("danh mục bị lặp"): báo ngay ở ô thứ hai.
        const featuredSlugs = new Set<string>();
        data.shop.featuredCategories.forEach((item, index) => {
            const slug = item.collection.trim();
            if (slug && featuredSlugs.has(slug)) {
                issue(["shop", "featuredCategories", index, "collection"], "Danh mục này đã có ở ô khác.");
            }
            featuredSlugs.add(slug);
        });

        const { open, close, services } = data.booking;
        // "HH:mm" cùng độ dài nên so sánh chuỗi đúng thứ tự thời gian.
        const timesValid = SETTINGS_TIME_PATTERN.test(open) && SETTINGS_TIME_PATTERN.test(close);
        if (timesValid && open >= close) issue(["booking", "close"], "Giờ kết thúc phải sau giờ bắt đầu.");

        // Tên phòng không trùng (bỏ khoảng trắng hai đầu, không phân biệt hoa thường) như backend.
        const roomNames = new Set<string>();
        data.booking.rooms.forEach((room, index) => {
            const name = room.value.trim().toLowerCase();
            if (name && roomNames.has(name)) issue(["booking", "rooms", index, "value"], "Tên phòng bị trùng.");
            roomNames.add(name);
        });

        const window = timesValid ? minutesOfDay(close) - minutesOfDay(open) : 0;
        const codes = new Set<string>();
        services.forEach((service, index) => {
            const code = service.code.trim();
            if (codes.has(code)) issue(["booking", "services", index, "code"], "Mã dịch vụ bị trùng.");
            codes.add(code);
            if (window > 0 && service.minutes > window) {
                issue(["booking", "services", index, "minutes"], `Dài hơn khung giờ nhận lịch (${window} phút).`);
            }
        });

        (["innerDays", "nationwideDays"] as const).forEach((field) => {
            const range = data.shipping[field];
            if (range.min > range.max) issue(["shipping", field, "max"], "Số ngày nhiều nhất phải ≥ số ngày ít nhất.");
        });

        if (!data.payment.methods.cod && !data.payment.methods.sepay) {
            // Gắn vào ô COD để react-hook-form hiện lỗi dưới cặp công tắc (object không có ô riêng).
            issue(["payment", "methods", "cod"], "Phải bật ít nhất một phương thức thanh toán.");
        }

        const { tiers } = data.loyalty;
        const names = new Set<string>();
        tiers.forEach((tier, index) => {
            const name = tier.name.trim().toLowerCase();
            if (name && names.has(name)) issue(["loyalty", "tiers", index, "name"], "Tên hạng bị trùng.");
            names.add(name);
            if (index > 0 && tier.minSpent >= tiers[index - 1].minSpent) {
                issue(["loyalty", "tiers", index, "minSpent"], "Mức chi phải nhỏ hơn hạng phía trên (xếp giảm dần).");
            }
        });
        if (tiers.length && tiers[tiers.length - 1].minSpent !== 0) {
            issue(["loyalty", "tiers", tiers.length - 1, "minSpent"], "Hạng cuối phải từ 0 đ để khách nào cũng có hạng.");
        }
    });

export type SettingsFormValues = z.infer<typeof settingsSchema>;

export const toFormValues = (settings: ShopSettings): SettingsFormValues => ({
    shop: {
        name: settings.shop.name,
        address: settings.shop.address,
        hotline: settings.shop.hotline,
        email: settings.shop.email,
        mapsUrl: settings.shop.mapsUrl,
        openingHours: settings.shop.openingHours,
        highlights: settings.shop.highlights.map((item) => ({ ...item })),
        featuredCategories: settings.shop.featuredCategories.map((item) => ({
            collection: item.collection,
            label: item.label,
            icon_url: item.icon_url ?? "",
        })),
        socials: Object.fromEntries(
            SHOP_SOCIAL_KEYS.map((key) => [key, settings.shop.socials[key] ?? ""]),
        ) as SettingsFormValues["shop"]["socials"],
        announcements: settings.shop.announcements.map((value) => ({ value })),
    },
    shipping: {
        innerHcmFee: settings.shipping.innerHcmFee,
        nationwideFee: settings.shipping.nationwideFee,
        freeShippingThreshold: settings.shipping.freeShippingThreshold,
        innerProvinces: [...settings.shipping.innerProvinces],
        innerDays: { ...settings.shipping.innerDays },
        nationwideDays: { ...settings.shipping.nationwideDays },
    },
    payment: { holdMinutes: settings.payment.holdMinutes, methods: { ...settings.payment.methods } },
    booking: {
        open: settings.booking.open,
        close: settings.booking.close,
        slotMinutes: settings.booking.slotMinutes,
        // Cài đặt cũ chưa có `rooms` (normalizeBooking đã sinh từ số phòng); vẫn rỗng thì gợi ý một phòng để form lưu được.
        rooms: (settings.booking.rooms.length ? settings.booking.rooms : ["Phòng tư vấn 1"]).map((value) => ({ value })),
        leadMinutes: settings.booking.leadMinutes,
        maxDaysAhead: settings.booking.maxDaysAhead,
        maxActivePerCustomer: settings.booking.maxActivePerCustomer,
        services: settings.booking.services.map((service) => ({
            code: service.code,
            name: service.name,
            minutes: service.minutes,
            description: service.description,
            prepareText: service.prepare.join("\n"),
            active: service.active,
        })),
    },
    loyalty: { tiers: settings.loyalty.tiers.map((tier) => ({ ...tier })) },
    inventory: { ...settings.inventory },
});

/** Có ô nào bên trong đã đổi không (dirtyFields lồng nhiều tầng: object, mảng). */
export const isDirtyDeep = (value: unknown): boolean => {
    if (value === true) return true;
    if (Array.isArray(value)) return value.some(isDirtyDeep);
    if (value && typeof value === "object") return Object.values(value).some(isDirtyDeep);
    return false;
};

type DirtyMap = Partial<Record<keyof SettingsFormValues, unknown>>;

/** Giá trị gửi lên của một trường (đổi dạng của form về dạng DTO). */
const toPayloadValue = (group: keyof SettingsFormValues, field: string, values: SettingsFormValues): unknown => {
    if (group === "shop" && field === "announcements") return values.shop.announcements.map((item) => item.value.trim());
    if (group === "shop" && field === "highlights") {
        return values.shop.highlights.map((item) => ({
            icon: item.icon,
            title: item.title.trim(),
            subtitle: item.subtitle.trim(),
        }));
    }
    if (group === "shop" && field === "featuredCategories") {
        return values.shop.featuredCategories.map((item) => ({
            collection: item.collection.trim(),
            label: item.label.trim(),
            icon_url: item.icon_url.trim() || null,
        }));
    }
    if (group === "shipping" && field === "innerProvinces") {
        return [...new Set(values.shipping.innerProvinces.map((item) => item.trim()))];
    }
    if (group === "booking" && field === "services") {
        return values.booking.services.map((service) => ({
            code: service.code.trim(),
            name: service.name.trim(),
            minutes: service.minutes,
            description: service.description.trim(),
            prepare: prepareLines(service.prepareText),
            active: service.active,
        }));
    }
    if (group === "booking" && field === "rooms") return values.booking.rooms.map((room) => room.value.trim());
    if (group === "loyalty" && field === "tiers") {
        return values.loyalty.tiers.map((tier) => ({ name: tier.name.trim(), minSpent: tier.minSpent }));
    }
    const raw = (values[group] as Record<string, unknown>)[field];
    return typeof raw === "string" ? raw.trim() : raw;
};

/**
 * Chỉ gửi nhóm/trường đã đổi (thân PUT cho phép từng phần tuỳ chọn). Danh sách gửi cả danh sách mới; mạng xã hội chỉ gửi
 * link đã đổi (chuỗi rỗng → null để xoá link); object min/max, methods gửi cả object.
 */
export const buildPayload = (values: SettingsFormValues, dirty: DirtyMap): ShopSettingsUpdate => {
    const payload: Record<string, Record<string, unknown>> = {};
    (Object.keys(values) as (keyof SettingsFormValues)[]).forEach((group) => {
        const groupDirty = (dirty[group] || {}) as Record<string, unknown>;
        const changed = Object.keys(groupDirty).filter((field) => isDirtyDeep(groupDirty[field]));
        if (!changed.length) return;
        payload[group] = Object.fromEntries(
            changed.map((field) => {
                if (group === "shop" && field === "socials") {
                    const socialDirty = groupDirty.socials as Record<string, unknown>;
                    return [
                        field,
                        Object.fromEntries(
                            SHOP_SOCIAL_KEYS.filter((key) => isDirtyDeep(socialDirty[key])).map((key) => [
                                key,
                                values.shop.socials[key].trim() || null,
                            ]),
                        ),
                    ];
                }
                return [field, toPayloadValue(group, field, values)];
            }),
        );
    });
    return payload as ShopSettingsUpdate;
};

// ---------- Lỗi từ máy chủ → ô trên form ----------

/** Ô lá (scalar) trên form; `*` thay cho chỉ số trong danh sách. */
const FORM_FIELDS = new Set<string>([
    ...["name", "address", "hotline", "email", "mapsUrl", "openingHours"].map((field) => `shop.${field}`),
    "shop.highlights.*.icon",
    "shop.highlights.*.title",
    "shop.highlights.*.subtitle",
    "shop.featuredCategories.*.collection",
    "shop.featuredCategories.*.label",
    "shop.featuredCategories.*.icon_url",
    ...SHOP_SOCIAL_KEYS.map((key) => `shop.socials.${key}`),
    "shop.announcements.*.value",
    "shipping.innerHcmFee",
    "shipping.nationwideFee",
    "shipping.freeShippingThreshold",
    "shipping.innerProvinces",
    "shipping.innerDays.min",
    "shipping.innerDays.max",
    "shipping.nationwideDays.min",
    "shipping.nationwideDays.max",
    "payment.holdMinutes",
    "payment.methods.cod",
    ...["open", "close", "slotMinutes", "leadMinutes", "maxDaysAhead", "maxActivePerCustomer"].map(
        (field) => `booking.${field}`,
    ),
    "booking.rooms.*.value",
    ...["code", "name", "minutes", "description", "prepareText", "active"].map((field) => `booking.services.*.${field}`),
    "loyalty.tiers.*.name",
    "loyalty.tiers.*.minSpent",
    "inventory.lowStockThreshold",
    "inventory.bestSellerMinSold",
]);

/** Đường dẫn của backend khác tên ô trên form. */
const FIELD_ALIASES: Record<string, string> = {
    "shop.highlights": "shop.highlights.root",
    "shop.highlights.*": "shop.highlights.root",
    "shop.featuredCategories": "shop.featuredCategories.root",
    "shop.featuredCategories.*": "shop.featuredCategories.root",
    "shop.announcements": "shop.announcements.root",
    "shop.announcements.*": "shop.announcements.*.value",
    "shipping.innerProvinces.*": "shipping.innerProvinces",
    "shipping.innerDays": "shipping.innerDays.max",
    "shipping.nationwideDays": "shipping.nationwideDays.max",
    "payment.methods": "payment.methods.cod",
    "payment.methods.sepay": "payment.methods.cod",
    "booking.consultants": "booking.rooms.root",
    "booking.rooms": "booking.rooms.root",
    "booking.rooms.*": "booking.rooms.*.value",
    "booking.services": "booking.services.root",
    "booking.services.*": "booking.services.root",
    "booking.services.*.prepare": "booking.services.*.prepareText",
    "booking.services.*.prepare.*": "booking.services.*.prepareText",
    "loyalty.tiers": "loyalty.tiers.root",
    "loyalty.tiers.*": "loyalty.tiers.root",
};

/** "booking.services.1.prepare.2" → "booking.services.1.prepareText"; null nếu form không có ô tương ứng. */
export function resolveFormField(path: string): string | null {
    const indexes = path.split(".").filter((segment) => /^\d+$/.test(segment));
    const pattern = path.replace(/\.\d+(?=\.|$)/g, ".*");
    const target = FIELD_ALIASES[pattern] ?? (FORM_FIELDS.has(pattern) ? pattern : null);
    if (!target) return null;
    let index = 0;
    return target.replace(/\*/g, () => indexes[index++] ?? "0");
}

/** Tab chứa một ô (theo nhóm). */
export const SETTINGS_TABS = [
    { key: "shop", label: "Cửa hàng", groups: ["shop"] },
    { key: "shipping", label: "Giao hàng", groups: ["shipping"] },
    { key: "payment", label: "Thanh toán", groups: ["payment"] },
    { key: "booking", label: "Lịch tư vấn", groups: ["booking"] },
    { key: "customers", label: "Khách hàng & kho", groups: ["loyalty", "inventory"] },
] as const;
export type SettingsTabKey = (typeof SETTINGS_TABS)[number]["key"];

export const tabOfPath = (path: string): SettingsTabKey => {
    const group = path.split(".")[0];
    return SETTINGS_TABS.find((tab) => (tab.groups as readonly string[]).includes(group))?.key ?? "shop";
};

/** Đếm số lỗi trong một nhánh của `formState.errors` (bỏ qua `ref` trỏ tới phần tử DOM). */
export const countErrors = (value: unknown): number => {
    if (!value || typeof value !== "object") return 0;
    const record = value as Record<string, unknown>;
    if (typeof record.message === "string" && record.message) return 1;
    return Object.entries(record).reduce((sum, [key, child]) => (key === "ref" ? sum : sum + countErrors(child)), 0);
};
