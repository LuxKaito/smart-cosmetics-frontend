"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useForm, type FieldPath } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarClock, CreditCard, Globe, RotateCcw, Save, Store, Truck } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { SHOP_INFO_QUERY_KEY } from "../../../hooks/useShopInfo";
import { ApiError, getErrorMessage } from "../../../lib/errors";
import { adminSettingsService, extractSettingsErrors } from "../../../services/adminSettingsService";
import { formatShopMoney } from "../../../services/shopService";
import {
    SETTINGS_MONEY_MAX,
    SETTINGS_SLOT_MINUTES,
    SETTINGS_TIME_PATTERN,
    type ShopSettings,
    type ShopSettingsUpdate,
} from "../../../types/settings";

// Trang Cài đặt cửa hàng (/admin/settings): nạp GET /admin/settings, lưu PUT /admin/settings (chỉ gửi trường đã đổi).
// Luật zod giống luật kiểm tra của backend (settings.dto.ts); catalog kiểm tra lại khi ghi, lỗi trả về gắn theo trường.

export const ADMIN_SETTINGS_QUERY_KEY = ["admin-settings"] as const;

const TOAST_OPTIONS = { duration: 1000 };
const LEAVE_MESSAGE = "Cài đặt có thay đổi chưa lưu. Bạn vẫn muốn rời trang?";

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

const time = z
    .string()
    .regex(SETTINGS_TIME_PATTERN, "Giờ phải có dạng HH:mm (ví dụ 09:00).");

const isHttpUrl = (value: string) => {
    try {
        const url = new URL(value);
        return (url.protocol === "http:" || url.protocol === "https:") && Boolean(url.hostname);
    } catch {
        return false;
    }
};

const settingsSchema = z
    .object({
        shop: z.object({
            name: requiredText("tên cửa hàng", 255),
            address: requiredText("địa chỉ", 500),
            hotline: requiredText("hotline", 255),
            email: z
                .string()
                .trim()
                .min(1, "Nhập email.")
                .max(255, "Email tối đa 255 ký tự.")
                .email("Email không hợp lệ."),
            mapsUrl: z
                .string()
                .trim()
                .min(1, "Nhập link bản đồ.")
                .max(500, "Link bản đồ tối đa 500 ký tự.")
                .refine(isHttpUrl, "Link bản đồ phải bắt đầu bằng http:// hoặc https://"),
            openingHours: requiredText("giờ mở cửa", 255),
        }),
        shipping: z.object({
            innerHcmFee: money,
            nationwideFee: money,
            freeShippingThreshold: money,
        }),
        payment: z.object({
            holdMinutes: integer(5, 1440, " phút"),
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
            consultants: integer(1, 20, " người"),
            leadMinutes: integer(0, 2880, " phút"),
            maxDaysAhead: integer(1, 90, " ngày"),
            maxActivePerCustomer: integer(1, 10, " lịch"),
        }),
    })
    .superRefine((data, ctx) => {
        const { open, close } = data.booking;
        // "HH:mm" cùng độ dài nên so sánh chuỗi đúng thứ tự thời gian.
        if (SETTINGS_TIME_PATTERN.test(open) && SETTINGS_TIME_PATTERN.test(close) && open >= close) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: "Giờ kết thúc phải sau giờ bắt đầu.",
                path: ["booking", "close"],
            });
        }
    });

type SettingsFormValues = z.infer<typeof settingsSchema>;
type SettingsFieldPath = FieldPath<SettingsFormValues>;

const toFormValues = (settings: ShopSettings): SettingsFormValues => ({
    shop: {
        name: settings.shop.name,
        address: settings.shop.address,
        hotline: settings.shop.hotline,
        email: settings.shop.email,
        mapsUrl: settings.shop.mapsUrl,
        openingHours: settings.shop.openingHours,
    },
    shipping: { ...settings.shipping },
    payment: { ...settings.payment },
    booking: { ...settings.booking },
});

