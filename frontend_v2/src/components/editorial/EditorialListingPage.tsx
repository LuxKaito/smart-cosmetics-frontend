import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { PostType } from "../../services/contentService";
import type { EditorialArticlePage } from "../../types/content";
import Footer from "../layout/Footer";
import Header from "../layout/Header";
import EditorialArticleGrid from "./EditorialArticleGrid";
import EditorialCard from "./EditorialCard";

// Trang danh sách bài viết. `initialPage` là trang đầu lấy từ API; null nghĩa là API lỗi: trang hiện thông báo lỗi
// rõ ràng, không thay bằng bài viết tĩnh.
export default function EditorialListingPage({
    title,
    description,
    featuredTitle,
    postType,
    initialPage,
    articleBaseHref,
}: {
    title: string;
    description: string;
    featuredTitle: string;
    postType: PostType;
    initialPage: EditorialArticlePage | null;
    articleBaseHref: string;
}) {
    const articles = initialPage?.items ?? [];

    return (
        <div className="min-h-screen bg-[#FFF9FB] text-[#2B1B24]">
            <Header />
            <main className="mx-auto max-w-6xl px-4 py-8">
                <nav className="flex items-center gap-1 text-sm text-[#8A747D]">
                    <Link href="/" className="hover:text-[#B14063]">
                        Trang chủ
                    </Link>
                    <ChevronRight className="h-4 w-4" />
                    <span>{title}</span>
                </nav>

                <header className="mt-5 rounded-[28px] border border-[#F4DEE6] bg-white p-6 shadow-[0_10px_28px_rgba(154,88,111,0.08)] md:p-8">
                    <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#B14063]">
                        Góc làm đẹp LuxBerry
                    </p>
                    <h1 className="mt-2 text-3xl font-bold md:text-4xl">{title}</h1>
                    <p className="mt-3 max-w-3xl text-sm leading-7 text-[#7A6A70]">
                        {description}
                    </p>
                </header>

                {!initialPage ? (
                    <p
                        className="mt-8 rounded-2xl border border-[#FFD4E1] bg-white p-6 text-center text-sm text-[#c25879]"
                        role="alert">
                        Không tải được bài viết lúc này. Vui lòng tải lại trang sau ít phút.
                    </p>
                ) : articles.length === 0 ? (
                    <p className="mt-8 rounded-2xl border border-[#F4DEE6] bg-white p-6 text-center text-sm text-[#7A6A70]">
                        Chưa có bài viết nào. LuxBerry sẽ sớm cập nhật nội dung mới.
                    </p>
                ) : (
                    <>
                        <section className="mt-8">
                            <h2 className="text-2xl font-bold">{featuredTitle}</h2>
                            <div className="mt-4 grid gap-4 md:grid-cols-3">
                                {articles.slice(0, 3).map((article) => (
                                    <EditorialCard
                                        key={article.slug}
                                        article={article}
                                        href={`${articleBaseHref}/${article.slug}`}
                                    />
                                ))}
                            </div>
                        </section>

                        <section id="danh-sach-bai-viet" className="mt-10">
                            <div>
                                <h2 className="text-2xl font-bold">
                                    Danh sách bài viết
                                </h2>
                                <p className="mt-1 text-sm text-[#7A6A70]">
                                    Nội dung chọn lọc và cập nhật từ LuxBerry.
                                </p>
                            </div>
                            <EditorialArticleGrid
                                postType={postType}
                                initialPage={initialPage}
                                articleBaseHref={articleBaseHref}
                            />
                        </section>
                    </>
                )}
            </main>
            <Footer />
        </div>
    );
}
