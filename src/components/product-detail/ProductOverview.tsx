"use client";

import {
    BadgeCheck,
    Headphones,
    Heart,
    Minus,
    Plus,
    ShoppingBag,
    Star,
    Truck,
    Zap,
    type LucideIcon,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { useShopInfo } from "../../hooks/useShopInfo";
import { getErrorMessage } from "../../lib/errors";
import { collectionHref } from "../../lib/catalogLinks";
import { canOptimizeImage } from "../../lib/images";
import { resolveDisplayPricing } from "../../lib/flashSale";
import { isVariantSellable, shownVariants } from "../../lib/variantSelection";
import {
    getVariantErrorMessage,
    getVariantLabel,
    sellsByVariant,
    variantLabelInSentence,
    variantLabelOf,
    variantStock,
} from "../../lib/variants";
import { useCurrentFlashSale, useFlashWindowOpen } from "../../hooks/useFlashSale";
import { removeFavoriteProduct, saveFavoriteProduct } from "../../services/favoriteService";
import { formatShopMoney, toTelHref } from "../../services/shopService";
import { useAuthStore } from "../../stores/authStore";
import { useCartStore } from "../../stores/cartStore";
import { useRequireLogin } from "../auth/LoginPromptProvider";
import type { Product, ProductVariant } from "../../types/product";
import ProductGallery from "./ProductGallery";
import ProductVoucherStrip from "./ProductVoucherStrip";
import BookingPromo from "../booking/BookingPromo";
import ProductFlashStrip from "../flash-sale/ProductFlashStrip";

const formatCurrency = (value: number) => `${value.toLocaleString("vi-VN")} đ`;

const getVariantKey = (variant: ProductVariant, index: number) =>
    String(variant.variant_id || variant.sku || `${variant.variant_title || "variant"}-${index}`);

const isVariantAvailable = (variant: ProductVariant) => {
    if (variant.available === false || variant.is_sellable === false) return false;
    if (variant.inventory_quantity !== undefined && variant.inventory_quantity !== null) {
        return Number(variant.inventory_quantity) > 0;
    }
    return true;
};

export function RatingStars({ rating, size = 16 }: { rating: number; size?: number }) {
    return (
        <span className="inline-flex gap-0.5" aria-hidden="true">
            {Array.from({ length: 5 }, (_, index) => (
                <Star
                    key={index}
                    size={size}
                    className={index < Math.round(rating) ? "fill-[#F59E0B] text-[#F59E0B]" : "text-[#D7CCD1]"}
                />
            ))}
        </span>
    );
}

/** Mở tab Đánh giá (ProductDetailTabs nghe `hashchange`) rồi cuộn tới. */
export function openReviewsTab() {
    if (window.location.hash !== "#reviews") {
        window.history.pushState(null, "", "#reviews");
        window.dispatchEvent(new HashChangeEvent("hashchange"));
    } else {
        document.getElementById("product-detail-tabs")?.scrollIntoView({ behavior: "smooth" });
    }
}

interface ProductOverviewProps {
    product: Product;
    images: string[];
    /**
     * Biến thể chọn sẵn (đã đối chiếu `?variant=` ở server, xem resolveSelectedVariantId); null khi sản phẩm không bán
     * theo biến thể (backend cũ) thì chọn sẵn biến thể còn hàng đầu tiên như trước.
     */
    initialVariantId?: string | null;
}

/** Phần đầu trang chi tiết: gallery + voucher bên trái; tên, giá, biến thể, mua hàng bên phải; 3 thẻ cam kết. */
export default function ProductOverview({ product, images, initialVariantId = null }: ProductOverviewProps) {
    const router = useRouter();
    const user = useAuthStore((state) => state.user);
    const requireLogin = useRequireLogin();
    const addCartItem = useCartStore((state) => state.addItem);
    const { data: shopInfo } = useShopInfo();

    const productId = String(product._id || product.id || "");
    const variants = useMemo(() => product.variants || [], [product.variants]);
    // Bán theo biến thể (backend mới): giá, flash, tồn kho, nút mua theo biến thể đang chọn; biến thể ở `?variant=`.
    // Không thì giữ cách cũ: giá và tồn kho theo sản phẩm, biến thể chỉ đổi nhãn.
    const byVariant = sellsByVariant(product);
    const [selectedVariantKey, setSelectedVariantKey] = useState(() => {
        if (byVariant && initialVariantId) return initialVariantId;
        // Chọn sẵn biến thể còn hàng đầu tiên; hết cả thì không chọn sẵn cái nào.
        const index = variants.findIndex(isVariantAvailable);
        return index >= 0 ? getVariantKey(variants[index], index) : "";
    });
    // Mở trang với `?variant=` của biến thể có ảnh riêng: gallery mở sẵn ảnh đó.
    const [activeIndex, setActiveIndex] = useState(() => {
        const image = byVariant ? variants.find((variant) => variant.variant_id === initialVariantId)?.image_url : null;
        return image ? Math.max(0, images.indexOf(image)) : 0;
    });
    const [quantity, setQuantity] = useState(1);
    const [purchaseAction, setPurchaseAction] = useState<"cart" | "checkout" | null>(null);
    const [favoriteBusy, setFavoriteBusy] = useState(false);
    const actionsRef = useRef<HTMLDivElement>(null);
    const [showStickyBar, setShowStickyBar] = useState(false);

    const selectedVariant = variants.find((variant, index) => getVariantKey(variant, index) === selectedVariantKey);
    // Chip biến thể: biến thể không bán đã hết hàng thì ẩn (xem shownVariants); giữ chỉ số gốc cho khoá của chip.
    const chipVariants = useMemo(() => {
        const visible = new Set(byVariant ? shownVariants(variants, selectedVariant?.variant_id) : variants);
        return variants.map((variant, index) => ({ variant, index })).filter(({ variant }) => visible.has(variant));
    }, [byVariant, variants, selectedVariant?.variant_id]);
    const pricedVariant = byVariant ? selectedVariant : undefined;
    // Nhãn phân loại của sản phẩm ("Dung tích", "Màu sắc"…; chưa chọn: "Phân loại") và dạng viết thường giữa câu.
    const variantLabel = variantLabelOf(product);
    const variantLabelText = variantLabelInSentence(product.variant_label);

    // Giá theo biến thể đang chọn (backend mới: giá biến thể đã là giá flash nếu biến thể đó còn suất), không thì theo
    // sản phẩm. Flash sale: tin dữ liệu server lúc dựng trang, sau đó tự về giá thường khi `ends_at` qua theo đồng hồ đã
    // chỉnh lệch (độ lệch đo bằng `/flash-sales/current`). Flash chỉ hiện ở đúng biến thể được gắn suất.
    const pricingSource: Product = pricedVariant
        ? {
              name: product.name,
              sale_price: pricedVariant.sale_price ?? product.sale_price,
              original_price: pricedVariant.original_price ?? null,
              flash_sale: pricedVariant.flash_sale ?? null,
          }
        : product;
    const flashInfo = pricingSource.flash_sale ?? null;
    // Biến thể khác đang có flash: nhắc khách (bấm để chọn biến thể đó).
    const flashVariant = byVariant
        ? variants.find((variant) => variant.flash_sale?.status === "ACTIVE" && variant !== pricedVariant)
        : undefined;
    useCurrentFlashSale({ enabled: Boolean(flashInfo || flashVariant) });
    const flashWindowOpen = useFlashWindowOpen(flashInfo);
    const { salePrice, originalPrice, discountPercent, flashLive } = resolveDisplayPricing(pricingSource, flashWindowOpen);
    const savings = originalPrice ? originalPrice - salePrice : 0;
    const stock = pricedVariant
        ? pricedVariant.available === false
            ? 0
            : (variantStock(pricedVariant) ?? Math.max(0, Number(product.stock || 0)))
        : Math.max(0, Number(product.stock || 0));
    // Đặt quá giới hạn mỗi đơn thì máy chủ từ chối (FLASH_SALE_LIMIT_EXCEEDED): chặn luôn ở ô số lượng.
    const flashLimit = flashLive && flashInfo?.per_order_limit ? flashInfo.per_order_limit : 0;
    const maxQuantity = flashLimit ? Math.min(stock, flashLimit) : stock;
    // Đổi sang biến thể ít hàng hơn thì số lượng tự thu về trong giới hạn của biến thể đó.
    const purchaseQuantity = Math.min(quantity, Math.max(1, maxQuantity));
    const soldOut = stock <= 0;
    // Biến thể hết hàng vẫn chọn được (xem giá), nút mua khoá kèm lý do hiện ngay dưới nút.
    const soldOutReason = !soldOut
        ? ""
        : pricedVariant && !isVariantSellable(pricedVariant)
          ? `${variantLabel} "${getVariantLabel(pricedVariant)}" không bán lẻ (hàng tặng / mẫu thử). Bạn hãy chọn ${variantLabelText} khác.`
          : pricedVariant && variants.length > 1
          ? `${variantLabel} "${getVariantLabel(pricedVariant)}" đang tạm hết hàng. Bạn hãy chọn ${variantLabelText} khác.`
          : "Sản phẩm đang tạm hết hàng.";
    const soldCount = Number(product.soldCount || 0);
    const rating = Number(product.rating || 0);
    const reviewCount = Number(product.review_count || 0);
    const isFavorite = Boolean(productId && user?.savedProductIds?.includes(productId));
    const threshold = shopInfo?.shipping.freeShippingThreshold;
    const hotline = shopInfo?.shop.hotline;

    useEffect(() => {
        router.prefetch("/checkout");
    }, [router]);

    // Thanh mua hàng dính đáy (mobile) chỉ hiện khi nút mua chính đã cuộn khỏi màn hình.
    useEffect(() => {
        const target = actionsRef.current;
        if (!target) return;
        const observer = new IntersectionObserver(([entry]) => setShowStickyBar(!entry.isIntersecting), {
            threshold: 0,
        });
        observer.observe(target);
        return () => observer.disconnect();
    }, []);

    const selectVariant = (variant: ProductVariant, index: number) => {
        setSelectedVariantKey(getVariantKey(variant, index));
        if (variant.image_url) {
            const imageIndex = images.indexOf(variant.image_url);
            if (imageIndex >= 0) setActiveIndex(imageIndex);
        }
        // Ghi biến thể lên URL (giữ query khác và #hash) để chia sẻ / tải lại đúng biến thể. replaceState thay vì
        // router.replace: không dựng lại trang (force-dynamic) ở server mỗi lần bấm.
        if (byVariant && variant.variant_id) {
            const url = new URL(window.location.href);
            url.searchParams.set("variant", variant.variant_id);
            window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
        }
    };

    const changeQuantity = (next: number) => {
        if (!Number.isFinite(next)) return;
        setQuantity(Math.min(Math.max(1, Math.floor(next)), Math.max(1, maxQuantity)));
    };

    const handlePurchase = async (goToCheckout: boolean) => {
        if (!productId || soldOut || purchaseAction) return;
        setPurchaseAction(goToCheckout ? "checkout" : "cart");
        try {
            await addCartItem({
                productId,
                // Sản phẩm nhiều biến thể phải gửi biến thể (thiếu: 400 VARIANT_REQUIRED).
                variantId: pricedVariant?.variant_id ?? null,
                variantTitle: pricedVariant?.variant_title ?? null,
                variantLabel: product.variant_label ?? null,
                name: product.name,
                price: salePrice,
                originalPrice: originalPrice ?? undefined,
                image: pricedVariant?.image_url || images[activeIndex] || images[0],
                quantity: purchaseQuantity,
                brand: product.brand,
                stock,
            });
            if (!goToCheckout) toast.success("Đã thêm sản phẩm vào giỏ hàng.");
            // "Mua ngay" khi chưa đăng nhập: hàng đã vào giỏ; mời đăng nhập rồi đi thẳng tới thanh toán, thay vì để
            // trang thanh toán tự đẩy sang /login.
            else if (requireLogin("checkout", { redirectTo: "/checkout" })) router.push("/checkout");
        } catch (error) {
            toast.error(
                getVariantErrorMessage(error, () => ({
                    name: product.name,
                    variantTitle: selectedVariant?.variant_title,
                })) ?? getErrorMessage(error, "Không thể thêm sản phẩm vào giỏ hàng."),
            );
        } finally {
            setPurchaseAction(null);
        }
    };

    const handleFavorite = async () => {
        if (!productId) return;
        // Khách chưa đăng nhập: mở hộp mời đăng nhập (đăng nhập xong quay lại đúng sản phẩm này).
        if (!requireLogin("favorites")) return;
        setFavoriteBusy(true);
        try {
            if (isFavorite) {
                await removeFavoriteProduct(productId);
                toast.success("Đã xóa sản phẩm khỏi danh sách yêu thích.");
            } else {
                await saveFavoriteProduct(productId);
                toast.success("Đã lưu sản phẩm yêu thích.");
            }
        } catch (error) {
            toast.error(getErrorMessage(error, "Không thể cập nhật sản phẩm yêu thích."));
        } finally {
            setFavoriteBusy(false);
        }
    };

    const assurances: Array<{ icon: LucideIcon; title: string; text: string; href?: string }> = [];
    if (threshold !== undefined) {
        assurances.push({
            icon: Truck,
            title: threshold === 0 ? "Miễn phí giao hàng" : "Freeship toàn quốc",
            text: threshold === 0 ? "Cho mọi đơn hàng" : `Cho đơn từ ${formatShopMoney(threshold)}`,
        });
    }
    if (hotline) {
        assurances.push({
            icon: Headphones,
            title: "Hotline hỗ trợ",
            text: hotline,
            href: toTelHref(hotline) || undefined,
        });
    }
    assurances.push({ icon: BadgeCheck, title: "Sản phẩm chính hãng", text: "Nguồn gốc rõ ràng, có hoá đơn" });

    const addLabel = purchaseAction === "cart" ? "Đang thêm…" : "Thêm vào giỏ";
    const buyLabel = purchaseAction === "checkout" ? "Đang xử lý…" : soldOut ? "Hết hàng" : "Mua ngay";

    return (
        <>
            <section
                className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:grid-cols-[minmax(0,560px)_minmax(0,1fr)] lg:gap-10"
                aria-label="Thông tin sản phẩm">
                <div className="min-w-0 space-y-4">
                    <ProductGallery
                        images={images}
                        name={product.name}
                        activeIndex={activeIndex}
                        onActiveIndexChange={setActiveIndex}
                        discountPercent={discountPercent}
                    />
                    <div className="hidden md:block">
                        <ProductVoucherStrip />
                    </div>
                </div>

                <div className="min-w-0">
                    <h1 className="m-0 text-xl font-bold leading-snug text-[#2B1B24] sm:text-2xl">{product.name}</h1>

                    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                        {product.brand ? (
                            <Link
                                href={collectionHref(null, { brands: product.brand })}
                                className="rounded-full bg-[#FFE3EC] px-3 py-1 font-bold text-[#B8325F] hover:bg-[#FFD4E1]">
                                {product.brand}
                            </Link>
                        ) : null}
                        {product.category ? (
                            <Link
                                // Danh mục cấp 2 (thiếu thì cấp 1), cùng cấp với `product.category`.
                                href={collectionHref(product.category_slugs?.[1] ?? product.category_slugs?.[0])}
                                className="rounded-full bg-[#EEF4FF] px-3 py-1 font-semibold text-[#3D4B67] hover:bg-[#E0EAFF]">
                                {product.category}
                            </Link>
                        ) : null}
                        {soldCount > 0 ? (
                            <span className="rounded-full bg-[#FFF3D6] px-3 py-1 font-semibold text-[#7A5418]">
                                Đã bán {soldCount.toLocaleString("vi-VN")}
                            </span>
                        ) : null}
                        <span
                            className={`rounded-full px-3 py-1 font-semibold ${
                                soldOut ? "bg-[#F3F0F1] text-[#7A6A70]" : "bg-emerald-50 text-emerald-700"
                            }`}>
                            {soldOut ? "Tạm hết hàng" : "Còn hàng"}
                        </span>
                    </div>

                    <div className="mt-3 flex items-center gap-2 text-sm">
                        {reviewCount > 0 || rating > 0 ? (
                            <a
                                href="#reviews"
                                onClick={(event) => {
                                    event.preventDefault();
                                    openReviewsTab();
                                }}
                                className="inline-flex items-center gap-1.5 text-[#574650] hover:text-[#D84478]">
                                <RatingStars rating={rating} />
                                <strong className="text-[#2B1B24]">{rating.toFixed(1)}</strong>
                                <span className="underline-offset-2 hover:underline">({reviewCount} đánh giá)</span>
                            </a>
                        ) : (
                            <a
                                href="#reviews"
                                onClick={(event) => {
                                    event.preventDefault();
                                    openReviewsTab();
                                }}
                                className="inline-flex items-center gap-1.5 text-[#7A6A70] hover:text-[#D84478]">
                                <RatingStars rating={0} />
                                <span>Chưa có đánh giá</span>
                            </a>
                        )}
                    </div>

                    {flashInfo && flashInfo.status === "ACTIVE" ? (
                        <ProductFlashStrip info={flashInfo} windowOpen={flashWindowOpen} stock={stock} />
                    ) : flashVariant ? (
                        <button
                            type="button"
                            onClick={() => selectVariant(flashVariant, variants.indexOf(flashVariant))}
                            className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#FFF0F5] px-3 py-1.5 text-[13px] font-bold text-[#B14063] ring-1 ring-[#F9C4D5] hover:bg-[#FFE3EC]">
                            <Zap size={14} aria-hidden="true" />
                            Đang flash sale ở {variantLabelText} {getVariantLabel(flashVariant)}
                        </button>
                    ) : null}

                    <div
                        className={`${flashInfo && flashInfo.status === "ACTIVE" && flashWindowOpen ? "mt-0 rounded-b-2xl rounded-t-none" : "mt-4 rounded-2xl"} bg-[#FFF5F8] p-4 ring-1 ring-[#FFE3EC]`}>
                        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                            <strong className="text-[28px] font-extrabold leading-none text-[#F21D2B]">
                                {formatCurrency(salePrice)}
                            </strong>
                            {originalPrice ? (
                                <span className="text-base text-[#9A8890] line-through">{formatCurrency(originalPrice)}</span>
                            ) : null}
                            {discountPercent > 0 ? (
                                <span className="rounded-md bg-[#F21D2B] px-2 py-0.5 text-xs font-extrabold text-white">
                                    -{discountPercent}%
                                </span>
                            ) : null}
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                            {savings > 0 ? (
                                <span className="rounded-full bg-white px-2.5 py-1 font-bold text-[#D84478] ring-1 ring-[#F9C4D5]">
                                    Tiết kiệm {formatCurrency(savings)}
                                </span>
                            ) : null}
                            <span className="text-[#7A6A70]">Giá đã gồm VAT</span>
                        </div>
                    </div>

                    {product.shortDescription ? (
                        <p className="mt-4 line-clamp-4 whitespace-pre-line text-sm leading-6 text-[#5F5056]">
                            {product.shortDescription}
                        </p>
                    ) : null}

                    {product.volume || product.origin || product.skin_type ? (
                        <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                            {product.volume ? <Fact label="Dung tích / khối lượng" value={product.volume} /> : null}
                            {product.origin ? <Fact label="Xuất xứ" value={product.origin} /> : null}
                            {product.skin_type ? <Fact label="Loại da" value={product.skin_type} /> : null}
                        </dl>
                    ) : null}

                    {variants.length ? (
                        <fieldset className="mt-5">
                            <legend className="mb-2 text-sm font-bold text-[#2B1B24]">
                                {variantLabel}
                                {selectedVariant ? (
                                    <span className="font-normal text-[#7A6A70]">: {getVariantLabel(selectedVariant)}</span>
                                ) : null}
                            </legend>
                            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                                {chipVariants.map(({ variant, index }) => {
                                    const key = getVariantKey(variant, index);
                                    const available = isVariantAvailable(variant);
                                    // Hàng tặng, tester, mã chưa giá: chip mờ "Không bán", không chọn được.
                                    const notForSale = !isVariantSellable(variant);
                                    const selected = key === selectedVariantKey;
                                    const chipTitle = notForSale
                                        ? `${getVariantLabel(variant)} (không bán)`
                                        : available
                                          ? getVariantLabel(variant)
                                          : `${getVariantLabel(variant)} (hết hàng)`;
                                    return (
                                        <button
                                            key={key}
                                            type="button"
                                            // Bán theo biến thể: biến thể hết hàng vẫn chọn được để xem giá; nút mua khoá.
                                            disabled={notForSale || (!byVariant && !available)}
                                            aria-pressed={selected}
                                            aria-label={`${variantLabel}: ${chipTitle}`}
                                            title={chipTitle}
                                            onClick={() => selectVariant(variant, index)}
                                            className={`flex min-h-11 items-center gap-2 rounded-lg border px-2 py-1.5 text-left text-[13px] leading-tight transition-colors ${
                                                selected
                                                    ? "border-[#F06C98] bg-[#FFF0F5] font-bold text-[#B8325F] ring-1 ring-[#F06C98]"
                                                    : available
                                                      ? "border-[#EADDE2] bg-white text-[#2B1B24] hover:border-[#F999B7]"
                                                      : byVariant && !notForSale
                                                        ? "border-dashed border-[#E6DDE1] bg-[#FAF8F9] text-[#9A8890] hover:border-[#F999B7]"
                                                        : "cursor-not-allowed border-dashed border-[#E6DDE1] bg-[#FAF8F9] text-[#B5A9AE]"
                                            }`}>
                                            {variant.image_url ? (
                                                <span className={`relative h-8 w-8 shrink-0 overflow-hidden rounded ${available ? "" : "opacity-40"}`}>
                                                    <Image
                                                        src={variant.image_url}
                                                        alt=""
                                                        fill
                                                        sizes="32px"
                                                        unoptimized={!canOptimizeImage(variant.image_url)}
                                                        className="object-cover"
                                                    />
                                                </span>
                                            ) : null}
                                            <span className="min-w-0">
                                                <span className={`line-clamp-2 ${available || notForSale ? "" : "line-through"}`}>
                                                    {getVariantLabel(variant)}
                                                </span>
                                                {notForSale ? (
                                                    <span className="mt-0.5 block text-[11px] font-semibold text-[#9A8890]">Không bán</span>
                                                ) : null}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        </fieldset>
                    ) : null}

                    <div className="mt-5 flex flex-wrap items-center gap-3">
                        <span className="text-sm font-bold text-[#2B1B24]" id="pdp-quantity-label">
                            Số lượng
                        </span>
                        <div
                            className="flex h-10 items-center overflow-hidden rounded-lg border border-[#EADDE2] bg-white"
                            role="group"
                            aria-labelledby="pdp-quantity-label">
                            <button
                                type="button"
                                aria-label="Giảm số lượng"
                                disabled={soldOut || purchaseQuantity <= 1}
                                onClick={() => changeQuantity(purchaseQuantity - 1)}
                                className="grid h-10 w-10 place-items-center text-[#574650] hover:bg-[#FFF0F5] disabled:opacity-40">
                                <Minus size={16} aria-hidden="true" />
                            </button>
                            <input
                                type="number"
                                inputMode="numeric"
                                min={1}
                                max={Math.max(1, maxQuantity)}
                                value={purchaseQuantity}
                                disabled={soldOut}
                                aria-label="Số lượng"
                                onChange={(event) => changeQuantity(Number(event.target.value))}
                                className="h-10 w-12 border-x border-[#EADDE2] text-center text-sm font-semibold outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                            />
                            <button
                                type="button"
                                aria-label="Tăng số lượng"
                                disabled={soldOut || purchaseQuantity >= maxQuantity}
                                onClick={() => changeQuantity(purchaseQuantity + 1)}
                                className="grid h-10 w-10 place-items-center text-[#574650] hover:bg-[#FFF0F5] disabled:opacity-40">
                                <Plus size={16} aria-hidden="true" />
                            </button>
                        </div>
                        {stock > 0 ? (
                            <span className="text-[13px] text-[#7A6A70]">Còn {stock.toLocaleString("vi-VN")} sản phẩm</span>
                        ) : null}
                        {flashLimit ? (
                            <span className="text-[13px] font-semibold text-[#B14063]">
                                Giá flash tối đa {flashLimit} sản phẩm/đơn
                            </span>
                        ) : null}
                    </div>

                    <div ref={actionsRef} className="mt-5 flex gap-2">
                        <button
                            type="button"
                            onClick={() => void handlePurchase(false)}
                            disabled={soldOut || purchaseAction !== null}
                            className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-xl border-2 border-[#F06C98] bg-white px-3 text-sm font-bold text-[#B8325F] transition-colors hover:bg-[#FFF0F5] disabled:cursor-not-allowed disabled:opacity-50">
                            <ShoppingBag size={18} aria-hidden="true" />
                            {addLabel}
                        </button>
                        <button
                            type="button"
                            onClick={() => void handlePurchase(true)}
                            disabled={soldOut || purchaseAction !== null}
                            className="inline-flex h-12 flex-1 items-center justify-center rounded-xl bg-[#F06C98] px-3 text-sm font-bold text-white shadow-[0_8px_18px_rgba(240,108,152,0.28)] transition-colors hover:bg-[#D84478] disabled:cursor-not-allowed disabled:bg-[#D9C9CF] disabled:shadow-none">
                            {buyLabel}
                        </button>
                        <button
                            type="button"
                            onClick={() => void handleFavorite()}
                            disabled={favoriteBusy}
                            aria-pressed={isFavorite}
                            aria-label={isFavorite ? "Xóa khỏi sản phẩm yêu thích" : "Lưu sản phẩm yêu thích"}
                            title={isFavorite ? "Xóa khỏi sản phẩm yêu thích" : "Lưu sản phẩm yêu thích"}
                            className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl border-2 transition-colors disabled:opacity-60 ${
                                isFavorite
                                    ? "border-[#F06C98] bg-[#FFF0F5] text-[#F06C98]"
                                    : "border-[#EADDE2] bg-white text-[#7A6A70] hover:border-[#F999B7] hover:text-[#F06C98]"
                            }`}>
                            <Heart size={20} className={isFavorite ? "fill-current" : ""} aria-hidden="true" />
                        </button>
                    </div>
                    {soldOutReason ? (
                        <p role="status" className="mt-2 text-[13px] font-semibold text-[#B14063]">
                            {soldOutReason}
                        </p>
                    ) : null}

                    <div className="mt-4">
                        <BookingPromo
                            variant="inline"
                            title="Chưa chắc sản phẩm hợp với da?"
                            description="Đặt lịch để chuyên viên soi da và tư vấn trực tiếp tại cửa hàng."
                        />
                    </div>

                    <div className="mt-5 md:hidden">
                        <ProductVoucherStrip />
                    </div>
                </div>
            </section>

            <ul className="mt-6 grid gap-3 sm:grid-cols-3" aria-label="Cam kết mua sắm">
                {assurances.map(({ icon: Icon, title, text, href }) => (
                    <li
                        key={title}
                        className="flex items-center gap-3 rounded-2xl bg-[#FFF5F8] px-4 py-3 ring-1 ring-[#FFE3EC]">
                        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-[#F06C98] ring-1 ring-[#FFD4E1]">
                            <Icon size={22} strokeWidth={1.8} aria-hidden="true" />
                        </span>
                        <span className="min-w-0">
                            <strong className="block text-sm font-bold uppercase tracking-wide text-[#2B1B24]">{title}</strong>
                            {href ? (
                                <a href={href} className="block text-[13px] font-semibold text-[#D84478] hover:underline">
                                    {text}
                                </a>
                            ) : (
                                <span className="block text-[13px] text-[#7A6A70]">{text}</span>
                            )}
                        </span>
                    </li>
                ))}
            </ul>

            {/* Thanh mua hàng dính đáy trên mobile; nút trợ lý nổi được đẩy lên trên thanh này (palette.css). */}
            <div
                data-sticky-buy-bar
                data-motion="off"
                aria-hidden={!showStickyBar}
                className={`fixed inset-x-0 bottom-0 z-[1300] border-t border-[#FFE3EC] bg-white/95 px-3 pb-[max(8px,env(safe-area-inset-bottom))] pt-2 shadow-[0_-8px_24px_rgba(43,27,36,0.1)] backdrop-blur transition-transform duration-200 md:hidden ${
                    showStickyBar ? "translate-y-0" : "pointer-events-none translate-y-full"
                }`}>
                <div className="flex items-center gap-2">
                    <div className="min-w-0 flex-1">
                        <strong className="block truncate text-base font-extrabold leading-tight text-[#F21D2B]">
                            {formatCurrency(salePrice)}
                        </strong>
                        {soldOut ? (
                            <span className="block truncate text-[11px] font-semibold text-[#B14063]">
                                {pricedVariant && variants.length > 1 ? `${variantLabel} này tạm hết hàng` : "Tạm hết hàng"}
                            </span>
                        ) : originalPrice ? (
                            <span className="block text-[11px] text-[#9A8890] line-through">{formatCurrency(originalPrice)}</span>
                        ) : null}
                    </div>
                    <button
                        type="button"
                        tabIndex={showStickyBar ? 0 : -1}
                        onClick={() => void handlePurchase(false)}
                        disabled={soldOut || purchaseAction !== null}
                        aria-label="Thêm vào giỏ hàng"
                        className="inline-flex h-11 items-center gap-1.5 rounded-xl border-2 border-[#F06C98] px-3 text-[13px] font-bold text-[#B8325F] disabled:opacity-50">
                        <ShoppingBag size={17} aria-hidden="true" />
                        {purchaseAction === "cart" ? "Đang thêm…" : "Thêm giỏ"}
                    </button>
                    <button
                        type="button"
                        tabIndex={showStickyBar ? 0 : -1}
                        onClick={() => void handlePurchase(true)}
                        disabled={soldOut || purchaseAction !== null}
                        className="h-11 rounded-xl bg-[#F06C98] px-4 text-[13px] font-bold text-white disabled:bg-[#D9C9CF]">
                        {buyLabel}
                    </button>
                </div>
            </div>
        </>
    );
}

function Fact({ label, value }: { label: string; value: string }) {
    return (
        <div className="rounded-xl bg-[#FAF8F9] px-3 py-2">
            <dt className="text-[11px] text-[#7A6A70]">{label}</dt>
            <dd className="mt-0.5 font-semibold text-[#2B1B24]">{value}</dd>
        </div>
    );
}
