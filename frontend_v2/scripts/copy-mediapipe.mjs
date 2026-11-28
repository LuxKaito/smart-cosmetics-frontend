// Chép runtime WebAssembly của MediaPipe Tasks Vision từ node_modules vào public/mediapipe để trình duyệt tải
// từ chính máy chủ frontend (không phụ thuộc CDN). Chạy tự động trước `next dev` và `next build`.
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "node_modules", "@mediapipe", "tasks-vision", "wasm");
const dst = join(root, "public", "mediapipe");
mkdirSync(dst, { recursive: true });
for (const file of ["vision_wasm_internal.js", "vision_wasm_internal.wasm"]) {
    if (!existsSync(join(src, file))) {
        throw new Error(`Thiếu ${file}: hãy chạy npm ci trước.`);
    }
    copyFileSync(join(src, file), join(dst, file));
}
console.log("MediaPipe wasm -> public/mediapipe");
