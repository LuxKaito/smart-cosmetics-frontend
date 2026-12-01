"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { X } from "lucide-react";
import { useModalDialog } from "../../../hooks/useModalDialog";
import { bannerErrorMessage, fromVnInputValue, SLOT_FULL_HINT, toVnInputValue } from "../../../lib/content/bannerSlots";
import {
    BEST_SELLER_TABS,
    bestSellerTabHref,
    bestSellerTabOf,
    hotLinkTarget,
} from "../../../lib/content/homeBannerLinks";
import { adminContentService } from "../../../services/adminContentService";
import type { AdminBanner, AdminBannerPayload, BannerSlot } from "../../../types/content";
import ImageCropField from "./ImageCropField";
import LinkPicker from "./LinkPicker";
import { isSafeLink } from "./contentFormUtils";

const CAPTION_MAX = 120;

/** Luật liên kết theo ô, khớp catalog: HOT = danh mục / thương hiệu, BESTSELLER = tab, ô khác = đường dẫn an toàn. */
const linkRule = (slot: Pick<BannerSlot, "requiresCollectionLink" | "requiresTabLink">) => {
    if (slot.requiresTabLink) {
        return { test: (value: string) => bestSellerTabOf(value) !== null, message: "Chọn tab cho ảnh này." };
    }
    if (slot.requiresCollectionLink) {
        return {
            test: (value: string) => hotLinkTarget(value) !== null,
            message: "Chọn một danh mục hoặc thương hiệu cho thẻ này.",
        };
    }
    return {
        test: (value: string) => !value || isSafeLink(value),
        message: "Liên kết phải bắt đầu bằng http://, https:// hoặc / (ví dụ /collections/all).",
    };
};

const makeSchema = (slot: Pick<BannerSlot, "requiresCollectionLink" | "requiresTabLink">) =>
    z
        .object({
            title: z.string().trim().min(1, "Nhập tiêu đề (dùng làm mô tả ảnh).").max(255, "Tiêu đề tối đa 255 ký tự."),
            imageUrl: z.string().trim().min(1, "Chọn và cắt ảnh cho ô này."),
            publicId: z.string(),
            mobileImageUrl: z.string().trim(),
            linkUrl: z.string().trim().refine(linkRule(slot).test, linkRule(slot).message),
            caption: z.string().trim().max(CAPTION_MAX, `Dòng chữ nhỏ tối đa ${CAPTION_MAX} ký tự.`),
            startsAt: z.string(),
            endsAt: z.string(),
            isActive: z.boolean(),
        })
        .superRefine((values, context) => {
            const start = fromVnInputValue(values.startsAt);
            const end = fromVnInputValue(values.endsAt);
            if (start && end && end <= start) {
                context.addIssue({ code: "custom", path: ["endsAt"], message: "Thời gian kết thúc phải sau thời gian bắt đầu." });
            }
        });

type BannerFormValues = z.infer<ReturnType<typeof makeSchema>>;

const emptyValues: BannerFormValues = {
    title: "",
    imageUrl: "",
    publicId: "",
    mobileImageUrl: "",
    linkUrl: "",
    caption: "",
    startsAt: "",
    endsAt: "",
    isActive: true,
};

const toValues = (banner: AdminBanner): BannerFormValues => ({
    title: banner.title,
    imageUrl: banner.imageUrl,
    publicId: banner.publicId || "",
    mobileImageUrl: banner.mobileImageUrl || "",
    linkUrl: banner.linkUrl,
    caption: banner.caption || "",
    startsAt: toVnInputValue(banner.startsAt),
    endsAt: toVnInputValue(banner.endsAt),
    isActive: banner.isActive,
});

const inputClass =
    "h-11 w-full rounded-xl border border-[#EADDE2] bg-white px-3 text-sm text-[#2B1B24] outline-none placeholder:text-[#A99BA2] focus-visible:border-[#F06C98] focus-visible:ring-2 focus-visible:ring-[#F06C98]/40 disabled:opacity-60 aria-[invalid=true]:border-[#BE123C]";

interface BannerDialogProps {
    open: boolean;
    slot: BannerSlot;
    /** Banner đang sửa; null = thêm mới vào ô. */
    banner: AdminBanner | null;
    /** Mọi banner của ô (để banner mới xếp cuối). */
    slotBanners: AdminBanner[];
    onClose: () => void;
    /** Đã lưu xong (trang làm mới danh sách + trang chủ). */
    onSaved: () => void | Promise<void>;
}

