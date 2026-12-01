"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import Cropper, { type Area } from "react-easy-crop";
import { Check, ImagePlus, Loader2, X } from "lucide-react";
import {
    ACCEPTED_IMAGE_TYPES,
    MAX_UPLOAD_BYTES,
    uploadImage,
    type MediaUploadFolder,
} from "../../../services/mediaService";
import type { UploadedMedia } from "../../../types/content";

interface ImageCropFieldProps {
    /** URL ảnh đang dùng (chỉ xem trước; không cắt lại ảnh đã tải lên vì ảnh trên kho ảnh khác nguồn gốc). */
    value: string;
    /** Tỉ lệ khung cắt (rộng / cao), ví dụ 4 / 3. */
    aspect: number;
    /** Kích thước gợi ý (thường gấp đôi kích thước hiển thị lớn nhất): ảnh xuất ra không lớn hơn mức này. */
    outputSize?: { width: number; height: number };
    folder: MediaUploadFolder;
    onUploaded: (media: UploadedMedia) => void;
    /** Xoá ảnh đang dùng. */
    onClear?: () => void;
    disabled?: boolean;
    /** `id` của nhãn bên ngoài (đọc kèm nút chọn ảnh). */
    labelledBy?: string;
    invalid?: boolean;
    /** Báo cho form biết đang cắt / tải ảnh (để khoá nút lưu). */
    onBusyChange?: (busy: boolean) => void;
}

const WEBP_QUALITIES = [0.9, 0.8, 0.7];

const loadImage = (src: string) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error("Không đọc được ảnh này."));
        image.src = src;
    });

const canvasToBlob = (canvas: HTMLCanvasElement, type: string, quality: number) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

/**
 * Cắt phần `area` (pixel của ảnh gốc) ra canvas, thu nhỏ về tối đa `outputSize` (không phóng to), xuất WebP; trình duyệt
 * không xuất được WebP (blob ra kiểu khác) thì xuất JPEG. Giảm chất lượng dần cho tới khi dưới 10 MB.
 */
async function cropToFile(src: string, area: Area, aspect: number, outputSize?: { width: number; height: number }) {
    const image = await loadImage(src);
    const maxWidth = outputSize?.width && outputSize.width > 0 ? outputSize.width : area.width;
    const width = Math.max(1, Math.round(Math.min(area.width, maxWidth)));
    const height = Math.max(1, Math.round(width / aspect));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Trình duyệt không hỗ trợ cắt ảnh.");
    context.imageSmoothingQuality = "high";
    context.drawImage(image, area.x, area.y, area.width, area.height, 0, 0, width, height);

    for (const quality of WEBP_QUALITIES) {
        let blob = await canvasToBlob(canvas, "image/webp", quality);
        let type = "image/webp";
        if (blob && blob.type !== "image/webp") {
            blob = await canvasToBlob(canvas, "image/jpeg", quality);
            type = "image/jpeg";
        }
        if (!blob) throw new Error("Không xuất được ảnh đã cắt.");
        if (blob.size <= MAX_UPLOAD_BYTES) {
            return new File([blob], `anh-${Date.now()}.${type === "image/webp" ? "webp" : "jpg"}`, { type });
        }
    }
    throw new Error("Ảnh sau khi cắt vẫn lớn hơn 10 MB. Hãy chọn ảnh nhỏ hơn.");
}

/**
 * Ô ảnh có khung cắt đúng tỉ lệ (react-easy-crop): chọn tệp trên máy → kéo / thu phóng (chuột, chạm, hoặc phím mũi tên
 * khi khung cắt đang có tiêu điểm) → "Dùng ảnh này" cắt bằng canvas, xuất WebP rồi tải lên kho ảnh (`mediaService`).
 * Khung cắt nằm ngay trong form (không mở hộp thoại lồng nhau).
 */