const FIELD_PATHS = new Set<string>(
    Object.entries({
        shop: ["name", "address", "hotline", "email", "mapsUrl", "openingHours"],
        shipping: ["innerHcmFee", "nationwideFee", "freeShippingThreshold"],
        payment: ["holdMinutes"],
        booking: ["open", "close", "slotMinutes", "consultants", "leadMinutes", "maxDaysAhead", "maxActivePerCustomer"],
    }).flatMap(([group, fields]) => fields.map((field) => `${group}.${field}`)),
);

/** Chỉ gửi nhóm/trường đã đổi (thân PUT cho phép từng phần tuỳ chọn). */
const buildPayload = (
    values: SettingsFormValues,
    dirty: Partial<Record<keyof SettingsFormValues, Partial<Record<string, boolean>>>>,
): ShopSettingsUpdate => {
    const payload: Record<string, Record<string, unknown>> = {};
    (Object.keys(values) as (keyof SettingsFormValues)[]).forEach((group) => {
        const changed = Object.entries(dirty[group] || {}).filter(([, isDirty]) => isDirty);
        if (!changed.length) return;
        const groupValues = values[group] as Record<string, unknown>;
        payload[group] = Object.fromEntries(changed.map(([field]) => [field, groupValues[field]]));
    });
    return payload as ShopSettingsUpdate;
};

const formatUpdatedAt = (value: string) => {
    const date = new Date(value);
    if (!value || Number.isNaN(date.getTime())) return "";
    return new Intl.DateTimeFormat("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Ho_Chi_Minh",
    }).format(date);
};

/**
 * Hỏi lại khi rời trang mà còn thay đổi chưa lưu: đóng/tải lại tab (beforeunload) và bấm link trong site
 * (App Router không có cơ chế chặn điều hướng nên chặn click trên thẻ <a> ở pha capture).
 */
function useUnsavedChangesGuard(dirty: boolean) {
    useEffect(() => {
        if (!dirty) return;
        // Cách được khuyên dùng: chỉ gọi preventDefault() (returnValue đã deprecated).
        const warnUnload = (event: BeforeUnloadEvent) => {
            event.preventDefault();
        };
        const guardLinks = (event: MouseEvent) => {
            if (event.defaultPrevented || event.button !== 0) return;
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            const anchor = event.target instanceof Element ? event.target.closest("a[href]") : null;
            if (!(anchor instanceof HTMLAnchorElement)) return;
            if (anchor.target === "_blank" || anchor.hasAttribute("download")) return;
            const url = new URL(anchor.href, window.location.href);
            // Link ra ngoài site đã có beforeunload hỏi.
            if (url.origin !== window.location.origin) return;
            if (url.pathname === window.location.pathname && url.search === window.location.search) return;
            if (!window.confirm(LEAVE_MESSAGE)) {
                event.preventDefault();
                event.stopPropagation();
            }
        };
        window.addEventListener("beforeunload", warnUnload);
        document.addEventListener("click", guardLinks, true);
        return () => {
            window.removeEventListener("beforeunload", warnUnload);
            document.removeEventListener("click", guardLinks, true);
        };
    }, [dirty]);
}

