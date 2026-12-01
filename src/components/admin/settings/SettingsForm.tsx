"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import {
    Controller,
    FormProvider,
    useForm,
    useFormContext,
    type FieldErrors,
    type FieldPath,
} from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
    Award,
    Boxes,
    CalendarClock,
    CreditCard,
    DoorOpen,
    Globe,
    LayoutGrid,
    ListChecks,
    MapPinned,
    Megaphone,
    RotateCcw,
    Save,
    Share2,
    ShieldCheck,
    Store,
    Truck,
} from "lucide-react";
import { toast } from "sonner";
import { SHOP_INFO_QUERY_KEY } from "../../../hooks/useShopInfo";
import { ApiError, getApiErrorInfo, getErrorMessage } from "../../../lib/errors";
import { BOOKING_ROOMS_IN_USE, roomsInUseMessages } from "./roomsInUse";
import { adminSettingsService, extractSettingsErrors } from "../../../services/adminSettingsService";
import { formatShopMoney } from "../../../services/shopService";
import { SOCIAL_LINKS } from "../../layout/shopIcons";
import {
    INVENTORY_BEST_SELLER_MAX,
    INVENTORY_LOW_STOCK_MAX,
    SETTINGS_MONEY_MAX,
    SETTINGS_SLOT_MINUTES,
    SHIPPING_DAYS_MAX,
    SHIPPING_INNER_PROVINCES_MAX,
    SHIPPING_PROVINCE_MAX_LENGTH,
    SHOP_FEATURED_CATEGORIES_MAX,
    SHOP_SOCIAL_KEYS,
    SHOP_SOCIAL_URL_MAX,
} from "../../../types/settings";
import {
    buildPayload,
    countErrors,
    resolveFormField,
    SETTINGS_TABS,
    settingsSchema,
    tabOfPath,
    toFormValues,
    type SettingsFormValues,
    type SettingsTabKey,
} from "./settingsSchema";
import { Field, FieldMessage, Section, Switch, TagInput } from "./SettingsFields";
import {
    AnnouncementsEditor,
    FeaturedCategoriesEditor,
    HighlightsEditor,
    RoomsEditor,
    ServicesEditor,
    TiersEditor,
} from "./SettingsListEditors";

// Trang Cài đặt cửa hàng (/admin/settings): nạp GET /admin/settings, lưu PUT /admin/settings (chỉ gửi trường đã đổi).
// Luật zod (settingsSchema.ts) giống luật kiểm tra của backend; catalog kiểm tra lại khi ghi, lỗi trả về gắn theo ô.
// Chia 5 tab; mọi tab luôn được dựng (chỉ ẩn bằng `hidden`) để lỗi và trạng thái "đã đổi" không mất khi chuyển tab.

export const ADMIN_SETTINGS_QUERY_KEY = ["admin-settings"] as const;

const TOAST_OPTIONS = { duration: 1000 };
const LEAVE_MESSAGE = "Cài đặt có thay đổi chưa lưu. Bạn vẫn muốn rời trang?";

type SettingsFieldPath = FieldPath<SettingsFormValues>;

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

/** Số lỗi của từng tab, để gắn huy hiệu đỏ lên tab. */
const tabErrorCounts = (errors: FieldErrors<SettingsFormValues>) =>
    Object.fromEntries(
        SETTINGS_TABS.map((tab) => [
            tab.key,
            tab.groups.reduce((sum, group) => sum + countErrors(errors[group as keyof SettingsFormValues]), 0),
        ]),
    ) as Record<SettingsTabKey, number>;

