"use client";

import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { useCallback } from "react";
import { toast } from "sonner";
import { isPublicQueryKey } from "../lib/auth/personalQueries";
import { logoutUser } from "../services/authService";
import { useAuthStore } from "../stores/authStore";

const personalQueries = { predicate: (query: { queryKey: readonly unknown[] }) => !isPublicQueryKey(query.queryKey) };

/** Bỏ khỏi cache mọi dữ liệu không công khai của người vừa đăng xuất (xem `lib/auth/personalQueries.ts`). */
export async function forgetPersonalQueries(queryClient: QueryClient): Promise<void> {
    await queryClient.cancelQueries(personalQueries);
    queryClient.removeQueries(personalQueries);
}

/**
 * Đăng xuất của khách (menu Header, thanh bên trang tài khoản): luôn về trang chủ bằng `replace` (Back không quay
 * lại trang tài khoản), báo "Đăng xuất thành công.", xoá giỏ / yêu thích (trong `logoutUser`) và dữ liệu riêng trong
 * cache. `signOutFrom` giữ trang đang rời để trang cần đăng nhập không tự mở hộp mời đăng nhập trong lúc chuyển trang.
 */
export function useSignOut(): () => Promise<void> {
    const router = useRouter();
    const pathname = usePathname();
    const queryClient = useQueryClient();

    return useCallback(async () => {
        if (pathname && pathname !== "/") useAuthStore.getState().setSignOutFrom(pathname);
        router.replace("/");
        try {
            await logoutUser();
            toast.success("Đăng xuất thành công.");
        } catch {
            toast.error("Đăng xuất thất bại. Vui lòng thử lại.");
        } finally {
            await forgetPersonalQueries(queryClient);
        }
    }, [pathname, queryClient, router]);
}