export default function SettingsForm() {
    const queryClient = useQueryClient();
    const [formError, setFormError] = useState<string[]>([]);

    const settingsQuery = useQuery({
        queryKey: ADMIN_SETTINGS_QUERY_KEY,
        queryFn: adminSettingsService.get,
        // Không tự tải lại ngầm: tránh ghi đè những gì admin đang sửa.
        staleTime: Infinity,
        retry: (count, error) => !(error instanceof ApiError && error.status === 403) && count < 1,
    });
    const settings = settingsQuery.data;

    const {
        register,
        handleSubmit,
        reset,
        setError,
        watch,
        formState: { errors, isDirty, dirtyFields },
    } = useForm<SettingsFormValues>({
        resolver: zodResolver(settingsSchema),
    });

    useEffect(() => {
        if (settings) reset(toFormValues(settings));
    }, [settings, reset]);

    useUnsavedChangesGuard(isDirty);

    const saveMutation = useMutation({
        mutationFn: adminSettingsService.update,
        onSuccess: (saved) => {
            setFormError([]);
            queryClient.setQueryData(ADMIN_SETTINGS_QUERY_KEY, saved);
            // Header, Footer, trang cửa hàng của phiên này thấy ngay giá trị mới.
            void queryClient.invalidateQueries({ queryKey: SHOP_INFO_QUERY_KEY });
            toast.success("Đã lưu cài đặt.", TOAST_OPTIONS);
        },
        onError: (error) => {
            const { fields, others } = extractSettingsErrors(error, (path: string) => FIELD_PATHS.has(path));
            fields.forEach((item) =>
                setError(item.path as SettingsFieldPath, { type: "server", message: item.message }),
            );
            setFormError(
                fields.length || others.length
                    ? others
                    : [getErrorMessage(error, "Không lưu được cài đặt.")],
            );
            toast.error(getErrorMessage(error, "Không lưu được cài đặt."), TOAST_OPTIONS);
        },
    });

    const onSubmit = handleSubmit((values) => {
        const payload = buildPayload(values, dirtyFields);
        if (!Object.keys(payload).length) return;
        setFormError([]);
        saveMutation.mutate(payload);
    });

    if (settingsQuery.isPending) {
        return <PageShell><p className="py-12 text-center text-[#7A6A70]">Đang tải cài đặt...</p></PageShell>;
    }

    if (settingsQuery.isError || !settings) {
        const forbidden = settingsQuery.error instanceof ApiError && settingsQuery.error.status === 403;
        return (
            <PageShell>
                <div className="rounded-2xl border border-[#FFD4E1] bg-white p-5 text-sm text-[#E11D48]">
                    <p>
                        {forbidden
                            ? "Tài khoản của bạn chưa có quyền quản lý cài đặt cửa hàng."
                            : getErrorMessage(settingsQuery.error, "Không tải được cài đặt cửa hàng.")}
                    </p>
                    {forbidden ? null : (
                        <button
                            type="button"
                            onClick={() => void settingsQuery.refetch()}
                            className="mt-3 h-10 rounded-xl border border-[#F999B7] bg-white px-4 font-semibold text-[#F999B7]">
                            Thử lại
                        </button>
                    )}
                </div>
            </PageShell>
        );
    }

    const updatedAt = formatUpdatedAt(settings.updatedAt);
    const saving = saveMutation.isPending;
    const shipping = watch("shipping");

    return (
        <PageShell
            meta={
                updatedAt ? (
                    <p className="mt-2 text-sm text-[#7A6A70]">
                        Cập nhật lần cuối {updatedAt}
                        {settings.updatedBy ? (
                            <>
                                {" "}bởi <strong className="text-[#2B1B24]">{settings.updatedBy}</strong>
                            </>
                        ) : (
                            " (giá trị khởi tạo)"
                        )}
                    </p>
                ) : null
            }>
            <form className="space-y-6 pb-24" onSubmit={onSubmit} noValidate>
                {formError.length ? (
                    <div className="rounded-2xl border border-[#FFD4E1] bg-white p-4 text-sm text-[#E11D48]">
                        {formError.map((line) => (
                            <p key={line}>{line}</p>
                        ))}
                    </div>
                ) : null}

                <Section icon={Store} title="Thông tin cửa hàng" description="Hiện ở đầu trang, chân trang, trang Hệ thống cửa hàng, chính sách và email gửi khách.">
                    <Field label="Tên cửa hàng" error={errors.shop?.name?.message}>
                        <input {...register("shop.name")} className="admin-input" />
                    </Field>
                    <Field label="Hotline" error={errors.shop?.hotline?.message}>
                        <input {...register("shop.hotline")} className="admin-input" inputMode="tel" />
                    </Field>
                    <Field label="Địa chỉ" error={errors.shop?.address?.message} wide>
                        <input {...register("shop.address")} className="admin-input" />
                    </Field>
                    <Field label="Email liên hệ" hint="Cũng là địa chỉ khách trả lời (Reply-To) của mọi email." error={errors.shop?.email?.message}>
                        <input {...register("shop.email")} className="admin-input" type="email" />
                    </Field>
                    <Field label="Giờ mở cửa" hint="Ghi như khách sẽ đọc, ví dụ: 09:00 - 21:00 hằng ngày." error={errors.shop?.openingHours?.message}>
                        <input {...register("shop.openingHours")} className="admin-input" />
                    </Field>
                    <Field label="Link Google Maps" hint="Dùng cho nút Chỉ đường." error={errors.shop?.mapsUrl?.message} wide>
                        <input {...register("shop.mapsUrl")} className="admin-input" type="url" />
                    </Field>
                    <Field label="Địa chỉ website" hint="Lấy từ cấu hình FRONTEND_URL của máy chủ, không sửa ở đây." wide>
                        <div className="relative">
                            <Globe className="absolute left-4 top-1/2 -translate-y-1/2 text-[#7A6A70]" size={17} />
                            <input
                                value={settings.shop.websiteUrl || "--"}
                                readOnly
                                aria-readonly="true"
                                className="admin-input has-left-icon cursor-default bg-[#FFF7FA] text-[#7A6A70]"
                            />
                        </div>
                    </Field>
                </Section>

                <Section icon={Truck} title="Giao hàng" description="Phí tính lúc thanh toán; đơn đạt ngưỡng được miễn phí giao.">
                    <Field label="Phí giao nội thành TP.HCM (đ)" hint={moneyHint(shipping?.innerHcmFee)} error={errors.shipping?.innerHcmFee?.message}>
                        <input {...register("shipping.innerHcmFee", { valueAsNumber: true })} className="admin-input" type="number" min={0} max={SETTINGS_MONEY_MAX} step={1000} />
                    </Field>
                    <Field label="Phí giao tỉnh khác (đ)" hint={moneyHint(shipping?.nationwideFee)} error={errors.shipping?.nationwideFee?.message}>
                        <input {...register("shipping.nationwideFee", { valueAsNumber: true })} className="admin-input" type="number" min={0} max={SETTINGS_MONEY_MAX} step={1000} />
                    </Field>
                    <Field label="Miễn phí giao cho đơn từ (đ)" hint={moneyHint(shipping?.freeShippingThreshold)} error={errors.shipping?.freeShippingThreshold?.message}>
                        <input {...register("shipping.freeShippingThreshold", { valueAsNumber: true })} className="admin-input" type="number" min={0} max={SETTINGS_MONEY_MAX} step={1000} />
                    </Field>
                </Section>

                <Section icon={CreditCard} title="Thanh toán" description="Đơn chuyển khoản chưa nhận được tiền sau thời gian này sẽ bị huỷ.">
                    <Field label="Thời gian giữ đơn chờ chuyển khoản (phút)" hint="Từ 5 đến 1.440 phút." error={errors.payment?.holdMinutes?.message}>
                        <input {...register("payment.holdMinutes", { valueAsNumber: true })} className="admin-input" type="number" min={5} max={1440} />
                    </Field>
                </Section>

                <Section icon={CalendarClock} title="Lịch tư vấn" description="Khung giờ trợ lý AI và nhân viên nhận đặt lịch tư vấn.">
                    <Field label="Giờ bắt đầu nhận lịch" error={errors.booking?.open?.message}>
                        <input {...register("booking.open")} className="admin-input" type="time" />
                    </Field>
                    <Field label="Giờ kết thúc nhận lịch" error={errors.booking?.close?.message}>
                        <input {...register("booking.close")} className="admin-input" type="time" />
                    </Field>
                    <Field label="Độ dài một khung giờ" error={errors.booking?.slotMinutes?.message}>
                        <select {...register("booking.slotMinutes", { setValueAs: (value) => Number(value) })} className="admin-input">
                            {SETTINGS_SLOT_MINUTES.map((minutes) => (
                                <option key={minutes} value={minutes}>
                                    {minutes} phút
                                </option>
                            ))}
                        </select>
                    </Field>
                    <Field label="Số chuyên viên tư vấn cùng lúc" hint="Từ 1 đến 20." error={errors.booking?.consultants?.message}>
                        <input {...register("booking.consultants", { valueAsNumber: true })} className="admin-input" type="number" min={1} max={20} />
                    </Field>
                    <Field label="Phải đặt trước ít nhất (phút)" hint="Từ 0 đến 2.880 phút (2 ngày)." error={errors.booking?.leadMinutes?.message}>
                        <input {...register("booking.leadMinutes", { valueAsNumber: true })} className="admin-input" type="number" min={0} max={2880} />
                    </Field>
                    <Field label="Đặt trước tối đa (ngày)" hint="Từ 1 đến 90 ngày." error={errors.booking?.maxDaysAhead?.message}>
                        <input {...register("booking.maxDaysAhead", { valueAsNumber: true })} className="admin-input" type="number" min={1} max={90} />
                    </Field>
                    <Field label="Số lịch còn hiệu lực tối đa của một khách" hint="Từ 1 đến 10." error={errors.booking?.maxActivePerCustomer?.message}>
                        <input {...register("booking.maxActivePerCustomer", { valueAsNumber: true })} className="admin-input" type="number" min={1} max={10} />
                    </Field>
                </Section>

                <div className="sticky bottom-4 z-10 flex flex-wrap items-center justify-end gap-3 rounded-[20px] border border-[#FFE3EC] bg-white/95 p-4 shadow-[0_16px_38px_rgba(43,27,36,0.08)] backdrop-blur">
                    <p className="mr-auto text-sm text-[#7A6A70]">
                        {isDirty ? "Có thay đổi chưa lưu." : "Chưa có thay đổi."}
                    </p>
                    <button
                        type="button"
                        disabled={!isDirty || saving}
                        onClick={() => {
                            setFormError([]);
                            reset(toFormValues(settings));
                        }}
                        className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#F999B7] bg-white px-5 font-semibold text-[#F999B7] disabled:opacity-45">
                        <RotateCcw size={16} />
                        Hoàn tác
                    </button>
                    <button
                        type="submit"
                        disabled={!isDirty || saving}
                        className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#F999B7] px-6 font-semibold text-white shadow-[0_12px_24px_rgba(249,153,183,0.24)] disabled:opacity-60">
                        <Save size={16} />
                        {saving ? "Đang lưu..." : "Lưu cài đặt"}
                    </button>
                </div>
            </form>
        </PageShell>
    );
}

