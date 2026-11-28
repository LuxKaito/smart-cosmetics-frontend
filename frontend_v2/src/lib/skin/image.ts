// Đọc ảnh của khách và mã hoá lại thành JPEG ngay trên trình duyệt (ảnh vẽ lại từ canvas: đúng chiều,
// không còn EXIF / GPS của ảnh gốc). Chỉ gọi từ trình duyệt.

// Không thu nhỏ quá tay: ảnh mất chi tiết làm mô hình bỏ sót nốt mụn nhỏ. 3000 px cạnh dài: ảnh gửi đi ~1–2 MB.
const MAX_SIDE = 3000;
// Máy chủ nhận tối đa 8.000.000 ký tự cho một ảnh (kể cả tiền tố data URL); chừa khoảng an toàn.
const MAX_IMAGE_CHARS = 7_500_000;
const JPEG_QUALITIES = [0.92, 0.85, 0.75];

/** Vẽ ảnh / khung video ra canvas, thu nhỏ nếu cạnh dài quá `maxSide`; không lật gương. */
export function toCanvas(
    source: CanvasImageSource,
    width: number,
    height: number,
    maxSide = MAX_SIDE,
): HTMLCanvasElement {
    const scale = Math.min(1, maxSide / Math.max(width, height, 1));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("CANVAS_UNAVAILABLE");
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    return canvas;
}

/** JPEG (data URL) mã hoá lại từ canvas; tự giảm chất lượng rồi kích thước nếu vượt giới hạn của máy chủ. */
export function toJpeg(canvas: HTMLCanvasElement): string {
    let current = canvas;
    for (let attempt = 0; attempt < 4; attempt += 1) {
        for (const quality of JPEG_QUALITIES) {
            const dataUrl = current.toDataURL("image/jpeg", quality);
            if (dataUrl.length <= MAX_IMAGE_CHARS) return dataUrl;
        }
        current = toCanvas(
            current,
            current.width,
            current.height,
            Math.round(Math.max(current.width, current.height) * 0.75),
        );
    }
    return current.toDataURL("image/jpeg", 0.7);
}

/** Đọc tệp ảnh ra canvas đúng chiều (trình duyệt xoay theo EXIF). Ném lỗi khi không đọc được. */
export async function loadImageFile(file: File): Promise<HTMLCanvasElement> {
    try {
        const bitmap = await createImageBitmap(file, {
            imageOrientation: "from-image",
        });
        try {
            return toCanvas(bitmap, bitmap.width, bitmap.height);
        } finally {
            bitmap.close();
        }
    } catch {
        // Trình duyệt cũ không nhận tham số của createImageBitmap: đọc qua thẻ <img>.
        const url = URL.createObjectURL(file);
        try {
            const image = new Image();
            image.src = url;
            await image.decode();
            return toCanvas(image, image.naturalWidth, image.naturalHeight);
        } finally {
            URL.revokeObjectURL(url);
        }
    }
}
