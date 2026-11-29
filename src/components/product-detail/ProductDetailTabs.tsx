"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, MessageSquare } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { toast } from "sonner";
import { getErrorMessage } from "../../lib/errors";
import {
    addReview,
    fetchReviews,
    type ProductReview,
    type ReviewEligibility,
} from "../../services/reviewService";
import type { Product } from "../../types/product";
import { useRequireLogin } from "../auth/LoginPromptProvider";
import ProductDescription, { htmlHasHeading } from "./ProductDescription";
import { RatingStars } from "./ProductOverview";

type TabKey = "product-info" | "reviews";

const COLLAPSED_HEIGHT = 420;

const defaultEligibility: ReviewEligibility = { canReview: false, reason: "AUTH_REQUIRED" };

function reviewEligibilityMessage(reason: ReviewEligibility["reason"]) {
    if (reason === "CUSTOMER_REQUIRED") return "Chỉ tài khoản khách hàng mới có thể đánh giá sản phẩm.";
    if (reason === "REVIEW_ALREADY_EXISTS") return "Bạn đã đánh giá sản phẩm này.";
    if (reason === "REVIEW_PURCHASE_REQUIRED") return "Bạn có thể viết đánh giá sau khi nhận được sản phẩm đã mua.";
    if (reason === "AUTH_REQUIRED") return "Đăng nhập và mua sản phẩm để viết đánh giá.";
    return "Bạn chưa thể đánh giá sản phẩm này.";
}

