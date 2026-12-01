"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Zap } from "lucide-react";
import { getDiscountPercent } from "../../lib/pricing";
import { getErrorMessage } from "../../lib/errors";
import {
    flashStockOf,
    getFlashProgress,
    readStock,
    resolveDisplayPricing,
    resolveFlashCardPricing,
} from "../../lib/flashSale";
import { getPriceRange, getVariantErrorMessage, isVariantRequiredError } from "../../lib/variants";
import type { Product } from "../../types/product";
import { useShopInfo } from "../../hooks/useShopInfo";
import { useCurrentFlashSale, useFlashWindowOpen } from "../../hooks/useFlashSale";
import { canOptimizeImage } from "../../lib/images";
import { productHref } from "../../lib/catalogLinks";
import { formatShopMoney } from "../../services/shopService";
import { useAuthStore } from "../../stores/authStore";
import { useRequireLogin } from "../auth/LoginPromptProvider";
import { useCartStore } from "../../stores/cartStore";
import ProductCardActions from "./ProductCardActions";
import {
    removeFavoriteProduct,
    saveFavoriteProduct,
} from "../../services/favoriteService";

function extractVolume(name = "", fallback = "Nổi bật") {
    const matched = name.match(/\d+\s?(ml|g)|spf\s?\d+\+?/i);
    return matched ? matched[0].toUpperCase() : fallback;
}

function compactHeadline(name = "") {
    return name.split(" ").slice(0, 7).join(" ").toUpperCase();
}

function resolveDiscountPercent(product: Product) {
    return getDiscountPercent(product);
}

/** Thêm phần chữ trang trí (dòng nhỏ, tiêu đề, dung tích) dựng từ chính dữ liệu sản phẩm; không thêm số liệu nào. */
export function enrichProducts(products: Product[], kicker: string): Product[] {
    if (!Array.isArray(products) || products.length === 0) {
        return [];
    }

    return products.map((item) => {
        const discount = resolveDiscountPercent(item);

        return {
            ...item,
            discount,
            visualKicker: item.visualKicker ?? kicker,
            visualHeadline: item.visualHeadline ?? compactHeadline(item.name),
            visualVolume: item.visualVolume ?? extractVolume(item.name),
        };
    });
}

function formatPrice(value: string | number | undefined | null) {
    if (value === undefined || value === null || value === "") {
        return null;
    }

    const numeric = Number(value);
    if (!Number.isFinite(numeric)) {
        return `${String(value)} đ`;
    }

    return `${new Intl.NumberFormat("vi-VN").format(numeric)} đ`;
}

// Ảnh trong thẻ: rộng tối đa ~280px trên điện thoại (băng chuyền 78vw), ~240px trên màn hình lớn.
const CARD_IMAGE_SIZES = "(max-width: 640px) 78vw, 240px";

/** Số gọn cho thẻ sản phẩm, kiểu sàn thương mại điện tử: 950, 1,2k, 324,2k, 1,5tr. */
const formatCompactCount = (value: number) => {
    const short = (number: number, unit: string) =>
        `${(Math.floor(number * 10) / 10).toLocaleString("vi-VN", { maximumFractionDigits: 1 })}${unit}`;
    if (value >= 1_000_000) return short(value / 1_000_000, "tr");
    if (value >= 1_000) return short(value / 1_000, "k");
    return value.toLocaleString("vi-VN");
};

export type ProductCardFlashSale = { upcoming: boolean };

