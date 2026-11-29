import Image from "next/image";
import Link from "next/link";
import { productHref } from "../../lib/catalogLinks";
import { canOptimizeImage } from "../../lib/images";
import { getDiscountPercent, getOriginalPrice, getSalePrice } from "../../lib/pricing";
import { getPriceRange } from "../../lib/variants";
import type { Product } from "../../types/product";

const formatCurrency = (value: number) => `${value.toLocaleString("vi-VN")} đ`;

/** Thẻ sản phẩm gọn (ảnh nhỏ + tên + giá) cho cột "Sản phẩm liên quan"; dùng được ở server component. */
export default function MiniProductCard({ product }: { product: Product }) {
    const image =
        product.image ||
        product.image_url ||
        (Array.isArray(product.images) ? product.images[0] : undefined);
    const salePrice = getSalePrice(product);
    const originalPrice = getOriginalPrice(product, salePrice);
    const discount = getDiscountPercent(product, salePrice, originalPrice);
    // Biến thể khác giá: "từ {giá thấp nhất}", không ghép với giá gạch / % của biến thể mặc định.
    const priceRange = getPriceRange(product);

    return (
        <Link
            href={productHref(product)}
            className="group flex h-full gap-3 rounded-xl bg-white p-2 ring-1 ring-[#F6E6EC] transition-shadow hover:shadow-[0_8px_20px_rgba(249,153,183,0.18)] lg:p-2.5">
            <span className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-[#FFF7FA]">
                {image && image !== "/placeholder.png" ? (
                    <Image
                        src={image}
                        alt={product.name}
                        fill
                        sizes="80px"
                        unoptimized={!canOptimizeImage(image)}
                        className="object-contain"
                    />
                ) : null}
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
                {product.brand ? (
                    <span className="truncate text-[11px] font-bold uppercase text-[#9A8890]">{product.brand}</span>
                ) : null}
                <span className="line-clamp-2 text-[13px] font-semibold leading-snug text-[#2B1B24] group-hover:text-[#D84478]">
                    {product.name}
                </span>
                <span className="mt-auto flex flex-wrap items-baseline gap-x-1.5 pt-1">
                    <strong className="text-sm font-extrabold text-[#F21D2B]">
                        {priceRange ? `từ ${formatCurrency(priceRange.min)}` : formatCurrency(salePrice)}
                    </strong>
                    {originalPrice && !priceRange ? (
                        <span className="text-[11px] text-[#9A8890] line-through">{formatCurrency(originalPrice)}</span>
                    ) : null}
                    {discount > 0 && !priceRange ? (
                        <span className="rounded bg-[#F21D2B] px-1 text-[10px] font-bold text-white">-{discount}%</span>
                    ) : null}
                </span>
            </span>
        </Link>
    );
}