export default function SettingsForm() {
    const queryClient = useQueryClient();
    const [formError, setFormError] = useState<string[]>([]);
    const [tab, setTab] = useState<SettingsTabKey>("shop");
    const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

    const settingsQuery = useQuery({
        queryKey: ADMIN_SETTINGS_QUERY_KEY,
        queryFn: adminSettingsService.get,
        // Không tự tải lại ngầm: tránh ghi đè những gì admin đang sửa.
        staleTime: Infinity,
        retry: (count, error) => !(error instanceof ApiError && error.status === 403) && count < 1,
    });
    const settings = settingsQuery.data;

    const methods = useForm<SettingsFormValues>({
        resolver: zodResolver(settingsSchema),
    });
    const {
        register,
        handleSubmit,
        reset,
        setError,
        watch,
        control,
        formState: { errors, isDirty, dirtyFields },
    } = methods;

    useEffect(() => {
        if (settings) reset(toFormValues(settings));
    }, [settings, reset]);

    useUnsavedChangesGuard(isDirty);

    // Thanh tab cuộn ngang trên mobile: đưa tab đang mở (kể cả khi tự nhảy tới tab có lỗi) vào tầm nhìn.
    useEffect(() => {
        const index = SETTINGS_TABS.findIndex((item) => item.key === tab);
        tabRefs.current[index]?.scrollIntoView({ block: "nearest", inline: "nearest" });
    }, [tab]);

    // Mã dịch vụ đã lưu: không cho sửa (lịch hẹn đã đặt lưu theo mã).
    const savedCodes = useMemo(
        () => new Set(settings?.booking.services.map((service) => service.code) ?? []),
        [settings],
    );

    const jumpToFirstError = (paths: string[]) => {
        const first = SETTINGS_TABS.find((item) => paths.some((path) => tabOfPath(path) === item.key));
        if (first) setTab(first.key);
    };

    const saveMutation = useMutation({
        mutationFn: adminSettingsService.update,
        onSuccess: (saved) => {
            setFormError([]);
            queryClient.setQueryData(ADMIN_SETTINGS_QUERY_KEY, saved);
            // Header, Footer, trang đặt lịch của phiên này thấy ngay giá trị mới.
            void queryClient.invalidateQueries({ queryKey: SHOP_INFO_QUERY_KEY });
            void queryClient.invalidateQueries({ queryKey: ["booking"] });
            toast.success("Đã lưu cài đặt.", TOAST_OPTIONS);
        },
        onError: (error) => {
            const apiError = getApiErrorInfo(error);
            if (apiError.code === BOOKING_ROOMS_IN_USE) {
                // Bớt phòng khi phòng sắp bỏ còn lịch: liệt kê từng phòng, mở tab Lịch tư vấn.
                setFormError([
                    getErrorMessage(error, "Còn lịch hẹn sắp tới ở phòng tư vấn sắp bỏ."),
                    ...roomsInUseMessages(apiError.details, settings?.booking.rooms ?? []),
                ]);
                jumpToFirstError(["booking.rooms"]);
                toast.error(getErrorMessage(error, "Không lưu được cài đặt."), TOAST_OPTIONS);
                return;
            }
            const { fields, others } = extractSettingsErrors(error, resolveFormField);
            fields.forEach((item) =>
                setError(item.path as SettingsFieldPath, { type: "server", message: item.message }),
            );
            jumpToFirstError(fields.map((item) => item.path));
            setFormError(
                fields.length || others.length ? others : [getErrorMessage(error, "Không lưu được cài đặt.")],
            );
            toast.error(getErrorMessage(error, "Không lưu được cài đặt."), TOAST_OPTIONS);
        },
    });

    const onSubmit = handleSubmit(
        (values) => {
            const payload = buildPayload(values, dirtyFields as Record<string, unknown>);
            if (!Object.keys(payload).length) return;
            setFormError([]);
            saveMutation.mutate(payload);
        },
        (invalid) => {
            const groups = Object.keys(invalid).filter((group) =>
                countErrors(invalid[group as keyof SettingsFormValues]),
            );
            jumpToFirstError(groups.map((group) => `${group}.`));
            toast.error("Còn ô chưa hợp lệ, xem các ô báo đỏ.", TOAST_OPTIONS);
        },
    );

    if (settingsQuery.isPending) {
        return (
            <PageShell>
                <p className="py-12 text-center text-[#7A6A70]">Đang tải cài đặt...</p>
            </PageShell>
        );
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
    const errorCounts = tabErrorCounts(errors);
    const provinceErrors = errors.shipping?.innerProvinces;
    const provinceError =
        provinceErrors?.message ||
        provinceErrors?.root?.message ||
        (Array.isArray(provinceErrors) ? provinceErrors.find((item) => item?.message)?.message : undefined);

    const onTabKey = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
        if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
        event.preventDefault();
        const next = (index + (event.key === "ArrowRight" ? 1 : SETTINGS_TABS.length - 1)) % SETTINGS_TABS.length;
        setTab(SETTINGS_TABS[next].key);
        tabRefs.current[next]?.focus();
    };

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
            <FormProvider {...methods}>
                <form className="space-y-6 pb-24" onSubmit={onSubmit} noValidate>
                    {/* Hàng tab dính ngay dưới dải tiêu đề của khung quản trị (`--admin-topbar-height` do `AdminTopBar` đo,
                        dải đó đổi cao theo bề rộng màn hình) và nằm dưới nó (z-10 < z-20). Lớp bọc nền đặc cùng màu trang,
                        tràn hết lề của <main>: nội dung cuộn qua không lộ ra quanh góc bo hay khe giữa hai dải. */}
                    <div className="sticky top-[var(--admin-topbar-height,0px)] z-10 -mx-4 -my-2 bg-[#FFF7FA] px-4 py-2 md:-mx-6 md:px-6">
                        <div
                            role="tablist"
                            aria-label="Nhóm cài đặt"
                            className="flex gap-1 overflow-x-auto rounded-2xl border border-[#FFE3EC] bg-white p-1.5 shadow-[0_8px_24px_rgba(43,27,36,0.05)]">
                            {SETTINGS_TABS.map((item, index) => {
                                const active = item.key === tab;
                                const count = errorCounts[item.key];
                                return (
                                    <button
                                        key={item.key}
                                        ref={(element) => {
                                            tabRefs.current[index] = element;
                                        }}
                                        type="button"
                                        role="tab"
                                        id={`settings-tab-${item.key}`}
                                        aria-selected={active}
                                        aria-controls={`settings-panel-${item.key}`}
                                        tabIndex={active ? 0 : -1}
                                        onClick={() => setTab(item.key)}
                                        onKeyDown={(event) => onTabKey(event, index)}
                                        className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-xl px-4 text-sm font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#F999B7] ${
                                            active
                                                ? "bg-[#F999B7] text-white"
                                                : "text-[#7A6A70] hover:bg-[#FFF7FA] hover:text-[#2B1B24]"
                                        }`}>
                                        {item.label}
                                        {count ? (
                                            <span
                                                className={`grid h-5 min-w-5 place-items-center rounded-full px-1 text-[11px] font-bold ${
                                                    active ? "bg-white text-[#E11D48]" : "bg-[#E11D48] text-white"
                                                }`}>
                                                {count}
                                                <span className="sr-only"> lỗi</span>
                                            </span>
                                        ) : null}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {formError.length ? (
                        <div role="alert" className="rounded-2xl border border-[#FFD4E1] bg-white p-4 text-sm text-[#E11D48]">
                            {formError.map((line) => (
                                <p key={line}>{line}</p>
                            ))}
                        </div>
                    ) : null}

                    <TabPanel id="shop" active={tab}>
                        <Section
                            icon={Store}
                            title="Thông tin cửa hàng"
                            description="Hiện ở đầu trang, chân trang, trang Hệ thống cửa hàng, chính sách và email gửi khách.">
                            <Field label="Tên cửa hàng" error={errors.shop?.name?.message}>
                                <input {...register("shop.name")} className="admin-input" />
                            </Field>
                            <Field label="Hotline" error={errors.shop?.hotline?.message}>
                                <input {...register("shop.hotline")} className="admin-input" inputMode="tel" />
                            </Field>
                            <Field label="Địa chỉ" error={errors.shop?.address?.message} wide>
                                <input {...register("shop.address")} className="admin-input" />
                            </Field>
                            <Field
                                label="Email liên hệ"
                                hint="Cũng là địa chỉ khách trả lời (Reply-To) của mọi email."
                                error={errors.shop?.email?.message}>
                                <input {...register("shop.email")} className="admin-input" type="email" />
                            </Field>
                            <Field
                                label="Giờ mở cửa"
                                hint="Ghi như khách sẽ đọc, ví dụ: 09:00 - 21:00 hằng ngày."
                                error={errors.shop?.openingHours?.message}>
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

                        <Section
                            icon={ShieldCheck}
                            title="Dải cam kết ở chân trang"
                            description="Tối đa 6 ô (biểu tượng, tiêu đề, dòng phụ). Không có ô nào thì dải này ẩn."
                            columns={false}>
                            <HighlightsEditor />
                        </Section>

                        <Section
                            icon={LayoutGrid}
                            title="Danh mục nổi bật ở trang chủ"
                            description={`Tối đa ${SHOP_FEATURED_CATEGORIES_MAX} ô theo thứ tự hiển thị (danh mục, tên, icon). Không có ô nào thì trang chủ tự chọn các danh mục bán chạy.`}
                            columns={false}>
                            <FeaturedCategoriesEditor />
                        </Section>

                        <Section icon={Share2} title="Mạng xã hội" description="Link hiện ở chân trang; để trống thì ẩn biểu tượng đó.">
                            {SHOP_SOCIAL_KEYS.map((key) => {
                                const { label, icon: Icon } = SOCIAL_LINKS[key];
                                return (
                                    <Field key={key} label={label} error={errors.shop?.socials?.[key]?.message}>
                                        <div className="relative">
                                            <Icon
                                                size={17}
                                                className="absolute left-4 top-1/2 -translate-y-1/2 text-[#7A6A70]"
                                                aria-hidden="true"
                                            />
                                            <input
                                                {...register(`shop.socials.${key}`)}
                                                type="url"
                                                maxLength={SHOP_SOCIAL_URL_MAX}
                                                placeholder="https://…"
                                                className="admin-input has-left-icon"
                                            />
                                        </div>
                                    </Field>
                                );
                            })}
                        </Section>

                        <Section
                            icon={Megaphone}
                            title="Dòng chữ chạy đầu trang"
                            description="Tối đa 5 câu, mỗi câu tối đa 120 ký tự. Không có câu nào thì dòng chạy ẩn."
                            columns={false}>
                            <AnnouncementsEditor />
                        </Section>
                    </TabPanel>

                    <TabPanel id="shipping" active={tab}>
                        <Section icon={Truck} title="Phí giao hàng" description="Phí tính lúc thanh toán; đơn đạt ngưỡng được miễn phí giao.">
                            <Field
                                label="Phí giao nội thành (đ)"
                                hint={moneyHint(shipping?.innerHcmFee)}
                                error={errors.shipping?.innerHcmFee?.message}>
                                <input
                                    {...register("shipping.innerHcmFee", { valueAsNumber: true })}
                                    className="admin-input"
                                    type="number"
                                    min={0}
                                    max={SETTINGS_MONEY_MAX}
                                    step={1000}
                                />
                            </Field>
                            <Field
                                label="Phí giao tỉnh khác (đ)"
                                hint={moneyHint(shipping?.nationwideFee)}
                                error={errors.shipping?.nationwideFee?.message}>
                                <input
                                    {...register("shipping.nationwideFee", { valueAsNumber: true })}
                                    className="admin-input"
                                    type="number"
                                    min={0}
                                    max={SETTINGS_MONEY_MAX}
                                    step={1000}
                                />
                            </Field>
                            <Field
                                label="Miễn phí giao cho đơn từ (đ)"
                                hint={moneyHint(shipping?.freeShippingThreshold)}
                                error={errors.shipping?.freeShippingThreshold?.message}>
                                <input
                                    {...register("shipping.freeShippingThreshold", { valueAsNumber: true })}
                                    className="admin-input"
                                    type="number"
                                    min={0}
                                    max={SETTINGS_MONEY_MAX}
                                    step={1000}
                                />
                            </Field>
                        </Section>

                        <Section
                            icon={MapPinned}
                            title="Nội thành và thời gian giao"
                            description="Tỉnh nào tính là nội thành (phí và số ngày giao nội thành); số ngày giao dự kiến hiện cho khách.">
                            <div className="md:col-span-2">
                                <p className="mb-1 text-sm font-semibold text-[#2B1B24]">Tên tỉnh tính là nội thành</p>
                                <Controller
                                    control={control}
                                    name="shipping.innerProvinces"
                                    render={({ field, fieldState }) => (
                                        <TagInput
                                            value={field.value ?? []}
                                            onChange={field.onChange}
                                            max={SHIPPING_INNER_PROVINCES_MAX}
                                            maxLength={SHIPPING_PROVINCE_MAX_LENGTH}
                                            placeholder="Gõ tên rồi nhấn Enter, ví dụ: Hồ Chí Minh"
                                            invalid={Boolean(fieldState.error)}
                                            label="Thêm tên tỉnh nội thành"
                                        />
                                    )}
                                />
                                <FieldMessage
                                    error={provinceError}
                                    hint="Nhập mọi cách viết khách hay dùng (Hồ Chí Minh, HCM, TPHCM, SG…), không phân biệt dấu và hoa thường. Tên một từ (ví dụ SG) phải trùng nguyên một từ trong tên tỉnh."
                                />
                            </div>
                            <DayRangeFields name="innerDays" label="Số ngày giao nội thành" />
                            <DayRangeFields name="nationwideDays" label="Số ngày giao tỉnh khác" />
                        </Section>
                    </TabPanel>

                    <TabPanel id="payment" active={tab}>
                        <Section
                            icon={CreditCard}
                            title="Thanh toán"
                            description="Phương thức khách được chọn ở trang thanh toán và thời gian giữ đơn chuyển khoản.">
                            <div className="space-y-4 md:col-span-2">
                                <Controller
                                    control={control}
                                    name="payment.methods.cod"
                                    render={({ field }) => (
                                        <Switch
                                            checked={field.value}
                                            onChange={field.onChange}
                                            label="Thanh toán khi nhận hàng (COD)"
                                            description="Khách trả tiền mặt cho người giao hàng."
                                        />
                                    )}
                                />
                                <Controller
                                    control={control}
                                    name="payment.methods.sepay"
                                    render={({ field }) => (
                                        <Switch
                                            checked={field.value}
                                            onChange={field.onChange}
                                            label="Chuyển khoản qua SePay (mã QR)"
                                            description="Đơn tự xác nhận khi SePay báo đã nhận tiền."
                                        />
                                    )}
                                />
                                <FieldMessage
                                    error={errors.payment?.methods?.cod?.message || errors.payment?.methods?.message}
                                    hint="Phải bật ít nhất một phương thức."
                                />
                            </div>
                            <Field
                                label="Thời gian giữ đơn chờ chuyển khoản (phút)"
                                hint="Từ 5 đến 1.440 phút. Đơn chuyển khoản chưa nhận được tiền sau thời gian này sẽ bị huỷ."
                                error={errors.payment?.holdMinutes?.message}>
                                <input
                                    {...register("payment.holdMinutes", { valueAsNumber: true })}
                                    className="admin-input"
                                    type="number"
                                    min={5}
                                    max={1440}
                                />
                            </Field>
                        </Section>
                    </TabPanel>

                    <TabPanel id="booking" active={tab}>
                        <Section icon={CalendarClock} title="Lịch tư vấn" description="Khung giờ website, trợ lý AI và nhân viên nhận đặt lịch tư vấn.">
                            <Field label="Giờ bắt đầu nhận lịch" error={errors.booking?.open?.message}>
                                <input {...register("booking.open")} className="admin-input" type="time" />
                            </Field>
                            <Field label="Giờ kết thúc nhận lịch" error={errors.booking?.close?.message}>
                                <input {...register("booking.close")} className="admin-input" type="time" />
                            </Field>
                            <Field label="Độ dài một khung giờ" error={errors.booking?.slotMinutes?.message}>
                                <select
                                    {...register("booking.slotMinutes", { setValueAs: (value) => Number(value) })}
                                    className="admin-input">
                                    {SETTINGS_SLOT_MINUTES.map((minutes) => (
                                        <option key={minutes} value={minutes}>
                                            {minutes} phút
                                        </option>
                                    ))}
                                </select>
                            </Field>
                            <Field
                                label="Phải đặt trước ít nhất (phút)"
                                hint="Từ 0 đến 2.880 phút (2 ngày). Cũng là hạn khách tự đổi / huỷ."
                                error={errors.booking?.leadMinutes?.message}>
                                <input
                                    {...register("booking.leadMinutes", { valueAsNumber: true })}
                                    className="admin-input"
                                    type="number"
                                    min={0}
                                    max={2880}
                                />
                            </Field>
                            <Field label="Đặt trước tối đa (ngày)" hint="Từ 1 đến 90 ngày." error={errors.booking?.maxDaysAhead?.message}>
                                <input
                                    {...register("booking.maxDaysAhead", { valueAsNumber: true })}
                                    className="admin-input"
                                    type="number"
                                    min={1}
                                    max={90}
                                />
                            </Field>
                            <Field
                                label="Số lịch còn hiệu lực tối đa của một khách"
                                hint="Từ 1 đến 10."
                                error={errors.booking?.maxActivePerCustomer?.message}>
                                <input
                                    {...register("booking.maxActivePerCustomer", { valueAsNumber: true })}
                                    className="admin-input"
                                    type="number"
                                    min={1}
                                    max={10}
                                />
                            </Field>
                        </Section>

                        <Section
                            icon={DoorOpen}
                            title="Phòng tư vấn"
                            description="Số phòng là số lịch nhận cùng lúc trong một khung giờ (1 – 20 phòng, tên không trùng, tối đa 60 ký tự)."
                            columns={false}>
                            <RoomsEditor />
                        </Section>

                        <Section
                            icon={ListChecks}
                            title="Dịch vụ tư vấn"
                            description="Khách chọn ở bước 1 của trang đặt lịch. Thời lượng là bội của 15 phút và không dài hơn khung giờ nhận lịch. Dịch vụ đã có lịch nên tạm ngừng thay vì xoá."
                            columns={false}>
                            <ServicesEditor savedCodes={savedCodes} />
                        </Section>
                    </TabPanel>

                    <TabPanel id="customers" active={tab}>
                        <Section icon={Award} title="Hạng thành viên" description="Trợ lý AI dùng hạng này khi trò chuyện với khách." columns={false}>
                            <TiersEditor />
                        </Section>
                        <Section icon={Boxes} title="Ngưỡng tồn kho" description="Dùng cho nhãn “sắp hết hàng” và “bán chạy”.">
                            <Field
                                label="Sắp hết hàng khi còn từ 1 tới (sản phẩm)"
                                hint={`Từ 0 đến ${INVENTORY_LOW_STOCK_MAX.toLocaleString("vi-VN")}.`}
                                error={errors.inventory?.lowStockThreshold?.message}>
                                <input
                                    {...register("inventory.lowStockThreshold", { valueAsNumber: true })}
                                    className="admin-input"
                                    type="number"
                                    min={0}
                                    max={INVENTORY_LOW_STOCK_MAX}
                                />
                            </Field>
                            <Field
                                label="Bán chạy khi đã bán từ"
                                hint={`Từ 1 đến ${INVENTORY_BEST_SELLER_MAX.toLocaleString("vi-VN")}.`}
                                error={errors.inventory?.bestSellerMinSold?.message}>
                                <input
                                    {...register("inventory.bestSellerMinSold", { valueAsNumber: true })}
                                    className="admin-input"
                                    type="number"
                                    min={1}
                                    max={INVENTORY_BEST_SELLER_MAX}
                                />
                            </Field>
                        </Section>
                    </TabPanel>

                    <div className="sticky bottom-4 z-10 flex flex-wrap items-center justify-end gap-3 rounded-[20px] border border-[#FFE3EC] bg-white p-4 shadow-[0_16px_38px_rgba(43,27,36,0.08)]">
                        <p className="mr-auto text-sm text-[#7A6A70]">{isDirty ? "Có thay đổi chưa lưu." : "Chưa có thay đổi."}</p>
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
            </FormProvider>
        </PageShell>
    );
}

const moneyHint = (value?: number) =>
    typeof value === "number" && Number.isFinite(value) ? formatShopMoney(value) : undefined;

function TabPanel({ id, active, children }: { id: SettingsTabKey; active: SettingsTabKey; children: ReactNode }) {
    return (
        <div
            role="tabpanel"
            id={`settings-panel-${id}`}
            aria-labelledby={`settings-tab-${id}`}
            hidden={id !== active}
            className="space-y-6">
            {children}
        </div>
    );
}

function DayRangeFields({ name, label }: { name: "innerDays" | "nationwideDays"; label: string }) {
    const { register, formState } = useFormContext<SettingsFormValues>();
    const error = formState.errors.shipping?.[name];
    return (
        <fieldset className="min-w-0">
            <legend className="mb-1 text-sm font-semibold text-[#2B1B24]">{label}</legend>
            <div className="flex items-center gap-2">
                <input
                    {...register(`shipping.${name}.min`, { valueAsNumber: true })}
                    type="number"
                    min={0}
                    max={SHIPPING_DAYS_MAX}
                    aria-label={`${label}: ít nhất`}
                    className="admin-input"
                />
                <span className="text-[#7A6A70]" aria-hidden="true">
                    –
                </span>
                <input
                    {...register(`shipping.${name}.max`, { valueAsNumber: true })}
                    type="number"
                    min={0}
                    max={SHIPPING_DAYS_MAX}
                    aria-label={`${label}: nhiều nhất`}
                    className="admin-input"
                />
                <span className="shrink-0 text-sm text-[#7A6A70]">ngày</span>
            </div>
            <FieldMessage
                error={error?.min?.message || error?.max?.message || error?.message}
                hint="0 là giao trong ngày; tối đa 30."
            />
        </fieldset>
    );
}

// Tiêu đề và mô tả trang nằm ở dải đầu khung quản trị (`adminNav.ts`); ở đây chỉ còn dòng phụ (lần lưu gần nhất…).
function PageShell({ meta, children }: { meta?: ReactNode; children: ReactNode }) {
    return (
        <div className="min-w-0 space-y-6">
            {meta ? <div>{meta}</div> : null}
            {children}
        </div>
    );
}
