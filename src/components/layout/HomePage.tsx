"use client";

import { useMemo } from "react";
import dynamic from "next/dynamic";
import { useQuery } from "@tanstack/react-query";
import { useShopInfo } from "../../hooks/useShopInfo";
import { collectionHref } from "../../lib/catalogLinks";
import { fetchBanners } from "../../services/contentService";
import { fetchProductCategories } from "../../services/productService";
import { fetchPublicVouchers } from "../../services/voucherService";
import Header from "./Header";
import Footer from "./Footer";
import HeroBanners from "../ui/HeroBanners";
import CategoryIcons from "../ui/CategoryIcons";
import CouponRow from "../ui/CouponRow";
import BookingPromo from "../booking/BookingPromo";
import LazySection from "../home/LazySection";
import {
    fetchHomeBestSellers,
    HOME_STALE_TIME_MS,
    homeQueryKeys,
    productsHref,
    rankSubcategories,
} from "../home/homeQueries";

// Khu dưới màn hình đầu: tách mã bằng dynamic() và chỉ dựng khi sắp cuộn tới (LazySection).
const HomeFlashSaleOrDeals = dynamic(() =>
    import("../home/HomeSections").then((module) => module.HomeFlashSaleOrDeals),
);
const HomeNewArrivals = dynamic(() => import("../home/HomeSections").then((module) => module.HomeNewArrivals));
const HomeEditorial = dynamic(() => import("../home/HomeSections").then((module) => module.HomeEditorial));
const HotProductsSection = dynamic(() => import("../ui/HotProductsSection"));
const BestSellerSection = dynamic(() => import("../ui/BestSellerSection"));
const BrandStrip = dynamic(() => import("../ui/BrandStrip"));
const ComprehensiveCareSection = dynamic(() => import("../ui/ComprehensiveCareSection"));

/** Số ô "Danh mục nổi bật". */
const FEATURED_CATEGORY_COUNT = 8;

/**
 * Trang chủ. Dữ liệu màn hình đầu đã được `app/page.tsx` tải trên server và chuyển vào cache React Query, nên các
 * useQuery dưới đây có dữ liệu ngay lúc render (không gọi lại trong 5 phút); chỉ gọi API từ trình duyệt khi server
 * không lấy được phần đó.
 */
export default function HomePage() {
    const { data: categoryTree } = useQuery({
        queryKey: homeQueryKeys.categories,
        queryFn: fetchProductCategories,
        staleTime: HOME_STALE_TIME_MS,
    });
    const { data: bestSellers = [] } = useQuery({
        queryKey: homeQueryKeys.bestSellers,
        queryFn: fetchHomeBestSellers,
        staleTime: HOME_STALE_TIME_MS,
    });
    const { data: banners = [] } = useQuery({
        queryKey: homeQueryKeys.banners,
        queryFn: () => fetchBanners(),
        staleTime: HOME_STALE_TIME_MS,
    });
    const { data: publicVouchers = [] } = useQuery({
        queryKey: homeQueryKeys.vouchers,
        queryFn: () => fetchPublicVouchers(12),
        staleTime: HOME_STALE_TIME_MS,
    });
    // Cùng khoá với Header/Footer (`app/page.tsx` đã tải sẵn trên server); admin lưu Cài đặt thì khoá này được làm mới.
    const { data: shopInfo } = useShopInfo();
    const curatedCategories = shopInfo?.shop.featuredCategories;

    // Danh mục con xếp theo lượt bán (trong 100 sản phẩm bán chạy nhất), chỉ giữ cặp có trong cây danh mục.
    const subcategoryGroups = useMemo(
        () => rankSubcategories(bestSellers, categoryTree),
        [bestSellers, categoryTree],
    );
    // "Danh mục nổi bật": admin đã chọn ở Cài đặt (`shop.featuredCategories`) thì hiện đúng các ô đó theo thứ tự, icon là
    // ảnh admin tải lên. Chưa chọn ô nào thì giữ cách cũ: 8 danh mục con bán chạy nhất, ảnh là sản phẩm bán chạy nhất
    // của danh mục; chưa có số liệu bán thì dùng danh mục gốc (không ảnh).
    const featuredCategories = useMemo(() => {
        if (curatedCategories?.length) {
            return curatedCategories.map((item) => ({
                label: item.label,
                image: item.icon_url ?? undefined,
                href: collectionHref(item.collection),
            }));
        }
        return subcategoryGroups.length
            ? subcategoryGroups.slice(0, FEATURED_CATEGORY_COUNT).map((group) => ({
                  label: group.subcategory,
                  image: group.image,
                  href: group.href,
              }))
            : (categoryTree?.categories ?? []).slice(0, FEATURED_CATEGORY_COUNT).map((category) => ({
                  label: category,
                  href: productsHref({ category }, categoryTree?.collections),
              }));
    }, [curatedCategories, subcategoryGroups, categoryTree]);
    // Ảnh bên trái "Top bán chạy": banner vị trí BESTSELLER (admin đổi được); chưa có thì dùng ảnh trang trí mặc định.
    const bestSellerBanner = useMemo(() => {
        const banner = banners.find((item) => item.position === "BESTSELLER");
        return banner
            ? {
                  image: banner.imageUrl,
                  href: banner.linkUrl || productsHref({ sort: "-soldCount" }),
                  label: banner.title || "Top sản phẩm bán chạy",
              }
            : null;
    }, [banners]);
    // Thẻ "LuxBerry có gì HOT?" do admin đặt (banner HOT đang hiện); nhóm tự động lấp phần còn lại.
    const hotBanners = useMemo(() => banners.filter((item) => item.position === "HOT"), [banners]);

    return (
        <div className="page-shell beauty-storefront">
            <Header />

            <main className="main-content">
                <section className="hero-layout hero-layout--full container">
                    <HeroBanners />
                </section>

                {featuredCategories.length ? (
                    <section className="container category-icons-container">
                        <CategoryIcons
                            items={featuredCategories}
                            variant={curatedCategories?.length ? "tiles" : "circles"}
                        />
                    </section>
                ) : null}

                <section className="container">
                    <CouponRow coupons={publicVouchers} />
                </section>

                <div className="container home-booking-promo">
                    <BookingPromo />
                </div>

                <LazySection className="home-lazy-block" minHeight={560} label="Flash Sale">
                    <HomeFlashSaleOrDeals />
                </LazySection>

                {subcategoryGroups.length || hotBanners.length ? (
                    <LazySection className="container hot-products-container" minHeight={720} label="LuxBerry có gì HOT?">
                        <HotProductsSection
                            groups={subcategoryGroups}
                            banners={hotBanners}
                            collections={categoryTree?.collections}
                        />
                    </LazySection>
                ) : null}

                <LazySection className="home-lazy-block" minHeight={480} label="Sản phẩm mới về">
                    <HomeNewArrivals />
                </LazySection>

                <LazySection minHeight={720} label="Top sản phẩm bán chạy">
                    <BestSellerSection
                        products={bestSellers}
                        categories={categoryTree?.categories ?? []}
                        banner={bestSellerBanner}
                    />
                </LazySection>

                <LazySection minHeight={420} label="Top thương hiệu nổi bật">
                    <BrandStrip />
                </LazySection>

                {categoryTree?.categories.length ? (
                    <LazySection minHeight={760} label="Chăm sóc toàn diện">
                        <ComprehensiveCareSection tree={categoryTree} />
                    </LazySection>
                ) : null}

                <LazySection className="home-lazy-block" minHeight={480} label="Góc làm đẹp LuxBerry">
                    <HomeEditorial />
                </LazySection>
            </main>

            <Footer />
        </div>
    );
}
