"use client";

import { Controller, useFieldArray, useFormContext, useWatch } from "react-hook-form";
import { ArrowDown, ArrowUp, ArrowDownWideNarrow, Plus, Trash2 } from "lucide-react";
import { HIGHLIGHT_ICONS } from "../../layout/shopIcons";
import { fillThreshold, formatShopMoney, formatThresholdMoney } from "../../../services/shopService";
import {
    BOOKING_ROOM_NAME_MAX,
    BOOKING_ROOMS_MAX,
    BOOKING_SERVICE_MINUTES_MAX,
    BOOKING_SERVICE_MINUTES_MIN,
    BOOKING_SERVICE_MINUTES_STEP,
    BOOKING_SERVICE_PREPARE_MAX,
    BOOKING_SERVICES_MAX,
    LOYALTY_TIERS_MAX,
    SETTINGS_THRESHOLD_TOKEN,
    SHOP_ANNOUNCEMENT_MAX_LENGTH,
    SHOP_ANNOUNCEMENTS_MAX,
    SHOP_HIGHLIGHT_ICONS,
    SHOP_HIGHLIGHT_SUBTITLE_MAX,
    SHOP_HIGHLIGHT_TITLE_MAX,
    SHOP_HIGHLIGHTS_MAX,
    type ShopHighlightIcon,
} from "../../../types/settings";
import type { SettingsFormValues } from "./settingsSchema";
import { AddButton, FieldMessage, RowButton, Switch } from "./SettingsFields";

// Các ô dạng danh sách của trang Cài đặt (thêm / xoá / sắp xếp bằng nút lên xuống, không kéo thả).

const ICON_LABEL: Record<ShopHighlightIcon, string> = {
    truck: "Xe giao hàng",
    gift: "Quà tặng",
    receipt: "Hoá đơn",
    lipstick: "Thỏi son",
    refresh: "Đổi trả",
    shield: "Khiên bảo đảm",
    sparkles: "Lấp lánh",
    clock: "Đồng hồ",
    phone: "Điện thoại",
    heart: "Trái tim",
};

type ArrayError = { root?: { message?: string }; message?: string } | undefined;
const arrayMessage = (error: unknown) => {
    const value = error as ArrayError;
    return value?.root?.message || value?.message || undefined;
};

const inputClass = "admin-input";
const textareaClass = "admin-input h-auto py-2 leading-6";

function useThreshold() {
    const { control } = useFormContext<SettingsFormValues>();
    const threshold = useWatch({ control, name: "shipping.freeShippingThreshold" });
    return typeof threshold === "number" && Number.isFinite(threshold) ? threshold : 0;
}

/** Hướng dẫn chèn `{ngưỡng}`: hiện cả giá trị đang có để admin thấy câu sẽ ra sao. */
export function ThresholdGuide() {
    const threshold = useThreshold();
    return (
        <p className="rounded-xl bg-[#FFF7FA] px-3 py-2 text-xs leading-5 text-[#574650] ring-1 ring-[#FFE3EC]">
            Gõ <code className="rounded bg-white px-1 font-semibold text-[#D84478]">{SETTINGS_THRESHOLD_TOKEN}</code> ở bất kỳ
            đâu trong câu để website tự thay bằng ngưỡng miễn phí giao hàng (tab Giao hàng, hiện là{" "}
            <strong>{formatThresholdMoney(threshold)}</strong>). Đổi ngưỡng thì câu tự đổi theo.
        </p>
    );
}

function TokenButton({ onClick }: { onClick: () => void }) {
    return (
        <button
            type="button"
            onClick={onClick}
            className="shrink-0 rounded-lg border border-[#FFD4E1] px-2 py-1 text-xs font-semibold text-[#D84478] outline-none hover:bg-[#FFF0F5] focus-visible:ring-2 focus-visible:ring-[#F999B7]">
            + {SETTINGS_THRESHOLD_TOKEN}
        </button>
    );
}