export default function ImageCropField({
    value,
    aspect,
    outputSize,
    folder,
    onUploaded,
    onClear,
    disabled = false,
    labelledBy,
    invalid = false,
    onBusyChange,
}: ImageCropFieldProps) {
    const fileRef = useRef<HTMLInputElement | null>(null);
    const zoomId = useId();
    const hintId = useId();
    const [source, setSource] = useState<string | null>(null);
    const [crop, setCrop] = useState({ x: 0, y: 0 });
    const [zoom, setZoom] = useState(1);
    const [area, setArea] = useState<Area | null>(null);
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState("");

    // Thu hồi object URL của tệp đang cắt khi đổi tệp / rời form.
    useEffect(() => {
        if (!source) return;
        return () => URL.revokeObjectURL(source);
    }, [source]);

    useEffect(() => {
        onBusyChange?.(Boolean(source) || uploading);
    }, [source, uploading, onBusyChange]);

    const onCropComplete = useCallback((_: Area, pixels: Area) => setArea(pixels), []);

    const pickFile = (file?: File) => {
        if (fileRef.current) fileRef.current.value = "";
        if (!file) return;
        setError("");
        if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
            setError("Chỉ nhận ảnh JPG, PNG, WEBP hoặc GIF.");
            return;
        }
        // Tệp gốc có thể lớn hơn 10 MB: ảnh xuất ra sau khi cắt mới phải dưới 10 MB. Chặn tệp quá lớn để khỏi treo trình duyệt.
        if (file.size > 40 * 1024 * 1024) {
            setError("Ảnh quá lớn (trên 40 MB). Hãy chọn ảnh nhỏ hơn.");
            return;
        }
        setCrop({ x: 0, y: 0 });
        setZoom(1);
        setArea(null);
        setSource(URL.createObjectURL(file));
    };

    const confirmCrop = async () => {
        if (!source || !area) return;
        setUploading(true);
        setError("");
        try {
            const file = await cropToFile(source, area, aspect, outputSize);
            const media = await uploadImage(file, folder);
            onUploaded(media);
            setSource(null);
        } catch (uploadError) {
            setError(uploadError instanceof Error ? uploadError.message : "Không tải được ảnh lên.");
        } finally {
            setUploading(false);
        }
    };

    const sizeHint = outputSize?.width && outputSize.height ? `Gợi ý ${outputSize.width}×${outputSize.height} px. ` : "";
    const busy = disabled || uploading;

    return (
        <div className="space-y-2">
            {source ? (
                <div className="space-y-3 rounded-2xl border border-[#FFD4E1] bg-[#FFF7FA] p-3">
                    <div className="relative h-64 w-full overflow-hidden rounded-xl bg-[#2B1B24] sm:h-72">
                        <Cropper
                            image={source}
                            crop={crop}
                            zoom={zoom}
                            aspect={aspect}
                            minZoom={1}
                            maxZoom={4}
                            objectFit="contain"
                            onCropChange={setCrop}
                            onZoomChange={setZoom}
                            onCropComplete={onCropComplete}
                            classes={{
                                cropAreaClassName:
                                    "outline-none focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-0 focus-visible:outline-[#F999B7]",
                            }}
                            cropperProps={{
                                "aria-label": "Khung cắt ảnh: kéo hoặc dùng phím mũi tên để chọn vùng ảnh",
                                "aria-describedby": hintId,
                            }}
                        />
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                        <label htmlFor={zoomId} className="text-sm font-semibold text-[#2B1B24]">
                            Thu phóng
                        </label>
                        <input
                            id={zoomId}
                            type="range"
                            min={1}
                            max={4}
                            step={0.05}
                            value={zoom}
                            onChange={(event) => setZoom(Number(event.target.value))}
                            disabled={busy}
                            className="min-w-[8rem] flex-1 accent-[#B14063]"
                        />
                    </div>
                    <p id={hintId} className="text-xs text-[#6B5A62]">
                        Kéo ảnh (hoặc chọn khung rồi dùng phím mũi tên) để chọn phần hiển thị. {sizeHint}Ảnh được lưu
                        dạng WebP.
                    </p>
                    <div className="flex flex-wrap justify-end gap-2">
                        <button
                            type="button"
                            onClick={() => setSource(null)}
                            disabled={uploading}
                            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#FFD4E1] bg-white px-4 text-sm font-semibold text-[#2B1B24] outline-none focus-visible:ring-2 focus-visible:ring-[#F06C98] disabled:opacity-60">
                            <X size={15} aria-hidden="true" /> Bỏ ảnh này
                        </button>
                        <button
                            type="button"
                            onClick={() => void confirmCrop()}
                            disabled={busy || !area}
                            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#B14063] px-4 text-sm font-semibold text-white outline-none focus-visible:ring-2 focus-visible:ring-[#B14063] focus-visible:ring-offset-2 disabled:opacity-60">
                            {uploading ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <Check size={15} aria-hidden="true" />}
                            {uploading ? "Đang tải ảnh lên..." : "Dùng ảnh này"}
                        </button>
                    </div>
                </div>
            ) : (
                <div className="flex flex-wrap items-start gap-3">
                    <div
                        className={`relative w-full max-w-[16rem] overflow-hidden rounded-xl border bg-[#FFF7FA] ${
                            invalid ? "border-[#BE123C]" : "border-[#FFE3EC]"
                        }`}
                        style={{ aspectRatio: String(aspect), maxHeight: "16rem" }}>
                        {value ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={value} alt="Ảnh đang dùng" className="h-full w-full object-cover" />
                        ) : (
                            <span className="flex h-full w-full items-center justify-center p-2 text-center text-xs text-[#8C7A82]">
                                Chưa có ảnh
                            </span>
                        )}
                    </div>
                    <div className="flex flex-col gap-2">
                        <button
                            type="button"
                            disabled={busy}
                            aria-describedby={labelledBy}
                            onClick={() => fileRef.current?.click()}
                            className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#B14063] bg-white px-4 text-sm font-semibold text-[#B14063] outline-none focus-visible:ring-2 focus-visible:ring-[#F06C98] disabled:cursor-not-allowed disabled:opacity-60">
                            <ImagePlus size={16} aria-hidden="true" />
                            {value ? "Đổi ảnh" : "Chọn ảnh"}
                        </button>
                        {value && onClear ? (
                            <button
                                type="button"
                                disabled={busy}
                                onClick={onClear}
                                className="inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-[#BE123C] outline-none hover:bg-[#FFF1F2] focus-visible:ring-2 focus-visible:ring-[#BE123C] disabled:opacity-60">
                                <X size={15} aria-hidden="true" /> Xoá ảnh
                            </button>
                        ) : null}
                    </div>
                </div>
            )}
            <input
                ref={fileRef}
                type="file"
                accept={ACCEPTED_IMAGE_TYPES.join(",")}
                className="hidden"
                tabIndex={-1}
                aria-hidden="true"
                onChange={(event) => pickFile(event.target.files?.[0])}
            />
            {!source ? (
                <p className="text-xs text-[#6B5A62]">
                    {sizeHint}Chọn ảnh JPG, PNG, WEBP hoặc GIF rồi cắt theo đúng tỉ lệ ô.
                </p>
            ) : null}
            {error ? (
                <p role="alert" className="text-xs text-[#BE123C]">
                    {error}
                </p>
            ) : null}
        </div>
    );
}
