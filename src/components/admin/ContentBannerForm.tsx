"use client";

import { useEffect, useId, useState, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import type {
    AdminBanner,
    AdminBannerPayload,
    AdminBannerPosition,
} from "../../types/content";
import ConfirmDialog from "./ConfirmDialog";
import ImageUploadField from "./ImageUploadField";
import { isSafeLink, useDialogBehavior } from "./content/contentFormUtils";

interface ContentBannerFormProps {
    open: boolean;
    mode: "create" | "edit";
    initialValue?: AdminBanner | null;
    onClose: () => void;
    onSubmit: (payload: AdminBannerPayload) => Promise<void> | void;
}

export const BANNER_POSITION_LABELS: Record<AdminBannerPosition, string> = {
    HERO: "Băng chuyền chính (trang chủ)",
    PROMO: "Ô ưu đãi cạnh băng chuyền",
    BRAND: "Khu thương hiệu",
    BESTSELLER: "Bán chạy (trang chủ)",
};

// Khớp normalizeBannerInput của catalog: tiêu đề không bắt buộc, ảnh bắt buộc, liên kết http(s) hoặc "/".
const bannerSchema = z.object({
    title: z.string().trim().max(255, "Tiêu đề tối đa 255 ký tự."),
    imageUrl: z
        .string()
        .trim()
        .min(1, "Chọn hoặc tải lên ảnh banner.")
        .refine(isSafeLink, "Đường dẫn ảnh phải bắt đầu bằng http://, https:// hoặc /"),
    publicId: z.string(),
    linkUrl: z
        .string()
        .trim()
        .refine(
            (value) => !value || isSafeLink(value),
            "Liên kết phải bắt đầu bằng http://, https:// hoặc / (ví dụ /collections/all).",
        ),
    position: z.enum(["HERO", "BRAND", "PROMO", "BESTSELLER"]),
    sortOrder: z.coerce
        .number({ invalid_type_error: "Thứ tự phải là số." })
        .int("Thứ tự phải là số nguyên.")
        .min(0, "Thứ tự không được âm.")
        .max(100_000, "Thứ tự tối đa 100000."),
    isActive: z.boolean(),
});

type BannerFormValues = z.infer<typeof bannerSchema>;

const emptyValues: BannerFormValues = {
    title: "",
    imageUrl: "",
    publicId: "",
    linkUrl: "",
    position: "HERO",
    sortOrder: 0,
    isActive: true,
};

const inputClass =
    "h-11 w-full rounded-2xl border border-[#FFD4E1] bg-[#FFF7FA] px-4 text-sm text-[#2B1B24] outline-none placeholder:text-[#b59aa4] focus:border-[#F999B7]";

export default function ContentBannerForm({
    open,
    mode,
    initialValue,
    onClose,
    onSubmit,
}: ContentBannerFormProps) {
    const titleId = useId();
    const [submitError, setSubmitError] = useState("");
    const [confirmDiscard, setConfirmDiscard] = useState(false);

    const {
        register,
        handleSubmit,
        reset,
        watch,
        setValue,
        formState: { errors, isDirty, isSubmitting },
    } = useForm<BannerFormValues>({
        resolver: zodResolver(bannerSchema),
        defaultValues: emptyValues,
    });

    useEffect(() => {
        if (!open) return;
        setSubmitError("");
        setConfirmDiscard(false);
        reset(
            initialValue
                ? {
                      title: initialValue.title,
                      imageUrl: initialValue.imageUrl,
                      publicId: initialValue.publicId || "",
                      linkUrl: initialValue.linkUrl,
                      position: initialValue.position,
                      sortOrder: initialValue.sortOrder ?? 0,
                      isActive: initialValue.isActive,
                  }
                : emptyValues,
        );
    }, [initialValue, open, reset]);

    const requestClose = () => {
        if (isSubmitting) return;
        if (isDirty) setConfirmDiscard(true);
        else onClose();
    };

    useDialogBehavior(open, requestClose, isDirty);

    if (!open) return null;

    const imageUrl = watch("imageUrl");

    const submit = handleSubmit(async (values) => {
        setSubmitError("");
        try {
            await onSubmit({
                title: values.title,
                imageUrl: values.imageUrl,
                publicId: values.publicId || null,
                linkUrl: values.linkUrl,
                position: values.position,
                sortOrder: values.sortOrder,
                isActive: values.isActive,
            });
        } catch (error) {
            setSubmitError(
                error instanceof Error ? error.message : "Không lưu được banner.",
            );
        }
    });

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2B1B24]/35 p-4">
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-[#FFD4E1] bg-white p-6 shadow-[0_25px_60px_rgba(43,27,36,0.22)]">
                <h3 id={titleId} className="text-2xl font-semibold text-[#2B1B24]">
                    {mode === "create" ? "Thêm banner" : "Sửa banner"}
                </h3>
                <form className="mt-5 space-y-4" onSubmit={submit} noValidate>
                    <Field label="Tiêu đề (không bắt buộc, dùng làm mô tả ảnh)" error={errors.title?.message}>
                        <input
                            {...register("title")}
                            className={inputClass}
                            maxLength={255}
                            placeholder="Ví dụ: Ưu đãi tháng 12"
                        />
                    </Field>
                    <Field label="Ảnh banner" error={errors.imageUrl?.message}>
                        <ImageUploadField
                            folder="banners"
                            value={imageUrl}
                            onChange={(url) => {
                                // Đổi URL bằng tay hay xoá ảnh thì mã tệp đã tải lên không còn ứng với ảnh nữa.
                                setValue("imageUrl", url, { shouldDirty: true, shouldValidate: true });
                                setValue("publicId", "", { shouldDirty: true });
                            }}
                            onUploaded={(media) => {
                                setValue("imageUrl", media.url, { shouldDirty: true, shouldValidate: true });
                                setValue("publicId", media.publicId, { shouldDirty: true });
                            }}
                            disabled={isSubmitting}
                            previewClassName="h-40 w-full"
                        />
                    </Field>
                    <Field label="Liên kết khi bấm vào" error={errors.linkUrl?.message}>
                        <input
                            {...register("linkUrl")}
                            className={inputClass}
                            placeholder="/collections/all hoặc https://..."
                        />
                    </Field>
                    <div className="grid gap-4 md:grid-cols-2">
                        <Field label="Vị trí">
                            <select {...register("position")} className={inputClass}>
                                {(
                                    Object.keys(BANNER_POSITION_LABELS) as AdminBannerPosition[]
                                ).map((position) => (
                                    <option key={position} value={position}>
                                        {BANNER_POSITION_LABELS[position]}
                                    </option>
                                ))}
                            </select>
                        </Field>
                        <Field label="Thứ tự hiển thị" error={errors.sortOrder?.message}>
                            <input
                                {...register("sortOrder")}
                                className={inputClass}
                                type="number"
                                min={0}
                                step={1}
                            />
                        </Field>
                    </div>
                    <label className="flex items-center gap-2 text-sm font-semibold text-[#2B1B24]">
                        <input type="checkbox" {...register("isActive")} />
                        Đang hiển thị
                    </label>

                    {submitError ? (
                        <p className="rounded-2xl border border-[#FFD4E1] bg-[#FFF7FA] px-4 py-3 text-sm text-[#c25879]" role="alert">
                            {submitError}
                        </p>
                    ) : null}

                    <div className="flex justify-end gap-3 pt-2">
                        <button
                            type="button"
                            onClick={requestClose}
                            disabled={isSubmitting}
                            className="rounded-xl border border-[#FFD4E1] px-4 py-2 text-sm font-semibold text-[#2B1B24] disabled:opacity-60">
                            Hủy
                        </button>
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="rounded-xl bg-[#F999B7] px-5 py-2 text-sm font-semibold text-white disabled:opacity-65">
                            {isSubmitting ? "Đang lưu..." : "Lưu banner"}
                        </button>
                    </div>
                </form>
            </div>
            <ConfirmDialog
                open={confirmDiscard}
                title="Bỏ thay đổi chưa lưu?"
                description="Banner có thay đổi chưa lưu. Đóng form thì các thay đổi này sẽ mất."
                confirmLabel="Bỏ thay đổi"
                cancelLabel="Tiếp tục sửa"
                danger
                onClose={() => setConfirmDiscard(false)}
                onConfirm={() => {
                    setConfirmDiscard(false);
                    onClose();
                }}
            />
        </div>
    );
}

function Field({
    label,
    error,
    children,
}: {
    label: string;
    error?: string;
    children: ReactNode;
}) {
    return (
        <div className="block">
            <span className="mb-1 block text-sm font-semibold text-[#2B1B24]">
                {label}
            </span>
            {children}
            {error ? <p className="mt-1 text-xs text-[#c25879]">{error}</p> : null}
        </div>
    );
}
