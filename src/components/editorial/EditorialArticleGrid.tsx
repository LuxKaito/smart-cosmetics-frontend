"use client";

import { useState } from "react";
import { fetchPostPage, type PostType } from "../../services/contentService";
import type { EditorialArticle, EditorialArticlePage } from "../../types/content";
import EditorialCard from "./EditorialCard";

// Lưới "Danh sách bài viết": trang đầu do server component render sẵn, nút "Xem thêm" tải các trang sau ngay
// trên trình duyệt (GET /content/posts?page=...).
export default function EditorialArticleGrid({
    postType,
    initialPage,
    articleBaseHref,
}: {
    postType: PostType;
    initialPage: EditorialArticlePage;
    articleBaseHref: string;
}) {
    const [articles, setArticles] = useState<EditorialArticle[]>(initialPage.items);
    const [page, setPage] = useState(initialPage.pagination.page);
    const [pages, setPages] = useState(initialPage.pagination.pages);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const limit = initialPage.pagination.limit;

    const loadMore = async () => {
        setLoading(true);
        setError("");
        try {
            const next = await fetchPostPage(postType, page + 1, limit);
            // Có bài mới đăng giữa hai lần tải thì trang sau lặp lại bài cuối của trang trước: bỏ bài trùng slug.
            setArticles((current) => {
                const seen = new Set(current.map((article) => article.slug));
                return [
                    ...current,
                    ...next.items.filter((article) => !seen.has(article.slug)),
                ];
            });
            setPage(next.pagination.page);
            setPages(next.pagination.pages);
        } catch {
            setError("Không tải được thêm bài viết. Vui lòng thử lại.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {articles.map((article) => (
                    <div key={article.slug} id={article.slug} className="h-full">
                        <EditorialCard
                            article={article}
                            href={`${articleBaseHref}/${article.slug}`}
                        />
                    </div>
                ))}
            </div>
            {error ? (
                <p className="mt-4 text-center text-sm text-[#c25879]" role="alert">
                    {error}
                </p>
            ) : null}
            {page < pages ? (
                <div className="mx-auto mt-6 w-fit">
                    <button
                        type="button"
                        className="view-more-action"
                        disabled={loading}
                        onClick={() => void loadMore()}>
                        {loading ? "Đang tải..." : "Xem thêm"}
                    </button>
                </div>
            ) : null}
        </>
    );
}
