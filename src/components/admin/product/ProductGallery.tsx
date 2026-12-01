"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import { ChevronLeft, ChevronRight, ImagePlus, Link2, Loader2, Star, Trash2 } from "lucide-react";
import ProductLightbox from "../../product-detail/ProductLightbox";
import ConfirmDialog from "../ConfirmDialog";
import IconActionButton from "../ui/IconActionButton";
import { ACCEPTED_IMAGE_TYPES, uploadImage } from "../../../services/mediaService";
import { MAX_GALLERY_IMAGES, addImages, makePrimary, moveImage, removeImage } from "./galleryList";

interface ProductGalleryProps {
    value: string[];
    onChange: (next: string[]) => void;
    disabled?: boolean;
}

const inputClass =
    "h-11 w-full rounded-2xl border border-[#FFD4E1] bg-[#FFF7FA] px-4 text-sm text-[#2B1B24] outline-none placeholder:text-[#b59aa4] focus:border-[#F999B7]";
const textButton =
    "inline-flex h-11 shrink-0 items-center gap-2 rounded-2xl border border-[#F999B7] bg-white px-4 text-sm font-semibold text-[#B14063] disabled:cursor-not-allowed disabled:opacity-60";

/**
 * Bộ ảnh sản phẩm trong form quản trị: lưới ảnh theo thứ tự, ảnh đầu có nhãn "Ảnh đại diện"; nút biểu tượng đặt đại
 * diện, đưa lên trước / ra sau, xoá (đỏ); thêm bằng dán URL hoặc tải tệp (POST /media/upload). Tối đa
 * MAX_GALLERY_IMAGES ảnh; xoá ảnh cuối cùng phải xác nhận. Logic thuần ở `galleryList.ts`.
 */
