"use client";

import { useRef, type ChangeEvent, type RefObject } from "react";
import { Camera, ImagePlus, X } from "lucide-react";
import { KIND_LABEL, MAX_SKIN_PHOTOS } from "../../lib/skin/labels";
import { isUsablePhoto, type PreparedPhoto } from "../../lib/skin/photo";
import { SKIN_BTN_SECONDARY, SkinSpinner } from "./SkinUi";

export interface TrayItem {
    id: number;
    origin: "upload" | "webcam";
    /** null khi trình duyệt còn đang đọc ảnh và tìm khuôn mặt. */
    photo: PreparedPhoto | null;
    /** Lý do máy chủ từ chối ảnh này ở lần gửi gần nhất. */
    rejected?: string;
}

/** Chọn 1–3 ảnh từ máy hoặc mở camera; hiện ảnh nhỏ kèm nhãn góc chụp và nút bỏ từng ảnh. */
export default function PhotoPicker({
    items,
    disabled = false,
    onAddFiles,
    onOpenCamera,
    onRemove,
    fileInputRef,
}: {
    items: TrayItem[];
    disabled?: boolean;
    onAddFiles: (files: File[]) => void;
    onOpenCamera: () => void;
    onRemove: (id: number) => void;
    /** Cho nơi khác (hộp camera) mở hộp chọn tệp. */
    fileInputRef?: RefObject<HTMLInputElement>;
}) {
    const ownRef = useRef<HTMLInputElement>(null);
    const inputRef = fileInputRef || ownRef;
    const full = items.length >= MAX_SKIN_PHOTOS;

    const handleFiles = (event: ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(event.target.files || []);
        event.target.value = ""; // chọn lại đúng tệp vừa bỏ vẫn nhận
        if (files.length) onAddFiles(files);
    };

    return (
        <div>
            <input
                ref={inputRef}
                type="file"
                accept="image/*"
                multiple
                hidden
                onChange={handleFiles}
            />
            <div className="flex flex-wrap gap-3">
                <button
                    type="button"
                    onClick={() => inputRef.current?.click()}
                    disabled={disabled || full}
                    className={SKIN_BTN_SECONDARY}>
                    <ImagePlus className="h-4 w-4" aria-hidden="true" />
                    Chọn ảnh từ máy
                </button>
                <button
                    type="button"
                    onClick={onOpenCamera}
                    disabled={disabled || full}
                    className={SKIN_BTN_SECONDARY}>
                    <Camera className="h-4 w-4" aria-hidden="true" />
                    Chụp bằng camera
                </button>
            </div>
            <p className="mt-2 text-xs text-[#7A6A70]">
                Tối đa {MAX_SKIN_PHOTOS} ảnh: nhìn thẳng, nghiêng trái, nghiêng
                phải hoặc ảnh chụp cận vùng da. Đã chọn {items.length}/
                {MAX_SKIN_PHOTOS}.
            </p>

            {items.length > 0 ? (
                <ul
                    aria-label="Ảnh đã chọn"
                    className="mt-4 flex list-none flex-wrap gap-3 p-0">
                    {items.map((item, index) => {
                        const kind = item.photo?.kind;
                        const bad =
                            Boolean(item.rejected) ||
                            (kind !== undefined && !isUsablePhoto(kind));
                        const label = kind ? KIND_LABEL[kind] : "Đang xem…";
                        return (
                            <li key={item.id} className="relative">
                                <div
                                    className={`h-28 w-24 overflow-hidden rounded-2xl border-2 bg-[#FFF7FA] ${
                                        bad
                                            ? "border-[#e2557f]"
                                            : "border-[#FFD4E1]"
                                    }`}>
                                    {item.photo?.image ? (
                                        // eslint-disable-next-line @next/next/no-img-element
                                        <img
                                            src={item.photo.image}
                                            alt={`Ảnh ${index + 1}: ${label}`}
                                            className={`h-full w-full object-cover ${
                                                bad ? "opacity-60" : ""
                                            }`}
                                        />
                                    ) : (
                                        <span className="flex h-full w-full items-center justify-center text-[#F999B7]">
                                            {item.photo ? (
                                                <X
                                                    className="h-5 w-5"
                                                    aria-hidden="true"
                                                />
                                            ) : (
                                                <SkinSpinner className="h-5 w-5" />
                                            )}
                                        </span>
                                    )}
                                </div>
                                <span
                                    className={`absolute inset-x-1 bottom-1 truncate rounded-full px-1.5 py-0.5 text-center text-[11px] font-semibold leading-4 ${
                                        bad
                                            ? "bg-[#e2557f] text-white"
                                            : "bg-white/90 text-[#2B1B24]"
                                    }`}>
                                    {label}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => onRemove(item.id)}
                                    disabled={disabled}
                                    aria-label={`Bỏ ảnh ${index + 1}`}
                                    className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-[#2B1B24] text-white shadow disabled:opacity-60">
                                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                            </li>
                        );
                    })}
                </ul>
            ) : null}
        </div>
    );
}