export default function ProductCard({
    item,
    realDataOnly = false,
    showOfficialBadge = false,
    priority = false,
    sizes = CARD_IMAGE_SIZES,
    flashSale,
}: {
    item: Product;
    realDataOnly?: boolean;
    showOfficialBadge?: boolean;
    /** Ảnh nằm trong màn hình đầu (ứng viên LCP): tải sớm, không lazy. */
    priority?: boolean;
    /** Thuộc tính `sizes` của ảnh; mặc định theo băng chuyền trang chủ. Lưới trang danh sách truyền giá trị riêng. */
    sizes?: string;
    flashSale?: ProductCardFlashSale;
}) {
    const productId = item._id || item.id;
    const router = useRouter();
    const user = useAuthStore((state) => state.user);
    const requireLogin = useRequireLogin();
    const addCartItem = useCartStore((state) => state.addItem);
    const [isUpdatingFavorite, setIsUpdatingFavorite] = useState(false);
    const [isAddingToCart, setIsAddingToCart] = useState(false);
    // Ảnh thứ hai (hiện khi rê chuột) chỉ tải khi có chuột rê vào thẻ: điện thoại / máy cảm ứng không tải thêm ảnh.
    const [wantsAlternate, setWantsAlternate] = useState(false);
    const [alternateReady, setAlternateReady] = useState(false);
    const isFavorite = Boolean(
        productId && user?.savedProductIds?.includes(productId),
    );
    const imageUrl =
        item.image ||
        item.image_url ||
        item.imageUrl ||
        item.thumbnail ||
        item.thumb ||
        (Array.isArray(item.images) ? item.images[0] : undefined);
    const alternateImageUrl = Array.isArray(item.images)
        ? item.images.find(
              (image) =>
                  typeof image === "string" &&
                  image.trim().length > 0 &&
                  image !== imageUrl,
          )
        : undefined;

    // Flash sale: chỉ tin khi đợt còn trong khung giờ theo đồng hồ đã chỉnh lệch; hết giờ thì về giá thường ngay
    // (dữ liệu trang chủ / danh sách có thể đã cache vài phút). Sản phẩm có `flash_sale` mới gọi API để đo lệch giờ,
    // mọi thẻ dùng chung một request.
    useCurrentFlashSale({ enabled: Boolean(item.flash_sale) });
    const flashWindowOpen = useFlashWindowOpen(item.flash_sale);
    const display = resolveDisplayPricing(item, flashWindowOpen);
    const productStock = readStock(item.stock);
    // Một suất Flash Sale gắn với một biến thể; tồn kho của biến thể đó giới hạn khả năng mua và số suất hiển thị.
    const stock = flashSale || display.flashLive
        ? flashStockOf(item.flash_sale, productStock)
        : productStock;
    const flashProgress = (flashSale || display.flashLive) && item.flash_sale
        ? getFlashProgress(item.flash_sale, stock)
        : null;
    const outOfStock = stock !== null && stock <= 0;
    const flashUnavailable = outOfStock || Boolean(flashProgress?.soldOut && !flashSale?.upcoming);
    const flashPricing = flashSale
        ? resolveFlashCardPricing(item, flashUnavailable)
        : display.flashLive && flashUnavailable
          ? resolveFlashCardPricing(item, true)
          : null;
    const salePrice = flashPricing?.flashPrice ?? display.salePrice;
    const originalPrice = flashPricing ? flashPricing.struckPrice : display.originalPrice;
    const discountPercent = flashPricing?.discountPercent ?? display.discountPercent;
    const flashLive = flashSale
        ? Boolean(flashPricing?.isFlash && !flashSale.upcoming)
        : Boolean(display.flashLive && !flashUnavailable);
    // Biến thể khác giá: hiện "từ {giá thấp nhất}" và không ghép giá thấp nhất với giá gạch của biến thể làm nguồn giá.
    const priceRange = flashLive || Boolean(flashSale && item.flash_sale?.variant_id)
        ? null
        : getPriceRange(item);
    const hasDiscount = discountPercent > 0 && !priceRange;
    // Số liệu thật từ API (điểm đánh giá, số đánh giá, số đã bán); bằng 0 hoặc thiếu thì không hiện.
    const rating = Number(item.rating);
    const reviewCount = Number(item.review_count);
    const soldCount = Number(item.soldCount);
    const hasRating = Number.isFinite(rating) && rating > 0;
    const hasReviewCount = Number.isFinite(reviewCount) && reviewCount > 0;
    const hasSoldCount = Number.isFinite(soldCount)
        && (soldCount > 0 || (flashSale && item.soldCount != null && soldCount === 0));
    const flashRemaining = flashProgress?.remaining
        ?? (display.flashLive && item.flash_sale ? getFlashProgress(item.flash_sale, stock).remaining : undefined);
    const unavailableLabel =
        outOfStock ? "Hết hàng"
            : flashSale?.upcoming ? "Sắp mở bán"
            : flashProgress?.soldOut ? "Hết suất" : null;
    const isSoldOut = outOfStock || (!flashSale?.upcoming && Boolean(flashProgress?.soldOut));
    const perOrderLimit = flashSale ? item.flash_sale?.per_order_limit : undefined;
    // Flash sale gắn với MỘT phân loại: mọi link của thẻ mở trang sản phẩm chọn sẵn đúng phân loại đang sale.
    const flashVariantId = flashSale ? item.flash_sale?.variant_id : undefined;
    const href = flashVariantId ? `${productHref(item)}?variant=${encodeURIComponent(flashVariantId)}` : productHref(item);
    // Biểu tượng miễn phí giao chỉ hiện khi riêng sản phẩm này đã đạt ngưỡng trong Cài đặt (GET /shop);
    // chưa tải được ngưỡng thì không hiện.
    const { data: shopInfo } = useShopInfo();
    const freeShippingThreshold = shopInfo?.shipping.freeShippingThreshold;
    const qualifiesFreeShipping =
        freeShippingThreshold !== undefined && salePrice > 0 && salePrice >= freeShippingThreshold;

    const handleFavoriteClick = async () => {
        if (!productId) return;
        // Khách chưa đăng nhập: mở hộp mời đăng nhập (đăng nhập xong quay lại đúng trang này).
        if (!requireLogin("favorites")) return;

        setIsUpdatingFavorite(true);
        try {
            if (isFavorite) {
                await removeFavoriteProduct(productId);
                toast.success("Đã xóa sản phẩm khỏi danh sách yêu thích.");
            } else {
                await saveFavoriteProduct(productId);
                toast.success("Đã lưu sản phẩm yêu thích.");
            }
        } catch (error) {
            toast.error(
                error instanceof Error
                    ? error.message
                    : "Không thể cập nhật sản phẩm yêu thích.",
            );
        } finally {
            setIsUpdatingFavorite(false);
        }
    };

    const chooseVariantOnProductPage = () => {
        toast.info("Sản phẩm có nhiều phân loại, bạn chọn phân loại (dung tích, màu…) ở trang sản phẩm nhé.");
        router.push(href);
    };

    const handlePurchase = async (checkout: boolean) => {
        if (!productId || unavailableLabel || isAddingToCart) return;
        // Nhiều biến thể khác giá: thẻ không biết khách muốn biến thể nào, mở trang sản phẩm để chọn.
        if (priceRange) {
            chooseVariantOnProductPage();
            return;
        }

        setIsAddingToCart(true);
        try {
            await addCartItem({
                productId,
                // Đang flash: gửi đúng biến thể được gắn suất để giá trong giỏ khớp giá thẻ đang hiện.
                variantId: flashLive ? (item.flash_sale?.variant_id ?? null) : null,
                variantTitle: flashLive ? (item.flash_sale?.variant_title ?? null) : null,
                variantLabel: item.variant_label ?? null,
                name: item.name,
                price: salePrice,
                originalPrice: hasDiscount ? originalPrice : undefined,
                image: imageUrl,
                quantity: 1,
                brand: item.brand,
                stock: stock ?? undefined,
            });
            if (!checkout) {
                toast.success(perOrderLimit
                    ? `Đã thêm vào giỏ. Giá flash áp dụng tối đa ${perOrderLimit} sản phẩm mỗi đơn.`
                    : "Đã thêm sản phẩm vào giỏ hàng.");
            } else if (requireLogin("checkout", { redirectTo: "/checkout" })) {
                router.push("/checkout");
            }
        } catch (error) {
            // Nhiều biến thể cùng giá (không có khoảng giá): máy chủ đòi chọn biến thể.
            if (isVariantRequiredError(error)) {
                chooseVariantOnProductPage();
                return;
            }
            toast.error(
                getVariantErrorMessage(error, () => ({ name: item.name })) ??
                    getErrorMessage(error, "Không thể thêm sản phẩm vào giỏ hàng."),
            );
        } finally {
            setIsAddingToCart(false);
        }
    };

    return (
        <article
            className={`product-card product-card--catalog${realDataOnly ? " product-card--real-data" : ""}${isSoldOut ? " product-card--sold-out" : ""}${alternateReady ? " has-alternate-image" : ""}`}
            onPointerEnter={
                alternateImageUrl && !wantsAlternate
                    ? (event) => {
                          if (event.pointerType === "mouse") setWantsAlternate(true);
                      }
                    : undefined
            }
            onFocus={
                alternateImageUrl && !wantsAlternate
                    ? () => {
                          // Tab bằng bàn phím trên máy có chuột; chạm trên điện thoại không tính.
                          if (window.matchMedia("(hover: hover)").matches) setWantsAlternate(true);
                      }
                    : undefined
            }>
            <div className="product-top-row">
                {display.flashLive && !flashSale ? (
                    <span className="product-flash-badge">
                        <Zap size={12} aria-hidden="true" />
                        Flash sale
                    </span>
                ) : null}
                {!realDataOnly || showOfficialBadge ? (
                    <div className="official-badge">
                        {item.brand ? (
                            <span className="official-brand">{item.brand}</span>
                        ) : null}
                        <span className="official-text">Chính hãng</span>
                    </div>
                ) : null}
                <div className="product-top-actions">
                    <button
                        type="button"
                        className={`favorite-button${isFavorite ? " is-active" : ""}`}
                        onClick={handleFavoriteClick}
                        disabled={isUpdatingFavorite || !productId}
                        aria-label={
                            isFavorite
                                ? "Xóa khỏi sản phẩm yêu thích"
                                : "Lưu sản phẩm yêu thích"
                        }
                        title={
                            isFavorite
                                ? "Xóa khỏi sản phẩm yêu thích"
                                : "Lưu sản phẩm yêu thích"
                        }>
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M12 20.6 10.55 19.3C5.4 14.75 2 11.65 2 7.85 2 4.75 4.4 2.4 7.5 2.4c1.75 0 3.45.8 4.5 2.05A5.94 5.94 0 0 1 16.5 2.4c3.1 0 5.5 2.35 5.5 5.45 0 3.8-3.4 6.9-8.55 11.45L12 20.6Z" />
                        </svg>
                    </button>
                </div>
            </div>

            <Link
                href={href}
                className="product-link"
                aria-label={item.name}>
                <div className={`product-hero${realDataOnly ? " product-hero--real-data" : ""}`}>
                    {/* Luôn dùng next/image (không dùng ảnh nền CSS): được tối ưu theo `sizes` và tải sớm khi `priority`. */}
                    <div className="thumb">
                        {imageUrl ? (
                            <Image
                                src={imageUrl}
                                alt={item.name}
                                fill
                                sizes={sizes}
                                priority={priority}
                                fetchPriority={priority ? "high" : undefined}
                                className="hot-product-image product-image-primary"
                                unoptimized={!canOptimizeImage(imageUrl)}
                            />
                        ) : null}
                        {alternateImageUrl && wantsAlternate ? (
                            <Image
                                src={alternateImageUrl}
                                alt=""
                                aria-hidden="true"
                                fill
                                sizes={sizes}
                                loading="eager"
                                onLoad={() => setAlternateReady(true)}
                                className="hot-product-image product-image-alternate"
                                unoptimized={!canOptimizeImage(alternateImageUrl)}
                            />
                        ) : null}
                    </div>
                    <div className="hero-copy">
                        <p className="hero-kicker">
                            {item.visualKicker || (realDataOnly ? "SẢN PHẨM NỔI BẬT" : "")}
                        </p>
                        <h4>
                            {item.visualHeadline ||
                                (realDataOnly ? compactHeadline(item.name) : "")}
                        </h4>
                        <p className="hero-volume">
                            {item.visualVolume ||
                                (realDataOnly
                                    ? item.volume || extractVolume(item.name, "")
                                    : "")}
                        </p>
                    </div>
                </div>
            </Link>

            {unavailableLabel ? (
                <span className="product-stock-badge">{unavailableLabel}</span>
            ) : null}
            <ProductCardActions
                name={item.name}
                href={href}
                image={imageUrl}
                price={formatPrice(salePrice)}
                flashRemaining={flashRemaining}
                disabled={!productId || Boolean(unavailableLabel) || isAddingToCart}
                onPurchase={handlePurchase}
            />

            {!realDataOnly || salePrice > 0 ? (
                <div className="price-row">
                    <strong className="main-price">
                        {priceRange ? `từ ${formatPrice(priceRange.min)}` : formatPrice(salePrice)}
                    </strong>
                    {hasDiscount ? (
                        <span className="old-price">{formatPrice(originalPrice)}</span>
                    ) : null}
                    {hasDiscount ? (
                        <span className="discount-badge">-{discountPercent}%</span>
                    ) : null}
                    {qualifiesFreeShipping ? (
                        <span
                            className="free-shipping-badge"
                            aria-label={`Miễn phí vận chuyển (đơn từ ${formatShopMoney(freeShippingThreshold)})`}
                            title={`Miễn phí vận chuyển (đơn từ ${formatShopMoney(freeShippingThreshold)})`}>
                            <svg viewBox="0 0 28 18" aria-hidden="true">
                                <path d="M1.5 3.5h15v10h-15zM16.5 7h5l4 4v2.5h-9z" />
                                <path d="M20 7v4h5M6 13.5a1.75 1.75 0 1 0 0 .1m12-.1a1.75 1.75 0 1 0 0 .1" />
                            </svg>
                        </span>
                    ) : null}
                </div>
            ) : null}

            {item.brand ? <p className="brand">{item.brand}</p> : null}
            <h3>
                <Link href={href}>{item.name}</Link>
            </h3>

            <div className="product-card-bottom-info">
                {hasRating || hasReviewCount || hasSoldCount ? (
                    <div className="product-meta-row">
                        {hasRating ? (
                            <span className="rating-pill">
                                {Number(rating.toFixed(1))} ★
                            </span>
                        ) : null}
                        {hasReviewCount ? (
                            <span
                                className="review-count"
                                title={`${reviewCount.toLocaleString("vi-VN")} đánh giá`}>
                                ({formatCompactCount(reviewCount)})
                            </span>
                        ) : null}
                        {hasSoldCount ? (
                            <span
                                className="monthly-pay"
                                title={`Đã bán ${soldCount.toLocaleString("vi-VN")}`}>
                                Đã bán {flashSale ? soldCount.toLocaleString("vi-VN") : formatCompactCount(soldCount)}
                            </span>
                        ) : null}
                    </div>
                ) : null}

                <div className="sold-row">
                    <div className="sold-bar sold-bar--decorative" aria-hidden="true" />
                </div>
            </div>
        </article>
    );
}
