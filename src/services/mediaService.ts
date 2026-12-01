import { apiRequest } from "../lib/apiClient";
import type { UploadedMedia } from "../types/content";

// Khớp BFF (MEDIA_UPLOAD_MAX_BYTES) và dịch vụ media (MEDIA_MAX_FILE_BYTES): cùng 10 MB, chỉ bốn loại ảnh này.
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

// Thư mục lưu trên máy chủ mà /media/upload cho phép.
export type MediaUploadFolder = "products" | "content" | "banners" | "brands" | "uploads";

/** Tải một ảnh lên qua POST /media/upload (multipart, trường `file`, cần đăng nhập, JPG/PNG/WEBP/GIF tối đa 10 MB). */
export async function uploadImage(
    file: File,
    folder?: MediaUploadFolder,
): Promise<UploadedMedia> {
    if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
        throw new Error("Chỉ nhận ảnh JPG, PNG, WEBP hoặc GIF.");
    }
    if (file.size > MAX_UPLOAD_BYTES) {
        throw new Error("Ảnh vượt quá 10 MB. Vui lòng chọn ảnh nhỏ hơn.");
    }

    const form = new FormData();
    if (folder) form.append("folder", folder);
    form.append("file", file);
    return apiRequest<UploadedMedia>({
        url: "/media/upload",
        method: "POST",
        data: form,
        // apiClient mặc định gửi JSON và axios sẽ đổi FormData thành JSON nếu giữ header đó;
        // khai multipart để axios gửi nguyên FormData (trình duyệt tự thêm boundary).
        headers: { "Content-Type": "multipart/form-data" },
    });
}