/** Tab "Thông tin sản phẩm" (thu gọn + "Xem thêm") / "Đánh giá"; mở thẳng tab đánh giá khi URL có `#reviews`. */
export default function ProductDetailTabs({ product }: { product: Product }) {
    const router = useRouter();
    const queryClient = useQueryClient();
    const requireLogin = useRequireLogin();
    const productId = String(product._id || product.id || "");
    const [tab, setTab] = useState<TabKey>("product-info");
    const [expanded, setExpanded] = useState(false);
    const [canExpand, setCanExpand] = useState(false);
    const copyRef = useRef<HTMLDivElement>(null);

    // Đánh giá đọc ở client: quyền viết đánh giá (eligibility) phụ thuộc phiên đăng nhập.
    const reviewsQuery = useQuery({
        queryKey: ["reviews", productId],
        queryFn: () => fetchReviews(productId),
        enabled: Boolean(productId),
    });
    const reviews: ProductReview[] = reviewsQuery.data?.items ?? [];
    const eligibility = reviewsQuery.data?.eligibility ?? defaultEligibility;
    const rating = Number(product.rating || 0);
    const reviewCount = Math.max(reviews.length, Number(product.review_count || 0));

    useEffect(() => {
        const sync = () => {
            if (window.location.hash !== "#reviews") return;
            setTab("reviews");
            requestAnimationFrame(() =>
                document.getElementById("product-detail-tabs")?.scrollIntoView({ behavior: "smooth" }),
            );
        };
        sync();
        window.addEventListener("hashchange", sync);
        return () => window.removeEventListener("hashchange", sync);
    }, []);

    // Chỉ hiện "Xem thêm" khi nội dung thật sự dài hơn khung thu gọn. Đo lại khi khung đổi cỡ: ảnh của mô tả HTML
    // tải chậm (loading="lazy") làm nội dung cao dần sau lần đo đầu.
    useLayoutEffect(() => {
        const element = copyRef.current;
        if (!element) return;
        const measure = () => setCanExpand(element.scrollHeight > COLLAPSED_HEIGHT + 40);
        measure();
        if (typeof ResizeObserver === "undefined") return;
        const observer = new ResizeObserver(measure);
        observer.observe(element);
        return () => observer.disconnect();
    }, [tab]);

    const description = product.description || "Thông tin mô tả đang được cập nhật.";
    // Mô tả HTML của trang nguồn thường đã có mục "Thành phần" / "Hướng dẫn sử dụng": khi đó không lặp lại hai khối riêng.
    const html = typeof product.descriptionHtml === "string" ? product.descriptionHtml : "";
    const ingredients = htmlHasHeading(html, "Thành phần") ? "" : product.ingredients || "";
    const usage = htmlHasHeading(html, "Hướng dẫn sử dụng")
        ? ""
        : product.usageInstructions || product.usage_instructions || "";

    const onTabKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
        event.preventDefault();
        const next: TabKey =
            event.key === "Home"
                ? "product-info"
                : event.key === "End"
                  ? "reviews"
                  : tab === "reviews"
                    ? "product-info"
                    : "reviews";
        setTab(next);
        document.getElementById(`pdp-tab-${next}`)?.focus();
    };

    const tabClass = (key: TabKey) =>
        `rounded-t-lg px-4 py-2.5 text-sm font-bold transition-colors ${
            tab === key ? "bg-[#F999B7] text-white" : "text-[#574650] hover:text-[#D84478]"
        }`;

    return (
        <section className="min-w-0">
            <div
                id="product-detail-tabs"
                className="flex scroll-mt-24 gap-1 border-b-2 border-[#F999B7]"
                role="tablist"
                aria-label="Nội dung sản phẩm"
                onKeyDown={onTabKeyDown}>
                <button
                    id="pdp-tab-product-info"
                    type="button"
                    role="tab"
                    aria-controls="product-info"
                    aria-selected={tab === "product-info"}
                    tabIndex={tab === "product-info" ? 0 : -1}
                    onClick={() => setTab("product-info")}
                    className={tabClass("product-info")}>
                    Thông tin sản phẩm
                </button>
                <button
                    id="pdp-tab-reviews"
                    type="button"
                    role="tab"
                    aria-controls="reviews"
                    aria-selected={tab === "reviews"}
                    tabIndex={tab === "reviews" ? 0 : -1}
                    onClick={() => setTab("reviews")}
                    className={tabClass("reviews")}>
                    Đánh giá ({reviewCount})
                </button>
            </div>

            <div
                id="product-info"
                role="tabpanel"
                aria-labelledby="pdp-tab-product-info"
                hidden={tab !== "product-info"}
                tabIndex={0}
                className="pt-5 outline-none">
                <div
                    id="product-info-copy"
                    ref={copyRef}
                    className="relative overflow-hidden"
                    style={canExpand && !expanded ? { maxHeight: COLLAPSED_HEIGHT } : undefined}>
                    <ProductDescription
                        text={description}
                        name={product.name || ""}
                        images={product.images?.length ? product.images : product.image_url ? [product.image_url] : []}
                        html={product.descriptionHtml}
                    />
                    {ingredients ? <InfoBlock title="Thành phần" text={ingredients} /> : null}
                    {usage ? <InfoBlock title="Hướng dẫn sử dụng" text={usage} /> : null}
                    {canExpand && !expanded ? (
                        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-white to-white/0" />
                    ) : null}
                </div>
                {canExpand ? (
                    <div className="mt-3 text-center">
                        <button
                            type="button"
                            aria-expanded={expanded}
                            aria-controls="product-info-copy"
                            onClick={() => setExpanded((value) => !value)}
                            className="rounded-full bg-[#F06C98] px-6 py-2 text-sm font-bold text-white hover:bg-[#D84478]">
                            {expanded ? "Thu gọn" : "Xem thêm nội dung"}
                        </button>
                    </div>
                ) : null}
            </div>

            <div
                id="reviews"
                role="tabpanel"
                aria-labelledby="pdp-tab-reviews"
                hidden={tab !== "reviews"}
                tabIndex={0}
                className="scroll-mt-24 pt-5 outline-none">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl bg-[#FFF5F8] px-4 py-3">
                    <strong className="text-3xl font-extrabold tabular-nums text-[#D84478]" aria-label={`${rating.toFixed(1)} trên 5 sao`}>
                        {rating.toFixed(1)}
                    </strong>
                    <RatingStars rating={rating} size={18} />
                    <span className="text-sm text-[#7A6A70]">{reviewCount} đánh giá</span>
                </div>

                {eligibility.canReview ? (
                    <ReviewComposer
                        productId={productId}
                        onSubmitted={async () => {
                            await queryClient.invalidateQueries({ queryKey: ["reviews", productId] });
                            // Điểm trung bình, số đánh giá ở đầu trang do server dựng: tải lại dữ liệu server.
                            router.refresh();
                        }}
                    />
                ) : reviewsQuery.isSuccess && eligibility.reason === "AUTH_REQUIRED" ? (
                    // Khách chưa đăng nhập: nút mở hộp mời đăng nhập; xong quay lại đúng tab đánh giá (#reviews).
                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                        <p className="text-sm text-[#7A6A70]">{reviewEligibilityMessage(eligibility.reason)}</p>
                        <button
                            type="button"
                            onClick={() => {
                                const redirectTo = `${window.location.pathname}${window.location.search}#reviews`;
                                // Đã đăng nhập mà quyền viết còn là dữ liệu cũ (tải lúc chưa đăng nhập): hỏi lại.
                                if (requireLogin("review", { redirectTo })) void reviewsQuery.refetch();
                            }}
                            className="h-10 rounded-full border-2 border-[#F999B7] bg-white px-5 text-sm font-bold text-[#B14063] hover:bg-[#FFF7FA] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B14063]">
                            Viết đánh giá
                        </button>
                    </div>
                ) : reviewsQuery.isSuccess ? (
                    <p className="mt-3 text-sm text-[#7A6A70]">{reviewEligibilityMessage(eligibility.reason)}</p>
                ) : null}

                {reviewsQuery.isPending ? (
                    <div className="mt-4 space-y-3" aria-hidden="true">
                        {[0, 1].map((index) => (
                            <div key={index} className="h-16 animate-pulse rounded-xl bg-[#FBF3F6]" />
                        ))}
                    </div>
                ) : reviews.length ? (
                    <ul className="mt-2 divide-y divide-[#F2E1E8]">
                        {reviews.map((review) => (
                            <li key={review._id} className="py-4">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div>
                                        <strong className="text-[#2B1B24]">{review.userName || review.userEmail}</strong>
                                        {review.verifiedPurchase ? (
                                            <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                                                <CheckCircle2 size={12} aria-hidden="true" /> Đã mua hàng
                                            </span>
                                        ) : null}
                                    </div>
                                    <span aria-label={`${review.rating} sao`}>
                                        <RatingStars rating={review.rating} size={14} />
                                    </span>
                                </div>
                                <p className="mt-2 text-sm leading-6 text-[#5F5056]">
                                    {review.comment || "Khách hàng không để lại nhận xét."}
                                </p>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <div className="flex min-h-[140px] flex-col items-center justify-center gap-2 py-6 text-center">
                        <MessageSquare size={22} aria-hidden="true" className="text-[#D84478]" />
                        <p className="font-semibold text-[#2B1B24]">
                            {reviewsQuery.isError ? "Không tải được đánh giá." : "Sản phẩm này chưa có đánh giá"}
                        </p>
                    </div>
                )}
            </div>
        </section>
    );
}

function InfoBlock({ title, text }: { title: string; text: string }) {
    return (
        <div className="mt-6 border-t border-[#F5E5EC] pt-5">
            <h3 className="text-base font-bold text-[#2B1B24]">{title}</h3>
            <p className="mt-2 whitespace-pre-line text-[15px] leading-7 text-[#4A3B42]">{text}</p>
        </div>
    );
}

function ReviewComposer({ productId, onSubmitted }: { productId: string; onSubmitted: () => Promise<void> }) {
    const [form, setForm] = useState({ rating: 5, comment: "" });
    const [status, setStatus] = useState({ type: "", message: "" });
    const [submitting, setSubmitting] = useState(false);

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        try {
            setSubmitting(true);
            setStatus({ type: "", message: "" });
            await addReview(productId, form);
            setForm({ rating: 5, comment: "" });
            setStatus({ type: "success", message: "Đánh giá sản phẩm thành công." });
            toast.success("Đánh giá sản phẩm thành công.");
            await onSubmitted();
        } catch (error) {
            setStatus({ type: "error", message: getErrorMessage(error, "Không thể gửi đánh giá.") });
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="border-b border-[#F2E1E8] py-4">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end">
                <label className="block">
                    <span className="mb-2 block text-sm font-semibold text-[#2B1B24]">Số sao</span>
                    <select
                        value={form.rating}
                        onChange={(event) => setForm({ ...form, rating: Number(event.target.value) })}
                        className="h-11 rounded-xl border border-[#EADDE2] bg-white px-4 text-sm outline-none focus:border-[#F999B7]">
                        {[5, 4, 3, 2, 1].map((value) => (
                            <option key={value} value={value}>
                                {value} sao
                            </option>
                        ))}
                    </select>
                </label>
                <label className="min-w-0 flex-1">
                    <span className="mb-2 block text-sm font-semibold text-[#2B1B24]">Nhận xét</span>
                    <textarea
                        value={form.comment}
                        onChange={(event) => setForm({ ...form, comment: event.target.value })}
                        maxLength={1000}
                        rows={3}
                        className="w-full resize-none rounded-xl border border-[#EADDE2] bg-white px-4 py-3 text-sm outline-none focus:border-[#F999B7]"
                        placeholder="Chia sẻ trải nghiệm sử dụng sản phẩm"
                    />
                </label>
                <button
                    type="submit"
                    disabled={submitting}
                    className="h-11 rounded-full bg-[#BD285D] px-5 text-sm font-bold text-white hover:bg-[#9D1C4B] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BD285D] disabled:opacity-60">
                    {submitting ? "Đang gửi..." : "Gửi đánh giá"}
                </button>
            </div>
            {status.message ? (
                <p className={`mt-3 text-sm font-medium ${status.type === "error" ? "text-red-600" : "text-emerald-700"}`}>
                    {status.message}
                </p>
            ) : null}
        </form>
    );
}
