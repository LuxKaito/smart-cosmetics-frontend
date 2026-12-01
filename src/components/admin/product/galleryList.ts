/**
 * Phần thuần của bộ ảnh sản phẩm trong form quản trị (có test `galleryList.test.mjs`). Ảnh đầu tiên là ảnh đại diện
 * (thẻ sản phẩm, giỏ, chatbot, ảnh chụp vào đơn mới). Form gửi cả bộ `images` theo đúng thứ tự (backend thay cả bộ,
 * giữ dòng ảnh cũ cùng đường dẫn) và `image_url` = ảnh đầu, chỉ khi bộ ảnh đã đổi.
 *
 * Ảnh của phân loại quản lý riêng ở bảng phân loại: trang sản phẩm tự ghép ảnh phân loại vào cuối bộ ảnh
 * (`collectProductImages`), nên ảnh phân loại không bắt buộc nằm trong bộ ảnh này và xoá ở đây không làm mất ảnh phân loại.
 */

/** Khớp `MAX_IMAGES` của catalog (product-input.util.ts). */
export const MAX_GALLERY_IMAGES = 20;

const clean = (urls: Array<string | null | undefined>) => [
    ...new Set(urls.map((url) => String(url ?? "").trim()).filter(Boolean)),
];

/** Bộ ảnh lúc mở form: `images` của chi tiết sản phẩm; sản phẩm cũ chỉ có ảnh đại diện thì bộ một ảnh đó. */
export function initialGallery(
    product?: { images?: string[] | null; image_url?: string | null; imageUrl?: string | null } | null,
): string[] {
    const images = clean(product?.images ?? []);
    return images.length ? images : clean([product?.image_url ?? product?.imageUrl]);
}

/** Thêm ảnh vào cuối: bỏ trùng (kể cả trùng ảnh đã có) và chặn quá MAX_GALLERY_IMAGES; trả số ảnh bị bỏ qua. */
export function addImages(list: string[], urls: string[]): { list: string[]; duplicates: number; overLimit: number } {
    const next = [...list];
    let duplicates = 0;
    let overLimit = 0;
    for (const raw of urls) {
        const url = raw.trim();
        if (!url) continue;
        if (next.includes(url)) duplicates += 1;
        else if (next.length >= MAX_GALLERY_IMAGES) overLimit += 1;
        else next.push(url);
    }
    return { list: next, duplicates, overLimit };
}

export function removeImage(list: string[], index: number): string[] {
    return index >= 0 && index < list.length ? list.filter((_, position) => position !== index) : list;
}

/** Đổi chỗ với ảnh trước (`-1`) hoặc sau (`1`); ở biên thì giữ nguyên. */
export function moveImage(list: string[], index: number, delta: -1 | 1): string[] {
    const target = index + delta;
    if (index < 0 || index >= list.length || target < 0 || target >= list.length) return list;
    const next = [...list];
    [next[index], next[target]] = [next[target], next[index]];
    return next;
}

/** Đặt làm ảnh đại diện: đưa lên đầu, các ảnh khác giữ thứ tự. */
export function makePrimary(list: string[], index: number): string[] {
    if (index <= 0 || index >= list.length) return list;
    return [list[index], ...list.filter((_, position) => position !== index)];
}

export function galleryChanged(initial: string[], current: string[]): boolean {
    return initial.length !== current.length || initial.some((url, index) => url !== current[index]);
}

export function toGalleryPayload(list: string[]): { images: string[]; image_url: string } {
    return { images: [...list], image_url: list[0] ?? "" };
}
