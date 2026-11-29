"use client";

import Image from "next/image";
import Link from "next/link";
import { productHref } from "../../lib/catalogLinks";
import { useState } from "react";
import { Flame } from "lucide-react";
import { toast } from "sonner";
import { getErrorMessage } from "../../lib/errors";
import { getVariantErrorMessage, variantLine } from "../../lib/variants";
import {
    flashStockOf,
    formatShopDateTime,
    getFlashProgress,
    readStock,
    resolveFlashCardPricing,
} from "../../lib/flashSale";
import { canOptimizeImage } from "../../lib/images";
import { useCartStore } from "../../stores/cartStore";
import type { Product } from "../../types/product";

const formatPrice = (value: number) => `${new Intl.NumberFormat("vi-VN").format(value)} đ`;

// Cùng cỡ với thẻ ở băng chuyền trang chủ (FlashDeals): ~78vw trên điện thoại, 238px trên màn hình lớn.
const CARD_IMAGE_SIZES = "(max-width: 720px) 78vw, 240px";

interface FlashSaleCardProps {
    item: Product;
    /** Đợt chưa mở bán: hiện "Sắp mở bán", không cho thêm vào giỏ. */
    upcoming: boolean;
    /** Giờ mở bán của đợt (ISO), hiện trên thẻ khi `upcoming`. */
    startsAt: string;
}

/**
 * Thẻ sản phẩm của khối Flash Sale. Giá lấy từ `flash_sale` (dòng sắp mở / hết suất mang giá thường ở `sale_price`);
 * thanh "Đã bán x/y" là số thật của backend, không phải thanh trang trí như ProductCard.
 */
