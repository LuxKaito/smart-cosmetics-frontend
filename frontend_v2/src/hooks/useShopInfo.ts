"use client";

import { useQuery } from "@tanstack/react-query";
import { requestShopInfo } from "../services/shopService";

/** Khoá cache dùng chung: trang Cài đặt của admin làm mới khoá này sau khi lưu. */
export const SHOP_INFO_QUERY_KEY = ["shop-info"] as const;

const SHOP_INFO_STALE_TIME_MS = 5 * 60_000;

/**
 * Thông tin cửa hàng công khai (GET /shop) cho client component: Header, Footer, ...
 * Đang tải hoặc API lỗi thì `data` là undefined: nơi dùng ẩn dòng tương ứng, không hiện số cũ.
 */
export function useShopInfo() {
    return useQuery({
        queryKey: SHOP_INFO_QUERY_KEY,
        queryFn: requestShopInfo,
        staleTime: SHOP_INFO_STALE_TIME_MS,
    });
}
