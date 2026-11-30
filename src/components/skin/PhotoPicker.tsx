"use client";

import { useRef, type ChangeEvent, type RefObject } from "react";
import { AlertCircle, Camera, ImagePlus, Plus, X } from "lucide-react";
import { KIND_LABEL, MAX_SKIN_PHOTOS } from "../../lib/skin/labels";
import {
    isUsablePhoto,
    type PhotoKind,
    type PreparedPhoto,
} from "../../lib/skin/photo";
import { SKIN_BTN_PRIMARY, SKIN_BTN_SECONDARY, SkinSpinner } from "./SkinUi";

export interface TrayItem {
    id: number;
    origin: "upload" | "webcam";
    /** null khi trình duyệt còn đang đọc ảnh và tìm khuôn mặt. */
    photo: PreparedPhoto | null;
    /** Lý do máy chủ từ chối ảnh này ở lần gửi gần nhất. */
    rejected?: string;
}

/** Lý do ngắn hiện ngay trên ô ảnh không dùng được (câu đầy đủ nằm dưới các ô). */
const SHORT_PROBLEM: Partial<Record<PhotoKind, string>> = {
    many_faces: "Nhiều người",
    unreadable: "Không mở được",
};

const TILE =
    "relative aspect-[3/4] w-full overflow-hidden rounded-[18px] sm:rounded-[22px]";
const COMPACT_ACTION =
    "inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-[#EADEE5] bg-white px-2 text-sm font-semibold text-[#5A3C4B] transition-colors hover:bg-[#F8EEF3] focus-visible:outline-[#A73458] disabled:opacity-50";

/** Ba ô ảnh lớn + nút "Chụp ảnh" / "Chọn ảnh có sẵn". Ô đã có ảnh hiện đúng góc máy nhận ra (`photo.kind`),
 *  vì ảnh có thể tới theo thứ tự bất kỳ; nhãn theo vị trí chỉ là gợi ý trên ô trống. */
