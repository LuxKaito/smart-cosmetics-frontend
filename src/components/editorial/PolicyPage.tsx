import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, FileText, Headphones, type LucideIcon } from "lucide-react";
import Footer from "../layout/Footer";
import Header from "../layout/Header";
import { fetchShopInfo } from "../../services/shopService";
import type { ShopInfo } from "../../types/settings";
import { EditorialArticleBody } from "./EditorialDetailPage";
import { loadArticle } from "./editorialPages";

// Thân chung của các trang chính sách (/policies/returns, /policies/privacy). Nội dung là bài viết loại POLICY (admin soạn
// ở trang Nội dung), đọc theo slug lúc chạy: admin sửa bài thì lần mở sau thấy ngay. Mục "Liên hệ hỗ trợ" lấy hotline,
// email, giờ mở cửa từ GET /shop. Route dùng component này phải khai `export const dynamic = "force-dynamic"`
// (lúc build image không có BFF).

/** Metadata của trang chính sách: tiêu đề và mô tả của bài; chưa có bài hoặc API lỗi thì dùng `title`. */
export async function policyMetadata(slug: string, title: string): Promise<Metadata> {
    const result = await loadArticle(slug, "POLICY");
    if (result.status !== "found") return { title };
    const { article } = result;
    return {
        title: article.title,
        description: article.metaDescription || article.summary || undefined,
    };
}

/** "Hotline … hoặc email … trong khung giờ …" từ phần có dữ liệu; không có gì thì null (ẩn mục). */
const buildContactText = (shop?: ShopInfo): string | null => {
    if (!shop) return null;
    const channels = [
        shop.hotline ? `Hotline ${shop.hotline}` : "",
        shop.email ? `email ${shop.email}` : "",
    ].filter(Boolean);
    if (!channels.length) return null;
    const hours = shop.openingHours ? ` (giờ làm việc: ${shop.openingHours})` : "";
    const joined = channels.join(" hoặc ");
    return `${joined[0].toUpperCase()}${joined.slice(1)}${hours}.`;
};

/**
 * Trang chính sách: bài POLICY theo `slug`; `title` là tiêu đề dùng khi chưa có bài, `emptyIcon` là icon của thông báo
 * khi chưa có bài hoặc API lỗi. Chỉ gọi trong server component.
 */
export default async function PolicyPage({
    slug,
    title: fallbackTitle,
    emptyIcon: EmptyIcon = FileText,
}: {
    slug: string;
    title: string;
    emptyIcon?: LucideIcon;
}) {
    const [result, shopInfo] = await Promise.all([loadArticle(slug, "POLICY"), fetchShopInfo()]);
    // API lỗi thì ẩn mục liên hệ, không hiện số cũ.
    const contactText = buildContactText(shopInfo?.shop);
    const article = result.status === "found" ? result.article : null;
    const title = article?.title || fallbackTitle;

    return (
        <div className="min-h-screen bg-[#FFF9FB] text-[#2B1B24]">
            <Header />
            <main className="mx-auto max-w-4xl px-4 py-8">
                <nav className="flex items-center gap-1 text-sm text-[#8A747D]">
                    <Link href="/">Trang chủ</Link>
                    <ChevronRight className="h-4 w-4" />
                    <span>{title}</span>
                </nav>

                <article className="mt-5 overflow-hidden rounded-[28px] border border-[#F4DEE6] bg-white shadow-[0_10px_28px_rgba(154,88,111,0.08)]">
                    <div className="p-5 md:p-8">
                        <h1 className="text-2xl font-bold leading-tight md:text-4xl">{title}</h1>
                        {article?.summary ? (
                            <p className="mt-4 text-base font-medium leading-7 text-[#6E5962]">
                                {article.summary}
                            </p>
                        ) : null}

                        {article ? (
                            <EditorialArticleBody article={article} listingLabel={fallbackTitle} />
                        ) : (
                            // Chưa có bài POLICY (hoặc API lỗi): thông báo trung tính, không hiện nội dung viết sẵn.
                            <div className="mt-6 flex items-start gap-3 rounded-2xl border border-[#F4DEE6] bg-[#FFF7FA] p-5 text-sm leading-6 text-[#6E5962]">
                                <EmptyIcon className="mt-0.5 h-5 w-5 shrink-0 text-[#B14063]" aria-hidden="true" />
                                <p>
                                    {result.status === "error"
                                        ? "Chưa tải được chính sách lúc này. Vui lòng thử lại sau."
                                        : "Chính sách đang được cập nhật."}
                                </p>
                            </div>
                        )}
                    </div>
                </article>

                {contactText ? (
                    <section className="mt-6 rounded-2xl border border-[#F4DEE6] bg-white p-5 shadow-[0_8px_20px_rgba(154,88,111,0.05)] md:p-6">
                        <div className="flex items-center gap-2">
                            <Headphones className="h-5 w-5 text-[#F27EA5]" aria-hidden="true" />
                            <h2 className="text-lg font-bold">Liên hệ hỗ trợ</h2>
                        </div>
                        <p className="mt-2 text-sm leading-6 text-[#7A6A70]">{contactText}</p>
                    </section>
                ) : null}
            </main>
            <Footer />
        </div>
    );
}
