// Tìm sản phẩm bằng ảnh trong khung chat, qua BFF: POST /ai/vision/kind và /ai/vision/products.
// Thân là JSON {image: data URL} (schema PhotoIn của chatbot), không phải multipart. Ảnh được thu nhỏ
// trong trình duyệt trước khi gửi; chatbot không lưu ảnh.
import { fetchWithSessionRefresh } from "../lib/apiClient";
import { AI_API_PREFIX } from "../lib/config";
import {
    isRecord,
    normalizeProducts,
    readNumber,
    readText,
    toError,
    type ChatbotProduct,
} from "./chatbotService";

const MAX_SIDE = 1280;
const JPEG_QUALITY = 0.85;
export const MAX_PHOTO_BYTES = 15 * 1024 * 1024;

/** Đọc ảnh khách chọn, thu nhỏ cạnh dài về tối đa 1280 px và trả data URL JPEG. */
export async function photoToDataUrl(file: File): Promise<string> {
    if (!file.type.startsWith("image/")) {
        throw new Error("Tệp này không phải ảnh.");
    }
    if (file.size > MAX_PHOTO_BYTES) {
        throw new Error("Ảnh lớn hơn 15 MB, bạn chọn ảnh khác nhé.");
    }
    const bitmap = await createImageBitmap(file);
    try {
        const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(bitmap.width * scale);
        canvas.height = Math.round(bitmap.height * scale);
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Trình duyệt không xử lý được ảnh này.");
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL("image/jpeg", JPEG_QUALITY);
    } finally {
        bitmap.close();
    }
}

async function postPhoto(path: string, image: string): Promise<unknown> {
    const response = await fetchWithSessionRefresh(`${AI_API_PREFIX}/vision${path}`, {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image }),
    });
    if (!response.ok) throw await toError(response);
    return response.json();
}

/** Ảnh chụp sản phẩm hay ảnh da / khuôn mặt. */
export async function detectPhotoKind(image: string): Promise<"product" | "skin"> {
    const body = await postPhoto("/kind", image);
    return isRecord(body) && body.kind === "skin" ? "skin" : "product";
}

export interface PhotoSearchResult {
    category: string | null;
    matches: (ChatbotProduct & { score: number | null })[];
}

/** Các sản phẩm của cửa hàng giống ảnh nhất (tối đa 5) để khách tự chọn. */
export async function searchProductsByPhoto(image: string): Promise<PhotoSearchResult> {
    const body = await postPhoto("/products", image);
    const data = isRecord(body) ? body : {};
    const raw = Array.isArray(data.matches) ? data.matches : [];
    // Ghép điểm theo mã sản phẩm: normalizeProducts bỏ các mục hỏng nên không ghép theo vị trí được.
    const scoreById = new Map(
        raw.filter(isRecord).map((item) => [readText(item.product_id), readNumber(item.score)] as const),
    );
    return {
        category: readText(data.category),
        matches: normalizeProducts(raw).map((product) => ({
            ...product,
            score: scoreById.get(product.product_id ?? null) ?? null,
        })),
    };
}