export default function ProductGallery({ value, onChange, disabled = false }: ProductGalleryProps) {
    const headingId = useId();
    const urlId = useId();
    const fileRef = useRef<HTMLInputElement | null>(null);
    const [url, setUrl] = useState("");
    const [uploading, setUploading] = useState(false);
    const [message, setMessage] = useState<{ tone: "error" | "info"; text: string } | null>(null);
    const [confirmClear, setConfirmClear] = useState(false);
    // Ảnh đang xem lớn (bấm vào ảnh); null = đang đóng.
    const [previewIndex, setPreviewIndex] = useState<number | null>(null);

    const full = value.length >= MAX_GALLERY_IMAGES;
    const busy = disabled || uploading;
    const fullReason = `Đã đủ ${MAX_GALLERY_IMAGES} ảnh, xoá bớt để thêm ảnh khác.`;

    const add = (urls: string[], base = value) => {
        const result = addImages(base, urls);
        onChange(result.list);
        const notes = [
            result.duplicates ? `${result.duplicates} ảnh đã có trong bộ ảnh nên bỏ qua.` : "",
            result.overLimit ? `${result.overLimit} ảnh không thêm được vì tối đa ${MAX_GALLERY_IMAGES} ảnh.` : "",
        ].filter(Boolean);
        setMessage(notes.length ? { tone: "info", text: notes.join(" ") } : null);
        return result.list;
    };

    const addUrl = () => {
        const text = url.trim();
        if (!text) return;
        if (!/^(https?:\/\/|\/)/i.test(text)) {
            setMessage({ tone: "error", text: "Đường dẫn ảnh phải bắt đầu bằng http://, https:// hoặc /." });
            return;
        }
        add([text]);
        setUrl("");
    };

    const onUrlKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        // Enter trong ô URL thêm ảnh, không gửi cả form sản phẩm.
        if (event.key === "Enter") {
            event.preventDefault();
            if (!full && !busy) addUrl();
        }
    };

    const uploadFiles = async (files: File[]) => {
        if (!files.length) return;
        setMessage(null);
        setUploading(true);
        let list = value;
        const errors: string[] = [];
        try {
            for (const file of files) {
                if (list.length >= MAX_GALLERY_IMAGES) {
                    errors.push(`Bỏ qua "${file.name}": tối đa ${MAX_GALLERY_IMAGES} ảnh.`);
                    continue;
                }
                try {
                    const media = await uploadImage(file, "products");
                    list = add([media.url], list);
                } catch (uploadError) {
                    errors.push(`"${file.name}": ${uploadError instanceof Error ? uploadError.message : "không tải được ảnh lên."}`);
                }
            }
        } finally {
            setUploading(false);
            if (fileRef.current) fileRef.current.value = "";
        }
        if (errors.length) setMessage({ tone: "error", text: errors.join(" ") });
    };

    const remove = (index: number) => {
        if (value.length === 1) {
            setConfirmClear(true);
            return;
        }
        onChange(removeImage(value, index));
    };

    return (
        <section aria-labelledby={headingId} className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h4 id={headingId} className="text-sm font-semibold text-[#2B1B24]">
                    Ảnh sản phẩm
                </h4>
                <span className="text-xs text-[#7A6A70]">
                    {value.length}/{MAX_GALLERY_IMAGES} ảnh · ảnh đầu tiên là ảnh đại diện (thẻ sản phẩm, giỏ, đơn mới)
                </span>
            </div>

            {value.length ? (
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                    {value.map((src, index) => (
                        <li
                            key={src}
                            className={`overflow-hidden rounded-2xl border bg-white ${
                                index === 0 ? "border-[#F999B7] ring-1 ring-[#F999B7]" : "border-[#FFE3EC]"
                            }`}>
                            <div className="relative aspect-square bg-[#FFF7FA]">
                                {/* Ảnh dán URL hoặc tải lên có thể nằm ở host không khai trong next.config: dùng <img>. */}
                                <button
                                    type="button"
                                    onClick={() => setPreviewIndex(index)}
                                    title="Xem ảnh lớn"
                                    className="block h-full w-full cursor-zoom-in outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#F999B7]">
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                        src={src}
                                        alt={`Xem ảnh lớn: ảnh ${index + 1}${index === 0 ? " (ảnh đại diện)" : ""}`}
                                        className="h-full w-full object-contain"
                                        loading="lazy"
                                    />
                                </button>
                                <span className="absolute left-2 top-2 rounded-full bg-white/95 px-2 py-0.5 text-[11px] font-semibold text-[#7A6A70] shadow-sm">
                                    {index + 1}
                                </span>
                                {index === 0 ? (
                                    <span className="absolute bottom-2 left-2 rounded-full bg-[#B14063] px-2 py-0.5 text-[11px] font-semibold text-white">
                                        Ảnh đại diện
                                    </span>
                                ) : null}
                            </div>
                            <div className="flex items-center justify-between gap-1 border-t border-[#FFE3EC] p-1.5">
                                <IconActionButton
                                    label={`Đặt ảnh ${index + 1} làm ảnh đại diện`}
                                    icon={Star}
                                    onClick={() => onChange(makePrimary(value, index))}
                                    disabled={busy || index === 0}
                                    disabledReason={index === 0 ? "Đang là ảnh đại diện" : "Đang lưu hoặc tải ảnh"}
                                />
                                <IconActionButton
                                    label={`Đưa ảnh ${index + 1} lên trước`}
                                    icon={ChevronLeft}
                                    onClick={() => onChange(moveImage(value, index, -1))}
                                    disabled={busy || index === 0}
                                    disabledReason={index === 0 ? "Đã ở đầu bộ ảnh" : "Đang lưu hoặc tải ảnh"}
                                />
                                <IconActionButton
                                    label={`Đưa ảnh ${index + 1} xuống sau`}
                                    icon={ChevronRight}
                                    onClick={() => onChange(moveImage(value, index, 1))}
                                    disabled={busy || index === value.length - 1}
                                    disabledReason={index === value.length - 1 ? "Đã ở cuối bộ ảnh" : "Đang lưu hoặc tải ảnh"}
                                />
                                <IconActionButton
                                    label={`Xoá ảnh ${index + 1}`}
                                    icon={Trash2}
                                    tone="danger"
                                    onClick={() => remove(index)}
                                    disabled={busy}
                                    disabledReason="Đang lưu hoặc tải ảnh"
                                />
                            </div>
                        </li>
                    ))}
                </ul>
            ) : (
                <p className="rounded-2xl border border-dashed border-[#FFD4E1] bg-[#FFF7FA] px-4 py-6 text-center text-sm text-[#7A6A70]">
                    Chưa có ảnh nào. Cửa hàng sẽ hiện ô giữ chỗ cho tới khi có ảnh.
                </p>
            )}

            <div className="flex flex-col gap-2 sm:flex-row">
                <label htmlFor={urlId} className="sr-only">
                    Đường dẫn ảnh
                </label>
                <input
                    id={urlId}
                    value={url}
                    onChange={(event) => setUrl(event.target.value)}
                    onKeyDown={onUrlKeyDown}
                    disabled={busy || full}
                    className={inputClass}
                    placeholder="Dán đường dẫn ảnh https://..."
                />
                <button type="button" onClick={addUrl} disabled={busy || full || !url.trim()} className={textButton}>
                    <Link2 size={16} aria-hidden="true" /> Thêm
                </button>
                <button type="button" onClick={() => fileRef.current?.click()} disabled={busy || full} className={textButton}>
                    {uploading ? (
                        <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                    ) : (
                        <ImagePlus size={16} aria-hidden="true" />
                    )}
                    {uploading ? "Đang tải..." : "Tải ảnh"}
                </button>
                <input
                    ref={fileRef}
                    type="file"
                    multiple
                    accept={ACCEPTED_IMAGE_TYPES.join(",")}
                    className="hidden"
                    onChange={(event) => void uploadFiles(Array.from(event.target.files ?? []))}
                />
            </div>
            <p className="text-xs text-[#7A6A70]">
                {full
                    ? fullReason
                    : "Ảnh JPG, PNG, WEBP hoặc GIF, tối đa 10 MB mỗi ảnh; chọn được nhiều tệp một lần. Ảnh của từng phân loại sửa ở bảng phân loại."}
            </p>
            {message ? (
                <p
                    role={message.tone === "error" ? "alert" : "status"}
                    className={`text-xs ${message.tone === "error" ? "text-[#c25879]" : "text-[#7A6A70]"}`}>
                    {message.text}
                </p>
            ) : null}

            {previewIndex !== null && value.length ? (
                <ProductLightbox
                    images={value}
                    name="Ảnh sản phẩm"
                    index={Math.min(previewIndex, value.length - 1)}
                    onIndexChange={setPreviewIndex}
                    onClose={() => setPreviewIndex(null)}
                />
            ) : null}

            <ConfirmDialog
                open={confirmClear}
                trapFocus
                title="Xoá ảnh cuối cùng?"
                description="Sản phẩm sẽ không còn ảnh nào: thẻ sản phẩm, giỏ và đơn mới chỉ hiện ô giữ chỗ. Thay đổi chỉ áp dụng khi bấm Lưu sản phẩm."
                confirmLabel="Xoá ảnh"
                danger
                onClose={() => setConfirmClear(false)}
                onConfirm={() => {
                    onChange([]);
                    setConfirmClear(false);
                }}
            />
        </section>
    );
}
