import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Headphones, RefreshCcw } from "lucide-react";
import Footer from "../../../components/layout/Footer";
import Header from "../../../components/layout/Header";
import { EditorialArticleBody } from "../../../components/editorial/EditorialDetailPage";
import { loadArticle } from "../../../components/editorial/editorialPages";
import { fetchShopInfo } from "../../../services/shopService";
import type { ShopInfo } from "../../../types/settings";

// Nội dung chính sách là bài viết loại POLICY (admin soạn ở trang Nội dung), đọc lúc chạy: admin sửa bài thì lần mở sau
// thấy ngay. Mục "Liên hệ hỗ trợ" lấy hotline, email, giờ mở cửa từ GET /shop. Lúc build image không có BFF.
export const dynamic = "force-dynamic";

const POLICY_SLUG = "chinh-sach-doi-tra";
const PAGE_TITLE = "Chính sách đổi trả";

export async function generateMetadata(): Promise<Metadata> {
    const result = await loadArticle(POLICY_SLUG, "POLICY");
    if (result.status !== "found") return { title: PAGE_TITLE };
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

export default async function ReturnPolicyPage() {
    const [result, shopInfo] = await Promise.all([
        loadArticle(POLICY_SLUG, "POLICY"),
        fetchShopInfo(),
    ]);
    // API lỗi thì ẩn mục liên hệ, không hiện số cũ.
    const contactText = buildContactText(shopInfo?.shop);
    const article = result.status === "found" ? result.article : null;
    const title = article?.title || PAGE_TITLE;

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
                            <EditorialArticleBody article={article} listingLabel={PAGE_TITLE} />
                        ) : (
                            // Chưa có bài POLICY (hoặc API lỗi): thông báo trung tính, không hiện nội dung viết sẵn.
                            <div className="mt-6 flex items-start gap-3 rounded-2xl border border-[#F4DEE6] bg-[#FFF7FA] p-5 text-sm leading-6 text-[#6E5962]">
                                <RefreshCcw className="mt-0.5 h-5 w-5 shrink-0 text-[#B14063]" aria-hidden="true" />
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