const moneyHint = (value?: number) =>
    typeof value === "number" && Number.isFinite(value) ? formatShopMoney(value) : undefined;

function PageShell({ meta, children }: { meta?: ReactNode; children: ReactNode }) {
    return (
        <div className="min-w-0 space-y-6">
            <div>
                <h1 className="text-3xl font-bold text-[#2B1B24]">Cài đặt cửa hàng</h1>
                <p className="mt-2 text-sm text-[#7A6A70]">
                    Thông tin cửa hàng, phí giao hàng, thời gian giữ đơn và lịch tư vấn dùng chung cho website, trợ lý AI và email.
                </p>
                {meta}
            </div>
            {children}
        </div>
    );
}

function Section({
    icon: Icon,
    title,
    description,
    children,
}: {
    icon: LucideIcon;
    title: string;
    description: string;
    children: ReactNode;
}) {
    return (
        <section className="rounded-[20px] border border-[#FFE3EC] bg-white p-5 shadow-[0_16px_38px_rgba(43,27,36,0.04)] md:p-6">
            <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF0F5] text-[#F999B7]">
                    <Icon size={20} />
                </span>
                <div>
                    <h2 className="text-lg font-bold text-[#2B1B24]">{title}</h2>
                    <p className="mt-1 text-sm text-[#7A6A70]">{description}</p>
                </div>
            </div>
            <div className="mt-5 grid gap-4 md:grid-cols-2">{children}</div>
        </section>
    );
}

function Field({
    label,
    hint,
    error,
    wide,
    children,
}: {
    label: string;
    hint?: string;
    error?: string;
    wide?: boolean;
    children: ReactNode;
}) {
    return (
        <label className={`block min-w-0 ${wide ? "md:col-span-2" : ""}`}>
            <span className="mb-1 block text-sm font-semibold text-[#2B1B24]">{label}</span>
            {children}
            {error ? (
                <span className="mt-1 block text-xs text-[#c25879]">{error}</span>
            ) : hint ? (
                <span className="mt-1 block text-xs text-[#7A6A70]">{hint}</span>
            ) : null}
        </label>
    );
}