export default function PhotoPicker({
    items,
    disabled = false,
    compact = false,
    onAddFiles,
    onOpenCamera,
    onRemove,
    fileInputRef,
}: {
    items: TrayItem[];
    disabled?: boolean;
    compact?: boolean;
    onAddFiles: (files: File[]) => void;
    onOpenCamera: () => void;
    onRemove: (id: number) => void;
    /** Cho nơi khác (hộp camera) mở hộp chọn tệp. */
    fileInputRef?: RefObject<HTMLInputElement | null>;
}) {
    const ownRef = useRef<HTMLInputElement>(null);
    const inputRef = fileInputRef || ownRef;
    const full = items.length >= MAX_SKIN_PHOTOS;
    const hasFront = items.some((item) => item.photo?.kind === "front");
    const emptyCount = Math.max(MAX_SKIN_PHOTOS - items.length, 0);
    const tile = compact ? "relative aspect-[4/3] min-h-24 w-full overflow-hidden rounded-xl sm:rounded-2xl" : TILE;

    const handleFiles = (event: ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(event.target.files || []);
        event.target.value = ""; // chọn lại đúng tệp vừa bỏ vẫn nhận
        if (files.length) onAddFiles(files);
    };

    // Trên điện thoại, hộp chọn tệp ảnh của hệ điều hành cho chọn cả "Chụp ảnh" lẫn "Thư viện".
    const openFiles = () => inputRef.current?.click();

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

            <ul
                aria-label={`Ảnh đã chọn: ${items.length}/${MAX_SKIN_PHOTOS}`}
                className="m-0 grid list-none grid-cols-3 gap-2 p-0 sm:gap-3">
                {items.map((item, index) => {
                    const kind = item.photo?.kind;
                    const unusable = kind !== undefined && !isUsablePhoto(kind);
                    const bad = Boolean(item.rejected) || unusable;
                    const label = kind ? KIND_LABEL[kind] : "Đang đọc…";
                    const reason = item.rejected
                        ? "Chưa dùng được"
                        : kind
                          ? SHORT_PROBLEM[kind]
                          : undefined;
                    return (
                        <li key={item.id}>
                            <div
                                className={`${tile} border-2 bg-[#FFF7FA] ${
                                    bad ? "border-[#e2557f]" : "border-[#FFD4E1]"
                                }`}>
                                {item.photo?.image ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img
                                        src={item.photo.image}
                                        alt={`Ảnh ${index + 1}: ${label}`}
                                        className={`h-full w-full object-cover ${
                                            bad ? "opacity-50" : ""
                                        }`}
                                    />
                                ) : item.photo ? null : (
                                    <span
                                        role="status"
                                        className="flex h-full w-full flex-col items-center justify-center gap-2 px-1 text-center text-xs font-medium text-[#7A6A70]">
                                        <SkinSpinner className="h-6 w-6 text-[#F999B7]" />
                                        Đang đọc ảnh…
                                    </span>
                                )}

                                {bad && reason ? (
                                    <span className="absolute inset-x-1.5 top-1/2 flex -translate-y-1/2 flex-col items-center gap-1 rounded-xl bg-white/90 px-1.5 py-2 text-center text-[11px] font-bold leading-tight text-[#b14063] sm:text-xs">
                                        <AlertCircle
                                            className="h-4 w-4 shrink-0"
                                            aria-hidden="true"
                                        />
                                        {reason}
                                    </span>
                                ) : null}

                                {item.photo && !(bad && reason && !item.rejected) ? (
                                    <span
                                        className={`absolute inset-x-1.5 bottom-1.5 truncate rounded-full px-2 py-1 text-center text-[11px] font-bold leading-4 shadow-sm sm:text-xs ${
                                            bad
                                                ? "bg-[#e2557f] text-white"
                                                : "bg-white/95 text-[#2B1B24]"
                                        }`}>
                                        {label}
                                    </span>
                                ) : null}

                                <button
                                    type="button"
                                    onClick={() => onRemove(item.id)}
                                    disabled={disabled}
                                    aria-label={`Bỏ ảnh ${index + 1}`}
                                    className="group absolute right-0 top-0 flex h-11 w-11 items-center justify-center rounded-full focus:outline-none disabled:opacity-60">
                                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#2B1B24]/75 text-white shadow transition group-hover:bg-[#2B1B24] group-focus-visible:ring-2 group-focus-visible:ring-white group-focus-visible:ring-offset-2 group-focus-visible:ring-offset-[#B14063]">
                                        <X
                                            className="h-4 w-4"
                                            aria-hidden="true"
                                        />
                                    </span>
                                </button>
                            </div>
                        </li>
                    );
                })}

                {Array.from({ length: emptyCount }, (_, slot) => {
                    const front = slot === 0 && !hasFront;
                    const title = front ? "Nhìn thẳng" : "Góc nghiêng";
                    // Ảnh nhìn thẳng không bắt buộc (thiếu thì vẫn phân tích được mụn) nên chỉ ghi "Nên có".
                    const hint = front ? "Nên có" : "Không bắt buộc";
                    return (
                        <li key={`empty-${slot}`}>
                            <button
                                type="button"
                                onClick={openFiles}
                                disabled={disabled}
                                aria-label={`Thêm ảnh ${title.toLowerCase()} (${hint.toLowerCase()}): chọn ảnh có sẵn`}
                                className={`${tile} flex flex-col items-center justify-center border-dashed px-1 text-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B14063] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${
                                    compact
                                        ? `gap-1 border ${front ? "border-[#D8A9BE] bg-[#FAEFF5] hover:bg-[#F6E5EF]" : "border-[#E6D6E0] bg-white hover:bg-[#FAEFF5]"}`
                                        : `gap-1.5 border-2 ${front
                                        ? "border-[#F999B7] bg-[#FFF0F5] hover:bg-[#FFE5ED]"
                                        : "border-[#FFD4E1] bg-[#FFF7FA] hover:border-[#F999B7] hover:bg-[#FFF0F5]"}`
                                }`}>
                                <span
                                    aria-hidden="true"
                                    className={`flex items-center justify-center rounded-full ${
                                        compact
                                            ? "h-7 w-7 bg-[#F6E5EF] text-[#A73458] sm:h-8 sm:w-8"
                                            : `h-9 w-9 sm:h-11 sm:w-11 ${front
                                            ? "bg-[#F999B7] text-white"
                                            : "bg-white text-[#F999B7]"}`
                                    }`}>
                                    <Plus className={compact ? "h-4 w-4" : "h-5 w-5"} />
                                </span>
                                <span className="text-xs font-bold text-[#2B1B24] sm:text-sm">
                                    {title}
                                </span>
                                <span
                                    className={`text-[11px] leading-tight sm:text-xs ${
                                        front && !compact
                                            ? "rounded-full bg-white px-2 py-0.5 font-semibold text-[#B14063]"
                                            : "text-[#7A6A70]"
                                    }`}>
                                    {hint}
                                </span>
                            </button>
                        </li>
                    );
                })}
            </ul>

            <div className={compact ? "mt-3 grid grid-cols-2 gap-2 sm:gap-3" : "mt-4 grid gap-2.5 sm:grid-cols-2 sm:gap-3"}>
                <button
                    type="button"
                    onClick={onOpenCamera}
                    disabled={disabled || full}
                    className={compact ? COMPACT_ACTION : `${
                        items.length === 0 ? SKIN_BTN_PRIMARY : SKIN_BTN_SECONDARY
                    } min-h-12 w-full text-base`}>
                    <Camera className="h-5 w-5" aria-hidden="true" />
                    Chụp ảnh
                </button>
                <button
                    type="button"
                    onClick={openFiles}
                    disabled={disabled || full}
                    className={compact ? COMPACT_ACTION : `${SKIN_BTN_SECONDARY} min-h-12 w-full text-base`}>
                    <ImagePlus className="h-5 w-5" aria-hidden="true" />
                    {compact ? "Chọn ảnh" : "Chọn ảnh có sẵn"}
                </button>
            </div>
        </div>
    );
}
