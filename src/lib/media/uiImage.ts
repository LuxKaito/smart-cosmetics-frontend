import { API_PREFIX } from "../config";
import manifest from "./uiImages.json";

// Ảnh trang trí giao diện (linh vật, ảnh banner mặc định) nằm trên kho ảnh (R2), không còn trong public/.
// `uiImages.json` do script backend `tools/seed/ui-images-to-r2.js` (npx nx run catalog:seed-ui-images) ghi: khoá là
// đường dẫn public cũ, `path` là mã tệp tính từ route /files của BFF, không kèm máy chủ.
type UiImageEntry = { path: string; sha256: string };

const entries: Readonly<Record<string, UiImageEntry | undefined>> = manifest;

/**
 * Địa chỉ ảnh giao diện theo đường dẫn public cũ (`/mascots/flash-sale-cat.png`): tệp BFF phát
 * (`${NEXT_PUBLIC_API_URL}/files/<mã tệp>`), hoặc chính đường dẫn đó khi bảng tra chưa có mục.
 * Ảnh BFF phát không qua bộ tối ưu của Next: truyền `unoptimized={!canOptimizeImage(src)}` cho `next/image`.
 */
export function uiImage(publicPath: string): string {
    const entry = entries[publicPath];
    return entry ? `${API_PREFIX}/files/${entry.path}` : publicPath;
}
