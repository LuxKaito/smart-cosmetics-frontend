"use client";

import { useState } from "react";
import Link from "next/link";
import { shopProductHref } from "../../lib/catalogLinks";
import { toast } from "sonner";
import { Moon, Package, ShoppingBag, Sparkles, Sun } from "lucide-react";
import { getErrorMessage } from "../../lib/errors";
import { getVariantErrorMessage } from "../../lib/variants";
import { formatVnd } from "../../lib/skin/labels";
import { useCartStore } from "../../stores/cartStore";
import type {
    SkinRoutine,
    SkinRoutineProduct,
    SkinRoutineStep,
} from "../../types/skin";
import { SkinSpinner } from "./SkinUi";

const PARTS = [
    { id: "am", label: "Buổi sáng", icon: Sun },
    { id: "pm", label: "Buổi tối", icon: Moon },
    { id: "weekly", label: "Hằng tuần", icon: Sparkles },
] as const;

/** Routine sáng / tối / hằng tuần theo thứ tự thoa; mỗi bước một sản phẩm chính và (nếu có) một lựa chọn thay thế. */
export default function RoutineBoard({ routine }: { routine: SkinRoutine }) {
    const notes = routine.notes || [];
    const avoided = routine.avoided || [];

    return (
        <div className="space-y-6">
            <div>
                <h2 className="m-0 text-xl font-bold text-[#2B1B24]">
                    Routine dành cho bạn
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-[#7A6A70]">
                    Sản phẩm đang còn hàng, chọn theo loại da và vấn đề da của
                    bạn. Lý do gợi ý lấy từ thành phần và công dụng của từng sản
                    phẩm.
                </p>
            </div>

            {PARTS.map(({ id, label, icon: Icon }) => {
                const steps = routine[id] || [];
                return (
                    <section key={id} aria-label={label}>
                        <h3 className="m-0 flex items-center gap-2 text-base font-bold text-[#B14063]">
                            <Icon className="h-4 w-4" aria-hidden="true" />
                            {label}
                        </h3>
                        {steps.length === 0 ? (
                            <p className="mt-2 text-sm text-[#7A6A70]">
                                Chưa có sản phẩm phù hợp cho phần này.
                            </p>
                        ) : (
                            <ol className="mt-3 list-none space-y-3 p-0">
                                {steps.map((step, index) => (
                                    <RoutineStepCard
                                        key={`${id}-${step.step}`}
                                        index={index + 1}
                                        step={step}
                                    />
                                ))}
                            </ol>
                        )}
                    </section>
                );
            })}

            {avoided.length > 0 ? (
                <p className="rounded-2xl border border-[#FFD4E1] bg-[#FFF7FA] px-4 py-3 text-sm text-[#5F5056]">
                    Đã tránh các thành phần bạn từng báo dị ứng:{" "}
                    <strong>{avoided.join(", ")}</strong>.
                </p>
            ) : null}

            {notes.length > 0 ? (
                <div className="rounded-2xl border border-[#FFD4E1] bg-[#FFF7FA] p-4">
                    <h3 className="m-0 text-sm font-bold text-[#2B1B24]">
                        Dùng sao cho an toàn
                    </h3>
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed text-[#5F5056]">
                        {notes.map((note) => (
                            <li key={note}>{note}</li>
                        ))}
                    </ul>
                </div>
            ) : null}
        </div>
    );
}

function RoutineStepCard({
    index,
    step,
}: {
    index: number;
    step: SkinRoutineStep;
}) {
    return (
        <li className="rounded-2xl border border-[#FFD4E1] bg-white p-4">
            <p className="text-sm font-bold text-[#2B1B24]">
                <span className="mr-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#F999B7] text-xs text-white">
                    {index}
                </span>
                {step.title}
            </p>
            <RoutineProductRow product={step.primary} />
            {step.alternative ? (
                <div className="mt-3 border-t border-dashed border-[#FFD4E1] pt-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#7A6A70]">
                        Lựa chọn thay thế
                    </p>
                    <RoutineProductRow product={step.alternative} />
                </div>
            ) : null}
        </li>
    );
}

function RoutineProductRow({ product }: { product: SkinRoutineProduct }) {
    const addItem = useCartStore((state) => state.addItem);
    const [adding, setAdding] = useState(false);
    const hasDiscount =
        typeof product.original_price === "number" &&
        product.original_price > product.sale_price;
    const reasons = product.reasons || [];

    const addToCart = async () => {
        setAdding(true);
        try {
            await addItem({
                productId: product.product_id,
                name: product.product,
                price: product.sale_price || 0,
                originalPrice: product.original_price,
                image: product.image_url || "",
                quantity: 1,
            });
            toast.success(`Đã thêm ${product.product} vào giỏ hàng.`);
        } catch (caught) {
            toast.error(
                getVariantErrorMessage(caught, () => ({ name: product.product })) ??
                    getErrorMessage(caught, "Chưa thêm được vào giỏ hàng."),
            );
        } finally {
            setAdding(false);
        }
    };

    return (
        <div className="mt-3 flex gap-3">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#FFF7FA] text-[#F999B7]">
                {product.image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                        src={product.image_url}
                        alt=""
                        loading="lazy"
                        className="h-full w-full object-contain"
                    />
                ) : (
                    <Package className="h-6 w-6" aria-hidden="true" />
                )}
            </div>
            <div className="min-w-0 flex-1">
                <Link
                    href={shopProductHref(product.product_url, product.product_id)}
                    className="font-semibold text-[#2B1B24] hover:text-[#B14063] hover:underline">
                    {product.product}
                </Link>
                <p className="mt-0.5 text-sm">
                    {product.brand ? (
                        <span className="mr-2 text-[#7A6A70]">
                            {product.brand}
                        </span>
                    ) : null}
                    <span className="font-bold text-[#B14063]">
                        {formatVnd(product.sale_price)}
                    </span>
                    {hasDiscount && product.original_price ? (
                        <span className="ml-2 text-[#7A6A70] line-through">
                            {formatVnd(product.original_price)}
                        </span>
                    ) : null}
                    {product.volume ? (
                        <span className="ml-2 text-[#7A6A70]">
                            {product.volume}
                        </span>
                    ) : null}
                </p>
                {reasons.length > 0 ? (
                    <ul
                        aria-label="Vì sao hợp với bạn"
                        className="mt-2 flex list-none flex-wrap gap-1.5 p-0">
                        {reasons.map((reason) => (
                            <li
                                key={reason}
                                className="rounded-full bg-[#FFF0F5] px-2.5 py-0.5 text-xs text-[#B14063]">
                                {reason}
                            </li>
                        ))}
                    </ul>
                ) : null}
                <button
                    type="button"
                    onClick={() => void addToCart()}
                    disabled={adding}
                    className="mt-3 inline-flex items-center gap-2 rounded-xl bg-[#F999B7] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#f587aa] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B14063] disabled:cursor-not-allowed disabled:opacity-60">
                    {adding ? (
                        <SkinSpinner className="h-3.5 w-3.5" />
                    ) : (
                        <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    Thêm vào giỏ
                </button>
            </div>
        </div>
    );
}
