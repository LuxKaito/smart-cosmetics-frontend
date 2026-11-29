"use client";

import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { revalidateContent } from "../../../lib/content/revalidateContent";

// Khoá React Query của trang quản trị Nội dung (cùng tiền tố để làm mới một lần sau mỗi thao tác).
export const ADMIN_CONTENT_KEY = ["admin-content"] as const;
export const SLOTS_KEY = [...ADMIN_CONTENT_KEY, "slots"] as const;
export const BANNERS_KEY = [...ADMIN_CONTENT_KEY, "banners"] as const;
export const PINS_KEY = [...ADMIN_CONTENT_KEY, "pins"] as const;

/**
 * Gọi sau mỗi lần lưu / xoá / bật tắt / đổi thứ tự banner hay ghim bài: tải lại dữ liệu của trang quản trị, báo server
 * Next bỏ cache nội dung và làm mới cache trang chủ (`revalidateContent`).
 */
export function useAfterContentChange() {
    const queryClient = useQueryClient();
    return useCallback(async () => {
        await Promise.all([
            queryClient.invalidateQueries({ queryKey: ADMIN_CONTENT_KEY }),
            revalidateContent(queryClient),
        ]);
    }, [queryClient]);
}
