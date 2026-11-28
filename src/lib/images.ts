// Host ảnh sản phẩm mà bộ tối ưu ảnh của Next tải được (khớp `images.remotePatterns` trong next.config.mjs).
// Tệp do BFF phát (/api/v1/files/...) không qua bộ tối ưu: trong container, máy chủ Next không gọi được localhost:3300.
const OPTIMIZABLE_HOSTS = new Set(["product.hstatic.net", "cdn.hstatic.net", "media.hcdn.vn"]);

/** true khi `next/image` được phép tối ưu ảnh này; false thì truyền `unoptimized`. */
export function canOptimizeImage(src: string): boolean {
    if (src.startsWith("/")) return !src.startsWith("//");
    try {
        const url = new URL(src);
        return url.protocol === "https:" && OPTIMIZABLE_HOSTS.has(url.hostname);
    } catch {
        return false;
    }
}