/**
 * Thêm / sửa banner của một ô: tiêu đề (bắt buộc, làm `alt`), ảnh cắt đúng tỉ lệ ô (WebP, tải lên kho ảnh), ảnh cho
 * điện thoại (không bắt buộc, ô có `mobileImage`), liên kết chọn từ danh sách (ô HOT chỉ chọn danh mục / thương hiệu, ô
 * Top bán chạy chọn tab), giờ bắt đầu / kết thúc theo giờ Việt Nam, bật / tắt.
 * Giữ tiêu điểm trong hộp, Esc để đóng; còn thay đổi chưa lưu thì hỏi lại ngay trong hộp (không mở hộp lồng nhau).
 */
export default function BannerDialog({
    open,
    slot,
    banner,
    slotBanners,
    onClose,
    onSaved,
}: BannerDialogProps) {
    const dialogRef = useRef<HTMLDivElement>(null);
    const keepEditingRef = useRef<HTMLButtonElement>(null);
    const titleId = useId();
    const fieldId = useId();
    const imageLabelId = `${fieldId}-image`;
    const linkLabelId = `${fieldId}-link`;
    const linkErrorId = `${fieldId}-link-error`;
    const mobileLabelId = `${fieldId}-mobile`;
    const errorId = `${fieldId}-error`;
    const [submitError, setSubmitError] = useState("");
    const [confirmDiscard, setConfirmDiscard] = useState(false);
    const [desktopBusy, setDesktopBusy] = useState(false);
    const [mobileBusy, setMobileBusy] = useState(false);
    const imageBusy = desktopBusy || mobileBusy;
    // Dựng lại ô liên kết mỗi lần mở (chế độ Danh mục / Sản phẩm… suy từ liên kết của banner đang mở, không của lần trước).
    const [openCount, setOpenCount] = useState(0);
    const isHot = slot.requiresCollectionLink;
    const isTabSlot = slot.requiresTabLink;

    const {
        register,
        handleSubmit,
        reset,
        watch,
        setValue,
        formState: { errors, isDirty, isSubmitting },
    } = useForm<BannerFormValues>({
        resolver: zodResolver(makeSchema(slot)),
        defaultValues: emptyValues,
    });

    useEffect(() => {
        if (!open) return;
        setSubmitError("");
        setConfirmDiscard(false);
        setDesktopBusy(false);
        setMobileBusy(false);
        reset(banner ? toValues(banner) : emptyValues);
        setOpenCount((count) => count + 1);
    }, [open, banner, reset]);

    const dirty = isDirty || imageBusy;
    const requestClose = () => {
        if (isSubmitting) return;
        // Đang hỏi "Bỏ thay đổi?" mà bấm Esc lần nữa thì coi như tiếp tục sửa.
        if (confirmDiscard) setConfirmDiscard(false);
        else if (dirty) setConfirmDiscard(true);
        else onClose();
    };
    useModalDialog(open, requestClose, dialogRef);

    useEffect(() => {
        if (confirmDiscard) keepEditingRef.current?.focus();
    }, [confirmDiscard]);

    // Đóng / tải lại tab khi form còn thay đổi chưa lưu thì trình duyệt hỏi lại.
    useEffect(() => {
        if (!open || !dirty) return;
        const warn = (event: BeforeUnloadEvent) => {
            event.preventDefault();
            event.returnValue = "";
        };
        window.addEventListener("beforeunload", warn);
        return () => window.removeEventListener("beforeunload", warn);
    }, [open, dirty]);

    if (!open || typeof document === "undefined") return null;

    const imageUrl = watch("imageUrl");
    const mobileImageUrl = watch("mobileImageUrl");
    const linkUrl = watch("linkUrl");
    // Tab đã có ảnh đang bật khác (backend chặn nếu trùng giờ hiện: BANNER_TAB_TAKEN).
    const takenTabs = new Set(
        slotBanners
            .filter((item) => item._id !== banner?._id && item.isActive && item.displayStatus !== "EXPIRED")
            .map((item) => bestSellerTabOf(item.linkUrl))
            .filter(Boolean),
    );
    // Ô đang đủ ảnh (không tính chính banner đang hiện này) mà chưa hẹn giờ bắt đầu: nhắc hẹn giờ thay thế.
    const showFullHint =
        slot.liveCount >= slot.limit && banner?.displayStatus !== "LIVE" && !watch("startsAt");
    const { width, height } = slot.recommendedSize;

    const submit = handleSubmit(async (values) => {
        setSubmitError("");
        const payload: AdminBannerPayload = {
            title: values.title,
            imageUrl: values.imageUrl,
            publicId: values.publicId || null,
            ...(slot.mobileImage ? { mobileImageUrl: values.mobileImageUrl || null } : {}),
            linkUrl: values.linkUrl,
            position: slot.position,
            isActive: values.isActive,
            startsAt: fromVnInputValue(values.startsAt),
            endsAt: fromVnInputValue(values.endsAt),
            caption: isHot ? values.caption || null : null,
        };
        try {
            if (banner) {
                await adminContentService.updateBanner(banner._id, payload);
            } else {
                // Banner mới xếp cuối ô.
                const last = slotBanners.reduce((max, item) => Math.max(max, item.sortOrder), -1);
                await adminContentService.createBanner({ ...payload, sortOrder: last + 1 });
            }
            await onSaved();
            onClose();
        } catch (error) {
            setSubmitError(bannerErrorMessage(error, slot.limit));
        }
    });

    return createPortal(
        <div className="fixed inset-0 z-[1600] grid place-items-center overflow-y-auto bg-[#2B1B24]/35 p-3 sm:p-4">
            <div
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                tabIndex={-1}
                className="my-4 w-full max-w-2xl rounded-[24px] bg-white shadow-[0_28px_80px_rgba(43,27,36,0.25)] outline-none">
                <form onSubmit={submit} noValidate>
                    <header className="flex items-start justify-between gap-3 border-b border-[#FFE3EC] px-5 py-4">
                        <div className="min-w-0">
                            <h2 id={titleId} className="text-base font-bold text-[#2B1B24]">
                                {banner ? "Sửa ảnh" : "Thêm ảnh"} · {slot.label}
                            </h2>
                            <p className="mt-1 text-sm text-[#6B5A62]">
                                Tối đa {slot.limit} ảnh hiện cùng lúc
                                {width && height ? ` · Gợi ý ${width}×${height} px` : ""}
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={requestClose}
                            disabled={isSubmitting}
                            aria-label="Đóng"
                            className="grid size-9 shrink-0 place-items-center rounded-full text-[#6B5A62] outline-none hover:bg-[#FFF0F5] focus-visible:ring-2 focus-visible:ring-[#F06C98] disabled:opacity-60">
                            <X className="size-5" aria-hidden="true" />
                        </button>
                    </header>

                    <div className="space-y-4 px-5 py-4">
                        <Field
                            id={`${fieldId}-title`}
                            label="Tiêu đề"
                            required
                            error={errors.title?.message}
                            hint={isHot ? "Hiện ngay bên dưới banner trên trang chủ." : "Dùng làm mô tả ảnh cho trình đọc màn hình."}>
                            <input
                                id={`${fieldId}-title`}
                                {...register("title")}
                                data-autofocus
                                maxLength={255}
                                disabled={isSubmitting}
                                aria-invalid={Boolean(errors.title) || undefined}
                                aria-describedby={errors.title ? `${fieldId}-title-error` : `${fieldId}-title-hint`}
                                className={inputClass}
                                placeholder="Ví dụ: Ưu đãi tháng 12"
                            />
                        </Field>

                        <div>
                            <span id={imageLabelId} className="mb-1 block text-sm font-semibold text-[#2B1B24]">
                                Ảnh <span className="text-[#BE123C]">*</span>
                            </span>
                            <ImageCropField
                                value={imageUrl}
                                aspect={slot.aspectRatio}
                                outputSize={slot.recommendedSize}
                                folder="banners"
                                labelledBy={imageLabelId}
                                invalid={Boolean(errors.imageUrl)}
                                disabled={isSubmitting}
                                onBusyChange={setDesktopBusy}
                                onUploaded={(media) => {
                                    setValue("imageUrl", media.url, { shouldDirty: true, shouldValidate: true });
                                    setValue("publicId", media.publicId, { shouldDirty: true });
                                }}
                            />
                            {errors.imageUrl ? (
                                <p className="mt-1 text-xs text-[#BE123C]">{errors.imageUrl.message}</p>
                            ) : null}
                        </div>

                        {slot.mobileImage ? (
                            <div>
                                <span id={mobileLabelId} className="mb-1 block text-sm font-semibold text-[#2B1B24]">
                                    Ảnh cho điện thoại (không bắt buộc)
                                </span>
                                <ImageCropField
                                    value={mobileImageUrl}
                                    aspect={slot.mobileImage.aspectRatio}
                                    outputSize={slot.mobileImage.recommendedSize}
                                    folder="banners"
                                    labelledBy={mobileLabelId}
                                    disabled={isSubmitting}
                                    onBusyChange={setMobileBusy}
                                    onUploaded={(media) => setValue("mobileImageUrl", media.url, { shouldDirty: true })}
                                    onClear={() => setValue("mobileImageUrl", "", { shouldDirty: true })}
                                />
                                <p className="mt-1 text-xs text-[#6B5A62]">
                                    Hiện trên màn hình rộng tối đa 720px. Để trống thì điện thoại dùng ảnh chính.
                                </p>
                            </div>
                        ) : null}

                        {isTabSlot ? (
                            <Field
                                id={`${fieldId}-tab`}
                                label="Tab của ảnh"
                                required
                                error={errors.linkUrl?.message}
                                hint="Ảnh hiện bên trái tab này; bấm vào ảnh mở danh mục, xếp theo bán chạy. Mỗi tab một ảnh hiện cùng lúc.">
                                <select
                                    id={`${fieldId}-tab`}
                                    value={bestSellerTabOf(linkUrl) ?? ""}
                                    onChange={(event) =>
                                        setValue("linkUrl", event.target.value ? bestSellerTabHref(event.target.value) : "", {
                                            shouldDirty: true,
                                            shouldValidate: true,
                                        })
                                    }
                                    disabled={isSubmitting}
                                    aria-invalid={Boolean(errors.linkUrl) || undefined}
                                    aria-describedby={errors.linkUrl ? `${fieldId}-tab-error` : `${fieldId}-tab-hint`}
                                    className={inputClass}>
                                    <option value="">Chọn tab…</option>
                                    {BEST_SELLER_TABS.map((tab) => (
                                        <option key={tab.slug} value={tab.slug}>
                                            {tab.label}
                                            {takenTabs.has(tab.slug) ? " (đã có ảnh)" : ""}
                                        </option>
                                    ))}
                                </select>
                            </Field>
                        ) : (
                            <div>
                                <span id={linkLabelId} className="mb-1 block text-sm font-semibold text-[#2B1B24]">
                                    {isHot ? "Danh mục hoặc thương hiệu của thẻ" : "Liên kết khi bấm vào"}
                                    {isHot ? <span className="text-[#BE123C]"> *</span> : null}
                                </span>
                                <LinkPicker
                                    key={openCount}
                                    value={linkUrl}
                                    onChange={(url) => setValue("linkUrl", url, { shouldDirty: true, shouldValidate: Boolean(errors.linkUrl) })}
                                    categoriesOnly={isHot}
                                    disabled={isSubmitting}
                                    labelId={linkLabelId}
                                    errorId={errors.linkUrl ? linkErrorId : undefined}
                                    invalid={Boolean(errors.linkUrl)}
                                />
                                {errors.linkUrl ? (
                                    <p id={linkErrorId} className="mt-1 text-xs text-[#BE123C]">
                                        {errors.linkUrl.message}
                                    </p>
                                ) : isHot ? (
                                    <p className="mt-1 text-xs text-[#6B5A62]">
                                        2 sản phẩm bán chạy nhất của danh mục / thương hiệu hiện bên dưới thẻ.
                                    </p>
                                ) : null}
                            </div>
                        )}

                        {isHot ? (
                            <Field
                                id={`${fieldId}-caption`}
                                label="Ghi chú (không bắt buộc)"
                                error={errors.caption?.message}
                                hint="Hiện trong danh sách ảnh của trang quản trị.">
                                <input
                                    id={`${fieldId}-caption`}
                                    {...register("caption")}
                                    maxLength={CAPTION_MAX}
                                    disabled={isSubmitting}
                                    aria-invalid={Boolean(errors.caption) || undefined}
                                    aria-describedby={errors.caption ? `${fieldId}-caption-error` : `${fieldId}-caption-hint`}
                                    className={inputClass}
                                    placeholder="Ví dụ: Mới về tuần này"
                                />
                            </Field>
                        ) : null}

                        {showFullHint ? (
                            <p className="rounded-xl bg-[#FFF0DF] px-3 py-2 text-xs text-[#B45309]" aria-live="polite">
                                {SLOT_FULL_HINT}.
                            </p>
                        ) : null}
                        <div className="grid gap-4 sm:grid-cols-2">
                            <Field id={`${fieldId}-start`} label="Bắt đầu hiện" hint="Giờ Việt Nam. Để trống = hiện ngay." error={errors.startsAt?.message}>
                                <input
                                    id={`${fieldId}-start`}
                                    type="datetime-local"
                                    {...register("startsAt")}
                                    disabled={isSubmitting}
                                    aria-describedby={`${fieldId}-start-hint`}
                                    className={inputClass}
                                />
                            </Field>
                            <Field id={`${fieldId}-end`} label="Kết thúc" hint="Giờ Việt Nam. Để trống = không giới hạn." error={errors.endsAt?.message}>
                                <input
                                    id={`${fieldId}-end`}
                                    type="datetime-local"
                                    {...register("endsAt")}
                                    disabled={isSubmitting}
                                    aria-invalid={Boolean(errors.endsAt) || undefined}
                                    aria-describedby={errors.endsAt ? `${fieldId}-end-error` : `${fieldId}-end-hint`}
                                    className={inputClass}
                                />
                            </Field>
                        </div>

                        <label className="flex w-fit items-center gap-2 text-sm font-semibold text-[#2B1B24]">
                            <input
                                type="checkbox"
                                {...register("isActive")}
                                disabled={isSubmitting}
                                className="size-4 accent-[#B14063] focus-visible:ring-2 focus-visible:ring-[#F06C98]"
                            />
                            Bật hiển thị
                        </label>

                        {submitError ? (
                            <p id={errorId} role="alert" className="rounded-xl bg-[#FFF1F2] px-3 py-2 text-sm text-[#BE123C]">
                                {submitError}
                            </p>
                        ) : null}
                    </div>

                    {confirmDiscard ? (
                        <footer
                            role="alert"
                            className="flex flex-wrap items-center justify-end gap-3 border-t border-[#FFE3EC] bg-[#FFF7FA] px-5 py-4">
                            <p className="mr-auto text-sm font-semibold text-[#2B1B24]">Bỏ thay đổi chưa lưu?</p>
                            <button
                                ref={keepEditingRef}
                                type="button"
                                onClick={() => setConfirmDiscard(false)}
                                className="rounded-xl border border-[#EADDE2] bg-white px-4 py-2 text-sm font-semibold text-[#2B1B24] outline-none focus-visible:ring-2 focus-visible:ring-[#F06C98]">
                                Tiếp tục sửa
                            </button>
                            <button
                                type="button"
                                onClick={onClose}
                                className="rounded-xl bg-[#BE123C] px-4 py-2 text-sm font-semibold text-white outline-none hover:bg-[#9F1239] focus-visible:ring-2 focus-visible:ring-[#BE123C] focus-visible:ring-offset-2">
                                Bỏ thay đổi
                            </button>
                        </footer>
                    ) : (
                        <footer className="flex justify-end gap-3 border-t border-[#FFE3EC] px-5 py-4">
                            <button
                                type="button"
                                onClick={requestClose}
                                disabled={isSubmitting}
                                className="rounded-xl border border-[#EADDE2] px-4 py-2 text-sm font-semibold text-[#2B1B24] outline-none focus-visible:ring-2 focus-visible:ring-[#F06C98] disabled:opacity-60">
                                Huỷ
                            </button>
                            <button
                                type="submit"
                                disabled={isSubmitting || imageBusy}
                                title={imageBusy ? "Bấm \"Dùng ảnh này\" để xong bước cắt ảnh trước" : undefined}
                                className="rounded-xl bg-[#B14063] px-5 py-2 text-sm font-semibold text-white outline-none hover:bg-[#9A3354] focus-visible:ring-2 focus-visible:ring-[#B14063] focus-visible:ring-offset-2 disabled:opacity-60">
                                {isSubmitting ? "Đang lưu..." : "Lưu ảnh"}
                            </button>
                        </footer>
                    )}
                </form>
            </div>
        </div>,
        document.body,
    );
}

function Field({
    id,
    label,
    required = false,
    hint,
    error,
    children,
}: {
    id: string;
    label: string;
    required?: boolean;
    hint?: string;
    error?: string;
    children: ReactNode;
}) {
    return (
        <div>
            <label htmlFor={id} className="mb-1 block text-sm font-semibold text-[#2B1B24]">
                {label}
                {required ? <span className="text-[#BE123C]"> *</span> : null}
            </label>
            {children}
            {error ? (
                <p id={`${id}-error`} className="mt-1 text-xs text-[#BE123C]">
                    {error}
                </p>
            ) : hint ? (
                <p id={`${id}-hint`} className="mt-1 text-xs text-[#6B5A62]">
                    {hint}
                </p>
            ) : null}
        </div>
    );
}
