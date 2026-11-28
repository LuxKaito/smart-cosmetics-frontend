import { dehydrate, HydrationBoundary, QueryClient } from "@tanstack/react-query";
import { connection } from "next/server";
import HomePage from "../components/layout/HomePage";
import {
    BEST_SELLER_POOL,
    CATEGORIES_REVALIDATE_SECONDS,
    HOME_REVALIDATE_SECONDS,
    homeQueryKeys,
    toHomeProduct,
} from "../components/home/homeQueries";
import { fetchBanners } from "../services/contentService";
import { requestProductCategories, requestProductList } from "../services/productService";
import { fetchShopInfo } from "../services/shopService";
import { requestPublicVouchers } from "../services/voucherService";

// Dữ liệu màn hình đầu (banner, danh mục, sản phẩm bán chạy, voucher, thông tin cửa hàng) tải trên server rồi chuyển
// sang trình duyệt qua HydrationBoundary: trang hiện ngay, không chờ useEffect/React Query gọi API.
// `connection()` buộc render lúc có request (lúc build image không có BFF) nhưng vẫn cho fetch dùng Data Cache của
// Next theo `revalidate` (khác `dynamic = "force-dynamic"`, vốn tắt cache của mọi fetch).
export default async function Page() {
    await connection();
    const queryClient = new QueryClient();

    // prefetchQuery không ném lỗi: phần nào lỗi thì không được chuyển sang, trình duyệt tự tải lại phần đó.
    await Promise.all([
        queryClient.prefetchQuery({
            queryKey: homeQueryKeys.categories,
            queryFn: () => requestProductCategories(CATEGORIES_REVALIDATE_SECONDS),
        }),
        queryClient.prefetchQuery({
            queryKey: homeQueryKeys.bestSellers,
            queryFn: async () =>
                (
                    await requestProductList({
                        limit: BEST_SELLER_POOL,
                        sort: "-soldCount",
                        revalidate: HOME_REVALIDATE_SECONDS,
                    })
                ).map(toHomeProduct),
        }),
        queryClient.prefetchQuery({
            queryKey: homeQueryKeys.banners,
            queryFn: () => fetchBanners(undefined, HOME_REVALIDATE_SECONDS),
        }),
        queryClient.prefetchQuery({
            queryKey: homeQueryKeys.vouchers,
            queryFn: () => requestPublicVouchers(12, HOME_REVALIDATE_SECONDS),
        }),
        queryClient.prefetchQuery({
            queryKey: homeQueryKeys.shopInfo,
            queryFn: async () => {
                const info = await fetchShopInfo();
                if (!info) throw new Error("Không tải được thông tin cửa hàng.");
                return info;
            },
        }),
    ]);

    return (
        <HydrationBoundary state={dehydrate(queryClient)}>
            <HomePage />
        </HydrationBoundary>
    );
}
