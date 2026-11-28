import { cache } from "react";
import type { Metadata } from "next";
import {
    fetchPostArticle,
    fetchPostPage,
    type PostType,
} from "../../services/contentService";
import type { EditorialArticle, EditorialArticlePage } from "../../types/content";

// Dữ liệu và metadata dùng chung cho bốn route bài viết (/tin-tuc-luxberry, /review-my-pham và trang chi tiết).
// `cache` của React gộp lời gọi của generateMetadata và của trang trong cùng một request thành một lần gọi API.

export const LISTING_PAGE_SIZE = 12;

/** Trang đầu của danh sách; null khi API lỗi (trang hiện thông báo lỗi, không dùng bài tĩnh). */
export const loadListingPage = cache(
    async (type: PostType): Promise<EditorialArticlePage | null> => {
        try {
            return await fetchPostPage(type, 1, LISTING_PAGE_SIZE);
        } catch {
            return null;
        }
    },
);

export type ArticleLoadResult =
    | { status: "found"; article: EditorialArticle }
    | { status: "not-found" }
    | { status: "error" };

export const loadArticle = cache(
    async (slug: string, type: PostType): Promise<ArticleLoadResult> => {
        try {
            const article = await fetchPostArticle(slug, type);
            return article ? { status: "found", article } : { status: "not-found" };
        } catch {
            return { status: "error" };
        }
    },
);

const MAX_DESCRIPTION_LENGTH = 300;

const shorten = (value: string) =>
    value.length > MAX_DESCRIPTION_LENGTH
        ? `${value.slice(0, MAX_DESCRIPTION_LENGTH - 1).trimEnd()}…`
        : value;

/** Metadata của trang chi tiết: tiêu đề bài, mô tả SEO (hoặc tóm tắt), ảnh bìa làm ảnh chia sẻ. */
export function articleMetadata(
    result: ArticleLoadResult,
    listingTitle: string,
): Metadata {
    if (result.status !== "found") {
        return {
            title: result.status === "not-found" ? "Không tìm thấy bài viết" : listingTitle,
            robots: { index: false },
        };
    }
    const { article } = result;
    const description = shorten(article.metaDescription || article.summary || "");
    return {
        title: article.title,
        description: description || undefined,
        openGraph: {
            type: "article",
            title: article.title,
            description: description || undefined,
            images: article.imageUrl ? [{ url: article.imageUrl, alt: article.title }] : undefined,
        },
    };
}

/** Metadata của trang danh sách; ảnh chia sẻ là ảnh bìa của bài mới nhất nếu có. */
export function listingMetadata(
    page: EditorialArticlePage | null,
    title: string,
    description: string,
): Metadata {
    const cover = page?.items.find((article) => article.imageUrl)?.imageUrl;
    return {
        title,
        description,
        openGraph: {
            type: "website",
            title,
            description,
            images: cover ? [{ url: cover, alt: title }] : undefined,
        },
    };
}
