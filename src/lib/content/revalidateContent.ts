import type { QueryClient } from "@tanstack/react-query";

/** Khoá React Query của trang chủ chứa banner / bài viết (`homeQueryKeys.banners`, mọi khoá bài `content-posts`). */
const HOME_CONTENT_KEYS = [["content-banners"], ["content-posts"]] as const;

/**
 * Sau khi admin lưu / xoá / đổi thứ tự banner hay ghim bài: báo server Next bỏ Data Cache tag `content`
 * (`POST /api/revalidate/content`, cần quyền `content.update`) và làm mới cache React Query của trang chủ trong tab này.
 * Không chờ và không báo lỗi của lời gọi route (mất mạng, hết phiên): dữ liệu cũ tự hết hạn sau tối đa 60 giây.
 */
export function revalidateContent(queryClient: QueryClient): Promise<void> {
    void fetch("/api/revalidate/content", { method: "POST", credentials: "same-origin" }).catch(() => undefined);
    return Promise.all(
        HOME_CONTENT_KEYS.map((queryKey) => queryClient.invalidateQueries({ queryKey: [...queryKey] })),
    ).then(() => undefined);
}