export default function FlashSaleCard({ item, upcoming, startsAt }: FlashSaleCardProps) {
    const productId = String(item._id || item.id || "");
    const addCartItem = useCartStore((state) => state.addItem);
    const [adding, setAdding] = useState(false);
    const info = item.flash_sale ?? null;
    // Tồn kho giới hạn số suất hiện ra là tồn kho của BIẾN THỂ được gắn suất (`variant_stock`), không phải tổng sản phẩm:
    // sản phẩm còn hàng ở biến thể khác thì suất vẫn hết hàng. Thiếu cả hai thì không giới hạn.
    const stock = flashStockOf(info, readStock(item.stock));
    const progress = getFlashProgress(info, stock);
    // Hết hàng ưu tiên hơn "Hết suất" và cả "Sắp mở bán": còn suất mà kho trống thì khách vẫn không mua được.
    const outOfStock = stock !== null && stock <= 0;
    const soldOut = outOfStock || (!upcoming && progress.soldOut);
    const unavailableLabel = outOfStock ? "Hết hàng" : "Hết suất";
    // Hết suất / hết hàng: không quảng cáo giá flash, hiện giá thường của biến thể được gắn suất.
    const { flashPrice, struckPrice, discountPercent, isFlash } = resolveFlashCardPricing(item, soldOut);
    const imageUrl =
        item.image || item.image_url || item.imageUrl || (Array.isArray(item.images) ? item.images[0] : undefined);
    const href = productHref(item);
    const perOrderLimit = info?.per_order_limit ?? 0;
    // Giá flash là của một biến thể: nói rõ biến thể nào theo nhãn của sản phẩm ("Dung tích: 15ml", "Màu sắc: Đỏ");
    // bỏ qua tên "Mặc định".
    const flashVariantLabel = variantLine(info?.variant_title, item.variant_label);

    const handleAdd = async () => {
        if (!productId || upcoming || soldOut || adding) return;
        setAdding(true);
        try {
            // Giá gửi kèm chỉ để hiện tạm trong giỏ; máy chủ tự quyết giá flash khi tính tiền.
            await addCartItem({
                productId,
                // Suất flash gắn với một biến thể: thêm đúng biến thể đó thì giỏ mới tính giá flash.
                variantId: info?.variant_id ?? null,
                variantTitle: info?.variant_title ?? null,
                variantLabel: item.variant_label ?? null,
                name: item.name,
                price: flashPrice,
                originalPrice: struckPrice ?? undefined,
                image: imageUrl,
                quantity: 1,
                brand: item.brand,
                stock: stock ?? undefined,
            });
            toast.success(
                perOrderLimit
                    ? `Đã thêm vào giỏ. Giá flash áp dụng tối đa ${perOrderLimit} sản phẩm mỗi đơn.`
                    : "Đã thêm sản phẩm vào giỏ hàng.",
            );
        } catch (error) {
            toast.error(
                getVariantErrorMessage(error, () => ({ name: item.name, variantTitle: info?.variant_title })) ??
                    getErrorMessage(error, "Không thể thêm sản phẩm vào giỏ hàng."),
            );
        } finally {
            setAdding(false);
        }
    };

    const buttonLabel = soldOut ? unavailableLabel : upcoming ? "Sắp mở bán" : adding ? "Đang thêm…" : "Mua ngay";

    return (
        // data-motion-card: dùng chung hiệu ứng nổi khi rê chuột của motion.css (tự tắt khi prefers-reduced-motion).
        <article
            data-motion-card
            className={`flash-sale-card${soldOut ? " is-sold-out" : ""}${upcoming ? " is-upcoming" : ""}`}>
            <Link href={href} className="flash-sale-card-media" aria-label={item.name}>
                {imageUrl ? (
                    <Image
                        src={imageUrl}
                        alt={item.name}
                        fill
                        sizes={CARD_IMAGE_SIZES}
                        className="flash-sale-card-image"
                        unoptimized={!canOptimizeImage(imageUrl)}
                    />
                ) : null}
                {discountPercent > 0 ? <span className="flash-sale-card-discount">-{discountPercent}%</span> : null}
                {soldOut ? (
                    <span className="flash-sale-card-overlay">
                        <span>{unavailableLabel}</span>
                    </span>
                ) : null}
            </Link>

            <div className="flash-sale-card-body">
                {item.brand ? <p className="flash-sale-card-brand">{item.brand}</p> : null}
                <h3 className="flash-sale-card-name">
                    <Link href={href}>{item.name}</Link>
                </h3>
                {flashVariantLabel ? <p className="flash-sale-card-note">{flashVariantLabel}</p> : null}

                <div className="flash-sale-card-price">
                    <strong>
                        <span className="flash-deals-visually-hidden">{isFlash ? "Giá flash sale " : "Giá bán "}</span>
                        {formatPrice(flashPrice)}
                    </strong>
                    {struckPrice ? (
                        <del>
                            <span className="flash-deals-visually-hidden">Giá thường </span>
                            {formatPrice(struckPrice)}
                        </del>
                    ) : null}
                </div>

                {upcoming ? (
                    <p className="flash-sale-card-note">
                        {outOfStock
                            ? "Tạm hết hàng · "
                            : progress.quota
                              ? `${progress.quota.toLocaleString("vi-VN")} suất · `
                              : ""}
                        mở bán {formatShopDateTime(startsAt)}
                    </p>
                ) : info ? (
                    <div className="flash-sale-progress" data-almost-gone={progress.almostGone || undefined}>
                        <span className="flash-sale-progress-fill" style={{ width: `${progress.percent}%` }} aria-hidden="true" />
                        <span className="flash-sale-progress-text">
                            {progress.almostGone ? (
                                <>
                                    <Flame size={12} aria-hidden="true" /> Sắp hết ·{" "}
                                </>
                            ) : null}
                            {progress.outOfStock
                                ? `Hết hàng${progress.sold ? ` · Đã bán ${progress.sold.toLocaleString("vi-VN")}` : ""}`
                                : `Đã bán ${progress.sold.toLocaleString("vi-VN")}/${progress.quota.toLocaleString("vi-VN")}`}
                        </span>
                    </div>
                ) : null}

                <button
                    type="button"
                    className="flash-sale-card-button"
                    onClick={handleAdd}
                    disabled={!productId || upcoming || soldOut || adding}
                    aria-label={
                        soldOut
                            ? `${item.name}: ${unavailableLabel.toLowerCase()}`
                            : upcoming
                              ? `${item.name}: sắp mở bán`
                              : `Mua ngay ${item.name}`
                    }>
                    {buttonLabel}
                </button>
            </div>
        </article>
    );
}
