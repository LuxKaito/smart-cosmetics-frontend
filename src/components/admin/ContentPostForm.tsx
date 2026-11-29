"use client";

import { useEffect, useId, useState, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { formatVnShort, fromVnInputValue, toVnInputValue } from "../../lib/content/bannerSlots";
import { adminContentService } from "../../services/adminContentService";
import type { AdminPost, AdminPostPayload } from "../../types/content";
import ConfirmDialog from "./ConfirmDialog";
import ImageCropField from "./content/ImageCropField";
import RichTextEditor from "./content/RichTextEditor";
import {
    isBlankHtml,
    isSafeLink,
    plainTextToHtml,
    toPostSlug,
    useDialogBehavior,
} from "./content/contentFormUtils";

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_CONTENT_LENGTH = 200_000;
/** Ảnh bìa 4:3 (thẻ "Góc làm đẹp", danh sách bài); xuất tối đa 1200×900. */
const COVER_ASPECT = 4 / 3;
const COVER_SIZE = { width: 1200, height: 900 };

// Giới hạn khớp với catalog (normalizePostInput) để lỗi hiện ngay trên form thay vì đợi backend trả về.
const postSchema = z.object({
    type: z.enum(["NEWS", "REVIEW", "POLICY"]),
    status: z.enum(["DRAFT", "PUBLISHED"]),
    title: z
        .string()
        .trim()
        .min(2, "Tiêu đề cần ít nhất 2 ký tự.")
        .max(255, "Tiêu đề tối đa 255 ký tự."),
    slug: z
        .string()
        .trim()
        .max(300, "Slug tối đa 300 ký tự.")
        .refine(
            (value) => !value || SLUG_PATTERN.test(value),
            "Slug chỉ gồm chữ thường không dấu, số và dấu gạch ngang.",
        ),
    excerpt: z.string().trim().max(2000, "Mô tả ngắn tối đa 2000 ký tự."),
    slogan: z.string().trim().max(255, "Slogan tối đa 255 ký tự."),
    metaDescription: z.string().trim().max(300, "Mô tả SEO tối đa 300 ký tự."),
    thumbnailUrl: z
        .string()
        .trim()
        .refine(
            (value) => !value || isSafeLink(value),
            "Đường dẫn ảnh phải bắt đầu bằng http://, https:// hoặc /",
        ),
    // Ô `datetime-local` theo giờ Việt Nam; ở tương lai cùng trạng thái Xuất bản = lên lịch đăng.
    publishedAt: z.string(),
    content: z
        .string()
        .refine((value) => !isBlankHtml(value), "Nhập nội dung bài viết.")
        .refine(
            (value) => value.length <= MAX_CONTENT_LENGTH,
            "Bài viết quá dài, hãy chia thành nhiều bài.",
        ),
});

type PostFormValues = z.infer<typeof postSchema>;

const emptyValues: PostFormValues = {
    type: "NEWS",
    status: "DRAFT",
    title: "",
    slug: "",
    excerpt: "",
    slogan: "",
    metaDescription: "",
    thumbnailUrl: "",
    publishedAt: "",
    content: "",
};

const toFormValues = (post: AdminPost): PostFormValues => ({
    type: post.type,
    status: post.status,
    title: post.title,
    slug: post.slug,
    excerpt: post.excerpt,
    slogan: post.slogan,
    metaDescription: post.metaDescription,
    thumbnailUrl: post.thumbnailUrl,
    publishedAt: toVnInputValue(post.publishedAt),
    // Bài TEXT cũ được đổi tạm sang HTML để soạn; chỉ khi sửa nội dung thì bài mới lưu thành HTML.
    content:
        post.contentFormat === "HTML"
            ? post.content ?? ""
            : plainTextToHtml(post.content ?? ""),
});

type LoadState = "loading" | "ready" | "error";

interface ContentPostFormProps {
    open: boolean;
    mode: "create" | "edit";
    // Dòng của danh sách (không có nội dung); form tự gọi GET /admin/content/posts/:id để lấy đủ.
    initialValue?: AdminPost | null;
    onClose: () => void;
    onSubmit: (payload: AdminPostPayload | Partial<AdminPostPayload>) => Promise<void> | void;
}

const inputClass =
    "h-11 w-full rounded-2xl border border-[#FFD4E1] bg-[#FFF7FA] px-4 text-sm text-[#2B1B24] outline-none placeholder:text-[#b59aa4] focus:border-[#F999B7]";
const textareaClass =
    "w-full rounded-2xl border border-[#FFD4E1] bg-[#FFF7FA] px-4 py-3 text-sm text-[#2B1B24] outline-none placeholder:text-[#b59aa4] focus:border-[#F999B7]";

export default function ContentPostForm({
    open,
    mode,
    initialValue,
    onClose,
    onSubmit,
}: ContentPostFormProps) {
    const titleId = useId();
    const contentLabelId = useId();
    const [loadState, setLoadState] = useState<LoadState>("ready");
    const [loadAttempt, setLoadAttempt] = useState(0);
    const [loadedPost, setLoadedPost] = useState<AdminPost | null>(null);
    const [editorKey, setEditorKey] = useState("new");
    const [slugTouched, setSlugTouched] = useState(false);
    const [submitError, setSubmitError] = useState("");
    const [confirmDiscard, setConfirmDiscard] = useState(false);
    const [coverBusy, setCoverBusy] = useState(false);

    const {
        register,
        handleSubmit,
        reset,
        watch,
        setValue,
        getValues,
        formState: { errors, isDirty, dirtyFields, isSubmitting },
    } = useForm<PostFormValues>({
        resolver: zodResolver(postSchema),
        defaultValues: emptyValues,
    });

    const postId = mode === "edit" ? initialValue?._id : undefined;

    // Mở form: bài mới thì về giá trị trống; sửa bài thì nạp đủ nội dung theo id.
    useEffect(() => {
        if (!open) return;
        setSubmitError("");
        setConfirmDiscard(false);
        if (!postId) {
            setLoadedPost(null);
            setSlugTouched(false);
            reset(emptyValues);
            setEditorKey(`new-${Date.now()}`);
            setLoadState("ready");
            return;
        }

        let cancelled = false;
        setLoadState("loading");
        setSlugTouched(true);
        adminContentService
            .getPost(postId)
            .then((post) => {
                if (cancelled) return;
                setLoadedPost(post);
                reset(toFormValues(post));
                setEditorKey(`${post._id}-${Date.now()}`);
                setLoadState("ready");
            })
            .catch(() => {
                if (!cancelled) setLoadState("error");
            });
        return () => {
            cancelled = true;
        };
    }, [open, postId, reset, loadAttempt]);

    const requestClose = () => {
        if (isSubmitting) return;
        if (isDirty) setConfirmDiscard(true);
        else onClose();
    };

    useDialogBehavior(open, requestClose, isDirty);

    if (!open) return null;

    const thumbnailUrl = watch("thumbnailUrl");
    const publishedIso = fromVnInputValue(watch("publishedAt"));
    const scheduled = watch("status") === "PUBLISHED" && Boolean(publishedIso && publishedIso > new Date().toISOString());
    const titleField = register("title");
    const slugField = register("slug");
    const isLegacyText = loadedPost?.contentFormat === "TEXT";
    // Mở lại form cho bài khác: trước khi effect nạp xong, không hiện dữ liệu của bài mở lần trước.
    const ready =
        loadState === "ready" && (!postId || loadedPost?._id === postId);

    const submit = handleSubmit(async (values) => {
        setSubmitError("");
        const payload: Partial<AdminPostPayload> = {
            type: values.type,
            title: values.title,
            // Để trống thì backend tự tạo slug từ tiêu đề (bài mới) hoặc giữ slug cũ (khi sửa).
            slug: values.slug || undefined,
            excerpt: values.excerpt || null,
            slogan: values.slogan || null,
            metaDescription: values.metaDescription || null,
            // null: xoá ảnh bìa.
            thumbnailUrl: values.thumbnailUrl || null,
            status: values.status,
        };
        // Ngày đăng chỉ gửi khi đã chọn / đổi (API không nhận null; bài mới để trống thì backend lấy lúc xuất bản).
        // Sửa bài mà xoá ngày đăng (vd bỏ lịch của bài đang lên lịch) thì đăng ngay: gửi thời điểm hiện tại.
        const publishedAt = fromVnInputValue(values.publishedAt);
        if (publishedAt && (mode === "create" || dirtyFields.publishedAt)) payload.publishedAt = publishedAt;
        else if (!publishedAt && mode === "edit" && dirtyFields.publishedAt && values.status === "PUBLISHED") {
            payload.publishedAt = new Date().toISOString();
        }
        // Sửa bài mà không đụng nội dung thì không gửi lại: bài TEXT cũ giữ nguyên dạng và ảnh trong bài.
        if (mode === "create" || dirtyFields.content) {
            payload.content = values.content;
            payload.contentFormat = "HTML";
        }
        try {
            await onSubmit(payload);
        } catch (error) {
            setSubmitError(
                error instanceof Error ? error.message : "Không lưu được bài viết.",
            );
        }
    });

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2B1B24]/35 p-4">
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                className="max-h-[94vh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-[#FFD4E1] bg-white p-6 shadow-[0_25px_60px_rgba(43,27,36,0.22)]">
                <div className="flex items-start justify-between gap-4">
                    <h3 id={titleId} className="text-2xl font-semibold text-[#2B1B24]">
                        {mode === "create" ? "Thêm bài viết" : "Sửa bài viết"}
                    </h3>
                    <button
                        type="button"
                        onClick={requestClose}
                        aria-label="Đóng"
                        className="rounded-xl px-2 text-2xl leading-none text-[#7A6A70] hover:text-[#2B1B24]">
                        ×
                    </button>
                </div>

                {loadState !== "error" && !ready ? (
                    <div className="flex items-center justify-center gap-2 py-16 text-sm text-[#7A6A70]">
                        <Loader2 size={18} className="animate-spin" /> Đang tải bài viết...
                    </div>
                ) : loadState === "error" ? (
                    <div className="mt-5 space-y-4 rounded-2xl border border-[#FFD4E1] bg-[#FFF7FA] p-5 text-sm text-[#c25879]" role="alert">
                        <p>Không tải được nội dung bài viết, nên chưa thể sửa. Vui lòng thử lại.</p>
                        <div className="flex gap-3">
                            <button
                                type="button"
                                onClick={() => setLoadAttempt((count) => count + 1)}
                                className="rounded-xl bg-[#F999B7] px-4 py-2 font-semibold text-white">
                                Thử lại
                            </button>
                            <button
                                type="button"
                                onClick={onClose}
                                className="rounded-xl border border-[#FFD4E1] bg-white px-4 py-2 font-semibold text-[#2B1B24]">
                                Đóng
                            </button>
                        </div>
                    </div>
                ) : (
                    <form className="mt-5 space-y-4" onSubmit={submit} noValidate>
                        <div className="grid gap-4 md:grid-cols-2">
                            <Field label="Loại bài viết">
                                <select {...register("type")} className={inputClass}>
                                    <option value="NEWS">Tin tức LuxBerry</option>
                                    <option value="REVIEW">Review mỹ phẩm</option>
                                    <option value="POLICY">Chính sách</option>
                                </select>
                            </Field>
                            <Field label="Trạng thái">
                                <select {...register("status")} className={inputClass}>
                                    <option value="DRAFT">Bản nháp</option>
                                    <option value="PUBLISHED">Xuất bản</option>
                                </select>
                            </Field>
                        </div>
                        <Field label="Tiêu đề" error={errors.title?.message}>
                            <input
                                {...titleField}
                                onChange={(event) => {
                                    void titleField.onChange(event);
                                    if (!slugTouched) {
                                        setValue("slug", toPostSlug(event.target.value), {
                                            shouldDirty: true,
                                        });
                                    }
                                }}
                                className={inputClass}
                                maxLength={255}
                                placeholder="Tiêu đề bài viết"
                            />
                        </Field>
                        <Field
                            label="Đường dẫn (slug)"
                            hint={
                                mode === "create"
                                    ? "Tự tạo từ tiêu đề; sửa tay được. Để trống thì hệ thống tự tạo."
                                    : "Đổi slug thì liên kết cũ tới bài này không còn dùng được."
                            }
                            error={errors.slug?.message}>
                            <input
                                {...slugField}
                                onChange={(event) => {
                                    setSlugTouched(true);
                                    void slugField.onChange(event);
                                }}
                                className={inputClass}
                                maxLength={300}
                                placeholder="vi-du-bai-viet-moi"
                            />
                        </Field>
                        <Field
                            label="Ngày đăng (giờ Việt Nam)"
                            hint={
                                scheduled && publishedIso
                                    ? `Lên lịch: bài tự hiện cho khách lúc ${formatVnShort(publishedIso)}.`
                                    : "Để trống thì lấy lúc xuất bản. Chọn ngày giờ ở tương lai để lên lịch đăng."
                            }>
                            <input
                                type="datetime-local"
                                aria-label="Ngày đăng (giờ Việt Nam)"
                                {...register("publishedAt")}
                                disabled={isSubmitting}
                                className={`${inputClass} sm:max-w-xs`}
                            />
                        </Field>
                        <Field label="Ảnh bìa (tỉ lệ 4:3)" error={errors.thumbnailUrl?.message}>
                            <ImageCropField
                                value={thumbnailUrl}
                                aspect={COVER_ASPECT}
                                outputSize={COVER_SIZE}
                                folder="content"
                                disabled={isSubmitting}
                                invalid={Boolean(errors.thumbnailUrl)}
                                onBusyChange={setCoverBusy}
                                onUploaded={(media) =>
                                    setValue("thumbnailUrl", media.url, { shouldDirty: true, shouldValidate: true })
                                }
                                onClear={() => setValue("thumbnailUrl", "", { shouldDirty: true, shouldValidate: true })}
                            />
                        </Field>
                        <div className="grid gap-4 md:grid-cols-2">
                            <Field label="Mô tả ngắn" hint="Hiện ở thẻ bài viết và đầu trang chi tiết." error={errors.excerpt?.message}>
                                <textarea {...register("excerpt")} rows={3} maxLength={2000} className={textareaClass} />
                            </Field>
                            <Field label="Mô tả SEO" hint={`Tối đa 300 ký tự; để trống thì dùng mô tả ngắn. Đã nhập ${watch("metaDescription").length}/300.`} error={errors.metaDescription?.message}>
                                <textarea {...register("metaDescription")} rows={3} maxLength={300} className={textareaClass} />
                            </Field>
                        </div>
                        <Field label="Slogan" hint="Dòng chữ nổi bật hiện trên ảnh bìa." error={errors.slogan?.message}>
                            <input {...register("slogan")} className={inputClass} maxLength={255} placeholder="Ví dụ: Dịu da • Cân bằng" />
                        </Field>
                        <Field label="Nội dung" labelId={contentLabelId} error={errors.content?.message}>
                            {isLegacyText ? (
                                <p className="mb-2 rounded-xl bg-[#FFF7FA] px-3 py-2 text-xs text-[#7A6A70]">
                                    Bài này đang ở dạng văn bản cũ. Nếu sửa nội dung, bài sẽ được lưu theo định dạng mới
                                    của trình soạn (bố cục tự dựng và ảnh chèn sẵn của bài cũ không còn được dùng).
                                </p>
                            ) : null}
                            {/* Trình soạn không phải ô nhập thường: giữ giá trị HTML trong một trường ẩn của form. */}
                            <input type="hidden" {...register("content")} />
                            {ready ? (
                                <RichTextEditor
                                    key={editorKey}
                                    initialHtml={getValues("content")}
                                    labelledBy={contentLabelId}
                                    disabled={isSubmitting}
                                    invalid={Boolean(errors.content)}
                                    onChange={(html) =>
                                        setValue("content", html, {
                                            shouldDirty: true,
                                            shouldValidate: Boolean(errors.content),
                                        })
                                    }
                                />
                            ) : null}
                        </Field>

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
                                disabled={isSubmitting || !ready || coverBusy}
                                title={coverBusy ? "Bấm \"Dùng ảnh này\" để xong bước cắt ảnh bìa trước" : undefined}
                                className="rounded-xl bg-[#F999B7] px-5 py-2 text-sm font-semibold text-white disabled:opacity-65">
                                {isSubmitting ? "Đang lưu..." : "Lưu bài viết"}
                            </button>
                        </div>
                    </form>
                )}
            </div>
            <ConfirmDialog
                open={confirmDiscard}
                title="Bỏ thay đổi chưa lưu?"
                description="Bài viết có thay đổi chưa lưu. Đóng form thì các thay đổi này sẽ mất."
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
    hint,
    error,
    labelId,
    children,
}: {
    label: string;
    hint?: string;
    error?: string;
    labelId?: string;
    children: ReactNode;
}) {
    return (
        <div className="block">
            <span id={labelId} className="mb-1 block text-sm font-semibold text-[#2B1B24]">
                {label}
            </span>
            {children}
            {hint ? <p className="mt-1 text-xs text-[#7A6A70]">{hint}</p> : null}
            {error ? <p className="mt-1 text-xs text-[#c25879]">{error}</p> : null}
        </div>
    );
}