export function HighlightsEditor() {
    const { control, register, setValue, getValues, formState } = useFormContext<SettingsFormValues>();
    const { fields, append, remove, move } = useFieldArray({ control, name: "shop.highlights" });
    const items = useWatch({ control, name: "shop.highlights" }) ?? [];
    const threshold = useThreshold();
    const errors = formState.errors.shop?.highlights;

    const appendToken = (path: `shop.highlights.${number}.title` | `shop.highlights.${number}.subtitle`) => {
        const current = getValues(path) || "";
        setValue(path, `${current}${current && !current.endsWith(" ") ? " " : ""}${SETTINGS_THRESHOLD_TOKEN}`, {
            shouldDirty: true,
        });
    };

    return (
        <div className="space-y-3">
            <ThresholdGuide />
            {fields.length ? (
                <ol className="space-y-3">
                    {fields.map((field, index) => {
                        const itemErrors = errors?.[index];
                        return (
                            <li key={field.id} className="rounded-2xl border border-[#F1E7EC] bg-[#FFFCFD] p-4">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <p className="text-sm font-bold text-[#2B1B24]">Ô {index + 1}</p>
                                    <div className="flex gap-1.5">
                                        <RowButton label="Đưa lên" onClick={() => move(index, index - 1)} disabled={index === 0}>
                                            <ArrowUp size={16} />
                                        </RowButton>
                                        <RowButton
                                            label="Đưa xuống"
                                            onClick={() => move(index, index + 1)}
                                            disabled={index === fields.length - 1}>
                                            <ArrowDown size={16} />
                                        </RowButton>
                                        <RowButton label={`Xoá ô ${index + 1}`} onClick={() => remove(index)} danger>
                                            <Trash2 size={16} />
                                        </RowButton>
                                    </div>
                                </div>
                                <div className="mt-3 grid gap-4 lg:grid-cols-[auto_minmax(0,1fr)]">
                                    <Controller
                                        control={control}
                                        name={`shop.highlights.${index}.icon`}
                                        render={({ field: iconField }) => (
                                            <div>
                                                <p className="mb-1 text-sm font-semibold text-[#2B1B24]" id={`highlight-icon-${field.id}`}>
                                                    Biểu tượng
                                                </p>
                                                <div
                                                    role="group"
                                                    aria-labelledby={`highlight-icon-${field.id}`}
                                                    className="grid w-max grid-cols-5 gap-1.5">
                                                    {SHOP_HIGHLIGHT_ICONS.map((icon) => {
                                                        const Icon = HIGHLIGHT_ICONS[icon];
                                                        const active = iconField.value === icon;
                                                        return (
                                                            <button
                                                                key={icon}
                                                                type="button"
                                                                aria-pressed={active}
                                                                aria-label={ICON_LABEL[icon]}
                                                                title={ICON_LABEL[icon]}
                                                                onClick={() => iconField.onChange(icon)}
                                                                className={`grid h-10 w-10 place-items-center rounded-xl border outline-none focus-visible:ring-2 focus-visible:ring-[#F999B7] ${
                                                                    active
                                                                        ? "border-[#F06C98] bg-[#F06C98] text-white"
                                                                        : "border-[#EADDE2] bg-white text-[#574650] hover:border-[#F999B7]"
                                                                }`}>
                                                                <Icon size={20} strokeWidth={1.8} aria-hidden="true" />
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                                <FieldMessage error={itemErrors?.icon?.message} />
                                            </div>
                                        )}
                                    />
                                    <div className="grid min-w-0 gap-3">
                                        <label className="block min-w-0">
                                            <span className="mb-1 flex items-center justify-between gap-2 text-sm font-semibold text-[#2B1B24]">
                                                Tiêu đề
                                                <TokenButton onClick={() => appendToken(`shop.highlights.${index}.title`)} />
                                            </span>
                                            <input
                                                {...register(`shop.highlights.${index}.title`)}
                                                maxLength={SHOP_HIGHLIGHT_TITLE_MAX}
                                                className={inputClass}
                                                placeholder="Ví dụ: Giao hàng miễn phí"
                                            />
                                            <FieldMessage error={itemErrors?.title?.message} />
                                        </label>
                                        <label className="block min-w-0">
                                            <span className="mb-1 flex items-center justify-between gap-2 text-sm font-semibold text-[#2B1B24]">
                                                Dòng phụ <span className="mr-auto font-normal text-[#7A6A70]">(không bắt buộc)</span>
                                                <TokenButton onClick={() => appendToken(`shop.highlights.${index}.subtitle`)} />
                                            </span>
                                            <input
                                                {...register(`shop.highlights.${index}.subtitle`)}
                                                maxLength={SHOP_HIGHLIGHT_SUBTITLE_MAX}
                                                className={inputClass}
                                                placeholder={`Ví dụ: Đơn từ ${SETTINGS_THRESHOLD_TOKEN}`}
                                            />
                                            <FieldMessage error={itemErrors?.subtitle?.message} />
                                        </label>
                                    </div>
                                </div>
                            </li>
                        );
                    })}
                </ol>
            ) : (
                <p className="rounded-2xl border border-dashed border-[#FFD4E1] p-4 text-center text-sm text-[#7A6A70]">
                    Chưa có ô nào: dải cam kết ở chân trang đang ẩn.
                </p>
            )}
            <FieldMessage error={arrayMessage(errors)} />
            <div className="flex flex-wrap items-center justify-between gap-3">
                <AddButton
                    onClick={() => append({ icon: "sparkles", title: "", subtitle: "" })}
                    disabled={fields.length >= SHOP_HIGHLIGHTS_MAX}>
                    <Plus size={16} aria-hidden="true" /> Thêm ô ({fields.length}/{SHOP_HIGHLIGHTS_MAX})
                </AddButton>
            </div>
            {items.some((item) => item?.title?.trim()) ? (
                <div>
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#7A6A70]">Xem trước</p>
                    <ul className="grid gap-2 rounded-2xl bg-[#FFF5F8] p-3 sm:grid-cols-2 xl:grid-cols-3" aria-label="Xem trước dải cam kết">
                        {items.map((item, index) => {
                            if (!item?.title?.trim()) return null;
                            const Icon = HIGHLIGHT_ICONS[item.icon] ?? HIGHLIGHT_ICONS.sparkles;
                            return (
                                <li key={index} className="flex items-center gap-3 rounded-xl bg-white px-3 py-2">
                                    <Icon size={22} strokeWidth={1.8} className="shrink-0 text-[#F06C98]" aria-hidden="true" />
                                    <span className="min-w-0">
                                        <strong className="block truncate text-sm text-[#2B1B24]">{fillThreshold(item.title, threshold)}</strong>
                                        {item.subtitle?.trim() ? (
                                            <span className="block truncate text-xs text-[#7A6A70]">{fillThreshold(item.subtitle, threshold)}</span>
                                        ) : null}
                                    </span>
                                </li>
                            );
                        })}
                    </ul>
                </div>
            ) : null}
        </div>
    );
}

export function AnnouncementsEditor() {
    const { control, register, setValue, getValues, formState } = useFormContext<SettingsFormValues>();
    const { fields, append, remove, move } = useFieldArray({ control, name: "shop.announcements" });
    const items = useWatch({ control, name: "shop.announcements" }) ?? [];
    const threshold = useThreshold();
    const errors = formState.errors.shop?.announcements;

    return (
        <div className="space-y-3">
            <ThresholdGuide />
            {fields.length ? (
                <ol className="space-y-2">
                    {fields.map((field, index) => {
                        const text = items[index]?.value ?? "";
                        return (
                            <li key={field.id}>
                                <div className="flex items-start gap-2">
                                    <span className="mt-3 w-5 shrink-0 text-right text-sm font-semibold text-[#9A8890]">{index + 1}.</span>
                                    <div className="min-w-0 flex-1">
                                        <input
                                            {...register(`shop.announcements.${index}.value`)}
                                            maxLength={SHOP_ANNOUNCEMENT_MAX_LENGTH}
                                            aria-label={`Dòng chữ chạy ${index + 1}`}
                                            className={inputClass}
                                            placeholder="Ví dụ: Miễn phí giao hàng cho đơn từ {ngưỡng}"
                                        />
                                        <FieldMessage
                                            error={errors?.[index]?.value?.message}
                                            hint={
                                                text.includes(SETTINGS_THRESHOLD_TOKEN)
                                                    ? `Hiển thị: ${fillThreshold(text, threshold)}`
                                                    : `${text.length}/${SHOP_ANNOUNCEMENT_MAX_LENGTH} ký tự`
                                            }
                                        />
                                    </div>
                                    <div className="mt-1.5 flex gap-1.5">
                                        <TokenButton
                                            onClick={() => {
                                                const current = getValues(`shop.announcements.${index}.value`) || "";
                                                setValue(
                                                    `shop.announcements.${index}.value`,
                                                    `${current}${current && !current.endsWith(" ") ? " " : ""}${SETTINGS_THRESHOLD_TOKEN}`,
                                                    { shouldDirty: true },
                                                );
                                            }}
                                        />
                                        <RowButton label="Đưa lên" onClick={() => move(index, index - 1)} disabled={index === 0}>
                                            <ArrowUp size={16} />
                                        </RowButton>
                                        <RowButton
                                            label="Đưa xuống"
                                            onClick={() => move(index, index + 1)}
                                            disabled={index === fields.length - 1}>
                                            <ArrowDown size={16} />
                                        </RowButton>
                                        <RowButton label={`Xoá dòng ${index + 1}`} onClick={() => remove(index)} danger>
                                            <Trash2 size={16} />
                                        </RowButton>
                                    </div>
                                </div>
                            </li>
                        );
                    })}
                </ol>
            ) : (
                <p className="rounded-2xl border border-dashed border-[#FFD4E1] p-4 text-center text-sm text-[#7A6A70]">
                    Chưa có dòng nào: dòng chữ chạy đầu trang đang ẩn.
                </p>
            )}
            <FieldMessage error={arrayMessage(errors)} />
            <AddButton onClick={() => append({ value: "" })} disabled={fields.length >= SHOP_ANNOUNCEMENTS_MAX}>
                <Plus size={16} aria-hidden="true" /> Thêm dòng ({fields.length}/{SHOP_ANNOUNCEMENTS_MAX})
            </AddButton>
        </div>
    );
}

/**
 * Phòng tư vấn (`booking.rooms`): thêm / xoá / đổi tên / sắp xếp. Lịch hẹn gắn theo SỐ THỨ TỰ phòng (ghế), nên đổi tên
 * giữ nguyên lịch; đưa lên / xuống hay xoá phòng ở giữa làm lịch đã đặt mang tên phòng ở vị trí mới.
 */
export function RoomsEditor() {
    const { control, register, formState, getValues } = useFormContext<SettingsFormValues>();
    const { fields, append, remove, move } = useFieldArray({ control, name: "booking.rooms" });
    const items = useWatch({ control, name: "booking.rooms" }) ?? [];
    const errors = formState.errors.booking?.rooms;

    const nextName = () => {
        const taken = new Set(getValues("booking.rooms").map((room) => room.value.trim().toLowerCase()));
        let index = fields.length + 1;
        while (taken.has(`phòng tư vấn ${index}`)) index += 1;
        return `Phòng tư vấn ${index}`;
    };

    return (
        <div className="space-y-3">
            <p className="rounded-xl bg-[#FFF7FA] px-3 py-2 text-xs leading-5 text-[#574650] ring-1 ring-[#FFE3EC]">
                Mỗi phòng nhận <strong>một lịch</strong> cùng lúc, nên số phòng là số lịch tối đa trong một khung giờ. Tên phòng hiện
                trên lịch của nhân viên và trong email gửi khách. Lịch đã đặt gắn theo <strong>thứ tự phòng</strong> (phòng 1, 2…):
                đổi tên thì lịch giữ nguyên; sắp xếp lại hay xoá phòng ở giữa thì lịch cũ mang tên phòng ở vị trí mới.
            </p>
            <ol className="space-y-2">
                {fields.map((field, index) => {
                    const value = items[index]?.value ?? "";
                    return (
                        <li key={field.id}>
                            <div className="flex items-start gap-2">
                                <span className="mt-3 w-6 shrink-0 text-right text-sm font-semibold text-[#9A8890]">{index + 1}.</span>
                                <div className="min-w-0 flex-1">
                                    <input
                                        {...register(`booking.rooms.${index}.value`)}
                                        maxLength={BOOKING_ROOM_NAME_MAX}
                                        aria-label={`Tên phòng tư vấn ${index + 1}`}
                                        className={inputClass}
                                        placeholder="Ví dụ: Phòng tư vấn 1"
                                    />
                                    <FieldMessage
                                        error={errors?.[index]?.value?.message}
                                        hint={value.length > BOOKING_ROOM_NAME_MAX - 10 ? `${value.length}/${BOOKING_ROOM_NAME_MAX} ký tự` : undefined}
                                    />
                                </div>
                                <div className="mt-1.5 flex gap-1.5">
                                    <RowButton label={`Đưa phòng ${index + 1} lên`} onClick={() => move(index, index - 1)} disabled={index === 0}>
                                        <ArrowUp size={16} />
                                    </RowButton>
                                    <RowButton
                                        label={`Đưa phòng ${index + 1} xuống`}
                                        onClick={() => move(index, index + 1)}
                                        disabled={index === fields.length - 1}>
                                        <ArrowDown size={16} />
                                    </RowButton>
                                    <RowButton
                                        label={`Xoá phòng ${index + 1}`}
                                        onClick={() => remove(index)}
                                        disabled={fields.length <= 1}
                                        danger>
                                        <Trash2 size={16} />
                                    </RowButton>
                                </div>
                            </div>
                        </li>
                    );
                })}
            </ol>
            <FieldMessage error={arrayMessage(errors)} />
            <AddButton onClick={() => append({ value: nextName() })} disabled={fields.length >= BOOKING_ROOMS_MAX}>
                <Plus size={16} aria-hidden="true" /> Thêm phòng ({fields.length}/{BOOKING_ROOMS_MAX})
            </AddButton>
        </div>
    );
}

const MINUTE_OPTIONS = Array.from(
    { length: (BOOKING_SERVICE_MINUTES_MAX - BOOKING_SERVICE_MINUTES_MIN) / BOOKING_SERVICE_MINUTES_STEP + 1 },
    (_, index) => BOOKING_SERVICE_MINUTES_MIN + index * BOOKING_SERVICE_MINUTES_STEP,
);

/** Dịch vụ tư vấn. `savedCodes`: mã đã lưu — không sửa được (lịch hẹn cũ lưu theo mã), chỉ dịch vụ mới nhập mã. */
export function ServicesEditor({ savedCodes }: { savedCodes: Set<string> }) {
    const { control, register, formState } = useFormContext<SettingsFormValues>();
    const { fields, append, remove, move } = useFieldArray({ control, name: "booking.services" });
    const items = useWatch({ control, name: "booking.services" }) ?? [];
    const errors = formState.errors.booking?.services;

    return (
        <div className="space-y-3">
            <ol className="space-y-3">
                {fields.map((field, index) => {
                    const itemErrors = errors?.[index];
                    const locked = savedCodes.has(field.code);
                    const active = items[index]?.active ?? field.active;
                    return (
                        <li
                            key={field.id}
                            className={`rounded-2xl border p-4 ${active ? "border-[#F1E7EC] bg-[#FFFCFD]" : "border-dashed border-[#E6DDE1] bg-[#FAF8F9]"}`}>
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <Controller
                                    control={control}
                                    name={`booking.services.${index}.active`}
                                    render={({ field: activeField }) => (
                                        <Switch
                                            checked={activeField.value}
                                            onChange={activeField.onChange}
                                            label={activeField.value ? "Đang nhận lịch" : "Tạm ngừng nhận lịch"}
                                            description={activeField.value ? undefined : "Lịch đã đặt vẫn giữ; khách không đặt mới được."}
                                        />
                                    )}
                                />
                                <div className="flex gap-1.5">
                                    <RowButton label="Đưa lên" onClick={() => move(index, index - 1)} disabled={index === 0}>
                                        <ArrowUp size={16} />
                                    </RowButton>
                                    <RowButton
                                        label="Đưa xuống"
                                        onClick={() => move(index, index + 1)}
                                        disabled={index === fields.length - 1}>
                                        <ArrowDown size={16} />
                                    </RowButton>
                                    <RowButton
                                        label={`Xoá dịch vụ ${index + 1}`}
                                        onClick={() => remove(index)}
                                        disabled={fields.length <= 1}
                                        danger>
                                        <Trash2 size={16} />
                                    </RowButton>
                                </div>
                            </div>
                            <div className="mt-3 grid gap-3 md:grid-cols-[180px_minmax(0,1fr)_150px]">
                                <label className="block min-w-0">
                                    <span className="mb-1 block text-sm font-semibold text-[#2B1B24]">Mã</span>
                                    <input
                                        {...register(`booking.services.${index}.code`)}
                                        readOnly={locked}
                                        aria-readonly={locked}
                                        className={`${inputClass} font-mono ${locked ? "cursor-default bg-[#FFF7FA] text-[#7A6A70]" : ""}`}
                                        placeholder="vi_du_ma"
                                    />
                                    <FieldMessage
                                        error={itemErrors?.code?.message}
                                        hint={locked ? "Mã cố định, không sửa." : "a-z, 0-9, dấu _; lưu rồi không đổi được."}
                                    />
                                </label>
                                <label className="block min-w-0">
                                    <span className="mb-1 block text-sm font-semibold text-[#2B1B24]">Tên dịch vụ</span>
                                    <input {...register(`booking.services.${index}.name`)} className={inputClass} />
                                    <FieldMessage error={itemErrors?.name?.message} />
                                </label>
                                <label className="block min-w-0">
                                    <span className="mb-1 block text-sm font-semibold text-[#2B1B24]">Thời lượng</span>
                                    <select
                                        {...register(`booking.services.${index}.minutes`, { setValueAs: (value) => Number(value) })}
                                        className={inputClass}>
                                        {MINUTE_OPTIONS.map((minutes) => (
                                            <option key={minutes} value={minutes}>
                                                {minutes} phút
                                            </option>
                                        ))}
                                    </select>
                                    <FieldMessage error={itemErrors?.minutes?.message} />
                                </label>
                            </div>
                            <div className="mt-3 grid gap-3 md:grid-cols-2">
                                <label className="block min-w-0">
                                    <span className="mb-1 block text-sm font-semibold text-[#2B1B24]">Mô tả ngắn</span>
                                    <textarea {...register(`booking.services.${index}.description`)} rows={3} className={textareaClass} />
                                    <FieldMessage error={itemErrors?.description?.message} hint="Hiện trên thẻ chọn dịch vụ ở trang đặt lịch." />
                                </label>
                                <label className="block min-w-0">
                                    <span className="mb-1 block text-sm font-semibold text-[#2B1B24]">Dặn chuẩn bị</span>
                                    <textarea
                                        {...register(`booking.services.${index}.prepareText`)}
                                        rows={3}
                                        className={textareaClass}
                                        placeholder={"Mỗi dòng một câu"}
                                    />
                                    <FieldMessage
                                        error={itemErrors?.prepareText?.message}
                                        hint={`Mỗi dòng một câu, tối đa ${BOOKING_SERVICE_PREPARE_MAX} câu.`}
                                    />
                                </label>
                            </div>
                        </li>
                    );
                })}
            </ol>
            <FieldMessage error={arrayMessage(errors)} />
            <AddButton
                onClick={() => append({ code: "", name: "", minutes: 30, description: "", prepareText: "", active: true })}
                disabled={fields.length >= BOOKING_SERVICES_MAX}>
                <Plus size={16} aria-hidden="true" /> Thêm dịch vụ
            </AddButton>
        </div>
    );
}

export function TiersEditor() {
    const { control, register, formState, getValues } = useFormContext<SettingsFormValues>();
    const { fields, append, remove, move, replace } = useFieldArray({ control, name: "loyalty.tiers" });
    const items = useWatch({ control, name: "loyalty.tiers" }) ?? [];
    const errors = formState.errors.loyalty?.tiers;

    return (
        <div className="space-y-3">
            <p className="rounded-xl bg-[#FFF7FA] px-3 py-2 text-xs leading-5 text-[#574650] ring-1 ring-[#FFE3EC]">
                Khách có tổng chi (đơn đã hoàn thành) từ mức của hạng trở lên thì thuộc hạng đó. Xếp từ hạng cao nhất xuống;
                hạng cuối cùng phải từ <strong>0 đ</strong> để khách nào cũng có hạng.
            </p>
            <ol className="space-y-2">
                {fields.map((field, index) => {
                    const itemErrors = errors?.[index];
                    const spent = items[index]?.minSpent;
                    return (
                        <li key={field.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 sm:grid-cols-[minmax(0,1fr)_220px_auto]">
                            <label className="col-start-1 row-start-1 block min-w-0">
                                <span className="mb-1 block text-xs font-semibold text-[#574650]">Hạng {index + 1}</span>
                                <input {...register(`loyalty.tiers.${index}.name`)} className={inputClass} placeholder="Tên hạng" />
                                <FieldMessage error={itemErrors?.name?.message} />
                            </label>
                            <label className="col-span-2 block min-w-0 sm:col-span-1 sm:col-start-2 sm:row-start-1">
                                <span className="mb-1 block text-xs font-semibold text-[#574650]">Tổng chi từ (đ)</span>
                                <input
                                    {...register(`loyalty.tiers.${index}.minSpent`, { valueAsNumber: true })}
                                    type="number"
                                    min={0}
                                    step={100000}
                                    className={inputClass}
                                    placeholder="Tổng chi từ (đ)"
                                />
                                <FieldMessage
                                    error={itemErrors?.minSpent?.message}
                                    hint={typeof spent === "number" && Number.isFinite(spent) ? `Từ ${formatShopMoney(spent)}` : undefined}
                                />
                            </label>
                            <div className="col-start-2 row-start-1 flex gap-1.5 self-start pt-5 sm:col-start-3">
                                <RowButton label="Đưa lên" onClick={() => move(index, index - 1)} disabled={index === 0}>
                                    <ArrowUp size={16} />
                                </RowButton>
                                <RowButton
                                    label="Đưa xuống"
                                    onClick={() => move(index, index + 1)}
                                    disabled={index === fields.length - 1}>
                                    <ArrowDown size={16} />
                                </RowButton>
                                <RowButton
                                    label={`Xoá hạng ${index + 1}`}
                                    onClick={() => remove(index)}
                                    disabled={fields.length <= 1}
                                    danger>
                                    <Trash2 size={16} />
                                </RowButton>
                            </div>
                        </li>
                    );
                })}
            </ol>
            <FieldMessage error={arrayMessage(errors)} />
            <div className="flex flex-wrap gap-2">
                <AddButton onClick={() => append({ name: "", minSpent: 0 })} disabled={fields.length >= LOYALTY_TIERS_MAX}>
                    <Plus size={16} aria-hidden="true" /> Thêm hạng
                </AddButton>
                <AddButton
                    onClick={() =>
                        replace(
                            [...getValues("loyalty.tiers")].sort(
                                (a, b) => (Number(b.minSpent) || 0) - (Number(a.minSpent) || 0),
                            ),
                        )
                    }
                    disabled={fields.length < 2}>
                    <ArrowDownWideNarrow size={16} aria-hidden="true" /> Xếp giảm dần theo mức chi
                </AddButton>
            </div>
        </div>
    );
}
