"use client";

import Image from "next/image";
import Link from "next/link";
import { productHref } from "../../lib/catalogLinks";
import { useState } from "react";
import { Flame } from "lucide-react";
import { toast } from "sonner";
import { getErrorMessage } from "../../lib/errors";
import { formatShopDateTime, getFlashProgress, resolveFlashCardPricing } from "../../lib/flashSale";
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
    const { flashPrice, struckPrice, discountPercent } = resolveFlashCardPricing(item);
    const progress = getFlashProgress(info);
    const stock = Number(item.stock);
    const outOfStock = Number.isFinite(stock) && item.stock !== undefined && item.stock !== null && stock <= 0;
    const soldOut = !upcoming && (progress.soldOut || outOfStock);
    const imageUrl =
        item.image || item.image_url || item.imageUrl || (Array.isArray(item.images) ? item.images[0] : undefined);
    const href = productHref(item);
    const perOrderLimit = info?.per_order_limit ?? 0;

    const handleAdd = async () => {
        if (!productId || upcoming || soldOut || adding) return;
        setAdding(true);
        try {
            // Giá gửi kèm chỉ để hiện tạm trong giỏ; máy chủ tự quyết giá flash khi tính tiền.
            await addCartItem({
                productId,
                name: item.name,
                price: flashPrice,
                originalPrice: struckPrice ?? undefined,
                image: imageUrl,
                quantity: 1,
                brand: item.brand,
                stock: Number.isFinite(stock) ? stock : undefined,
            });
            toast.success(
                perOrderLimit
                    ? `Đã thêm vào giỏ. Giá flash áp dụng tối đa ${perOrderLimit} sản phẩm mỗi đơn.`
                    : "Đã thêm sản phẩm vào giỏ hàng.",
            );
        } catch (error) {
            toast.error(getErrorMessage(error, "Không thể thêm sản phẩm vào giỏ hàng."));
        } finally {
            setAdding(false);
        }
    };

    const buttonLabel = upcoming ? "Sắp mở bán" : soldOut ? "Hết suất" : adding ? "Đang thêm…" : "Mua ngay";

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
                        <span>Hết suất</span>
                    </span>
                ) : null}
            </Link>

            <div className="flash-sale-card-body">
                {item.brand ? <p className="flash-sale-card-brand">{item.brand}</p> : null}
                <h3 className="flash-sale-card-name">
                    <Link href={href}>{item.name}</Link>
                </h3>

                <div className="flash-sale-card-price">
                    <strong>
                        <span className="flash-deals-visually-hidden">Giá flash sale </span>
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
                        {progress.quota ? `${progress.quota.toLocaleString("vi-VN")} suất · ` : ""}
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
                            Đã bán {progress.sold.toLocaleString("vi-VN")}/{progress.quota.toLocaleString("vi-VN")}
                        </span>
                    </div>
                ) : null}

                <button
                    type="button"
                    className="flash-sale-card-button"
                    onClick={handleAdd}
                    disabled={!productId || upcoming || soldOut || adding}
                    aria-label={upcoming ? `${item.name}: sắp mở bán` : soldOut ? `${item.name}: hết suất` : `Mua ngay ${item.name}`}>
                    {buttonLabel}
                </button>
            </div>
        </article>
    );
}
