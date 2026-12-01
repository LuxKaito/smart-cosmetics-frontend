"use client";

import { useRef, useState } from "react";
import { ImagePlus, Loader2, X } from "lucide-react";
import {
    ACCEPTED_IMAGE_TYPES,
    uploadImage,
    type MediaUploadFolder,
} from "../../services/mediaService";
import type { UploadedMedia } from "../../types/content";

interface ImageUploadFieldProps {
    value: string;
    onChange: (url: string) => void;
    onUploaded?: (media: UploadedMedia) => void;
    disabled?: boolean;
    previewClassName?: string;
    folder?: MediaUploadFolder;
    /** Chữ của nút xoá ảnh (mặc định "Xoá ảnh"). */
    removeLabel?: string;
}

const inputClass =
    "h-11 w-full rounded-2xl border border-[#FFD4E1] bg-[#FFF7FA] px-4 text-sm text-[#2B1B24] outline-none placeholder:text-[#b59aa4] focus:border-[#F999B7]";

// Ô ảnh cho biểu mẫu quản trị: dán URL có sẵn, tải tệp lên qua POST /media/upload, hoặc xoá ảnh (onChange("")).
export default function ImageUploadField({
    value,
    onChange,
    onUploaded,
    disabled = false,
    previewClassName = "h-32 w-full",
    folder,
    removeLabel = "Xoá ảnh",
}: ImageUploadFieldProps) {
    const fileRef = useRef<HTMLInputElement | null>(null);
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState("");

    const handleFile = async (file?: File) => {
        if (!file) return;
        setError("");
        setUploading(true);
        try {
            const media = await uploadImage(file, folder);
            onChange(media.url);
            onUploaded?.(media);
        } catch (uploadError) {
            setError(
                uploadError instanceof Error
                    ? uploadError.message
                    : "Không tải được ảnh lên.",
            );
        } finally {
            setUploading(false);
            if (fileRef.current) fileRef.current.value = "";
        }
    };

    return (
        <div className="space-y-2">
            <div className="flex gap-2">
                <input
                    value={value}
                    onChange={(event) => onChange(event.target.value)}
                    disabled={disabled || uploading}
                    className={inputClass}
                    placeholder="https://... hoặc tải ảnh lên"
                />
                <button
                    type="button"
                    disabled={disabled || uploading}
                    onClick={() => fileRef.current?.click()}
                    className="inline-flex h-11 shrink-0 items-center gap-2 rounded-2xl border border-[#F999B7] bg-white px-4 text-sm font-semibold text-[#F999B7] disabled:cursor-not-allowed disabled:opacity-60">
                    {uploading ? (
                        <Loader2 size={16} className="animate-spin" />
                    ) : (
                        <ImagePlus size={16} />
                    )}
                    {uploading ? "Đang tải..." : "Tải ảnh"}
                </button>
                <input
                    ref={fileRef}
                    type="file"
                    accept={ACCEPTED_IMAGE_TYPES.join(",")}
                    className="hidden"
                    onChange={(event) => void handleFile(event.target.files?.[0])}
                />
            </div>
            <p className="text-xs text-[#7A6A70]">Ảnh JPG, PNG, WEBP hoặc GIF, tối đa 10 MB.</p>
            {error ? <p className="text-xs text-[#c25879]">{error}</p> : null}
            {value ? (
                <div className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                        src={value}
                        alt="Xem trước ảnh"
                        className={`${previewClassName} rounded-2xl border border-[#FFE3EC] bg-[#FFF7FA] object-contain`}
                    />
                    <button
                        type="button"
                        disabled={disabled || uploading}
                        onClick={() => onChange("")}
                        className="absolute right-2 top-2 inline-flex h-8 items-center gap-1 rounded-xl border border-[#FFD4E1] bg-white/95 px-3 text-xs font-semibold text-[#c25879] shadow-sm disabled:opacity-60">
                        <X size={14} /> {removeLabel}
                    </button>
                </div>
            ) : null}
        </div>
    );
}
