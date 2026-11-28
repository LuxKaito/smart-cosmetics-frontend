import { apiRequest } from "../lib/apiClient";
import type {
    AdminBanner,
    AdminBannerPayload,
    AdminBannerPosition,
    AdminPost,
    AdminPostListResult,
    AdminPostPayload,
    AdminPostStatus,
    AdminPostType,
} from "../types/content";
import { cleanQuery, normalizePagination } from "./adminShared";

export interface AdminPostQuery {
    page?: number;
    limit?: number;
    category?: AdminPostType;
    status?: AdminPostStatus;
    // Tìm trong tiêu đề, không phân biệt dấu (backend lo phần bỏ dấu).
    search?: string;
}

type RawRecord = Record<string, unknown>;

const isRecord = (value: unknown): value is RawRecord =>
    Boolean(value) && typeof value === "object" && !Array.isArray(value);

const text = (...values: unknown[]): string => {
    for (const value of values) {
        if (typeof value === "string" && value) return value;
        if (typeof value === "number" && Number.isFinite(value)) {
            return String(value);
        }
    }
    return "";
};

const readItems = (data: unknown, key: string): unknown[] => {
    if (Array.isArray(data)) return data;
    if (!isRecord(data)) return [];
    const list = [data.items, data[key]].find(Array.isArray);
    return (list as unknown[] | undefined) || [];
};

// Bài viết, banner từ BFF (PostResponseDto, BannerResponseDto: tên trường camelCase).
const normalizePost = (raw: unknown): AdminPost | null => {
    if (!isRecord(raw)) return null;
    const id = text(raw._id);
    if (!id) return null;
    const type = text(raw.type).toUpperCase();
    const status = text(raw.status).toUpperCase();
    return {
        _id: id,
        type: type === "REVIEW" || type === "POLICY" ? type : "NEWS",
        title: text(raw.title),
        slug: text(raw.slug),
        excerpt: text(raw.excerpt, raw.summary),
        // API danh sách không trả nội dung; chỉ getPost (chi tiết theo id) có trường này.
        content: typeof raw.content === "string" ? raw.content : undefined,
        contentFormat: text(raw.contentFormat).toUpperCase() === "HTML" ? "HTML" : "TEXT",
        thumbnailUrl: text(raw.thumbnailUrl),
        slogan: text(raw.slogan),
        metaDescription: text(raw.metaDescription),
        status: status === "PUBLISHED" ? "PUBLISHED" : "DRAFT",
        publishedAt: text(raw.publishedAt) || null,
        createdAt: text(raw.createdAt) || undefined,
        updatedAt: text(raw.updatedAt) || undefined,
    };
};

const BANNER_POSITIONS: AdminBannerPosition[] = ["HERO", "BRAND", "PROMO", "BESTSELLER"];

const normalizeBanner = (raw: unknown): AdminBanner | null => {
    if (!isRecord(raw)) return null;
    const id = text(raw._id);
    if (!id) return null;
    const position = text(raw.position).toUpperCase() as AdminBannerPosition;
    return {
        _id: id,
        title: text(raw.title),
        imageUrl: text(raw.imageUrl),
        publicId: text(raw.publicId) || null,
        linkUrl: text(raw.linkUrl),
        position: BANNER_POSITIONS.includes(position) ? position : "HERO",
        sortOrder: Number(raw.sortOrder ?? 0) || 0,
        isActive: raw.isActive !== false,
        createdAt: text(raw.createdAt) || undefined,
        updatedAt: text(raw.updatedAt) || undefined,
    };
};

export const adminContentService = {
    async listPosts(query: AdminPostQuery = {}): Promise<AdminPostListResult> {
        const data = await apiRequest<unknown>({
            url: "/admin/content/posts",
            params: cleanQuery(query),
        });
        const items = readItems(data, "posts")
            .map(normalizePost)
            .filter((item): item is AdminPost => Boolean(item));
        const pagination = isRecord(data) && isRecord(data.pagination)
            ? data.pagination
            : undefined;
        return {
            items,
            pagination: normalizePagination(
                pagination || { total: items.length },
            ),
        };
    },
    /** Một bài (mọi trạng thái) kèm đủ nội dung, để nạp vào form sửa: GET /admin/content/posts/:id. */
    async getPost(postId: string): Promise<AdminPost> {
        const data = await apiRequest<unknown>({
            url: `/admin/content/posts/${encodeURIComponent(postId)}`,
        });
        const post = normalizePost(isRecord(data) ? data.post : null);
        if (!post) throw new Error("Không đọc được bài viết.");
        return post;
    },
    createPost(payload: AdminPostPayload) {
        return apiRequest<unknown>({
            url: "/admin/content/posts",
            method: "POST",
            data: payload,
        });
    },
    updatePost(postId: string, payload: Partial<AdminPostPayload>) {
        return apiRequest<unknown>({
            url: `/admin/content/posts/${encodeURIComponent(postId)}`,
            method: "PUT",
            data: payload,
        });
    },
    removePost(postId: string) {
        return apiRequest<unknown>({
            url: `/admin/content/posts/${encodeURIComponent(postId)}`,
            method: "DELETE",
        });
    },
    async listBanners(): Promise<AdminBanner[]> {
        const data = await apiRequest<unknown>({
            url: "/admin/content/banners",
        });
        return readItems(data, "banners")
            .map(normalizeBanner)
            .filter((item): item is AdminBanner => Boolean(item))
            .sort(
                (a, b) =>
                    a.position.localeCompare(b.position) ||
                    a.sortOrder - b.sortOrder,
            );
    },
    createBanner(payload: AdminBannerPayload) {
        return apiRequest<unknown>({
            url: "/admin/content/banners",
            method: "POST",
            data: payload,
        });
    },
    updateBanner(bannerId: string, payload: Partial<AdminBannerPayload>) {
        return apiRequest<unknown>({
            url: `/admin/content/banners/${encodeURIComponent(bannerId)}`,
            method: "PUT",
            data: payload,
        });
    },
    removeBanner(bannerId: string) {
        return apiRequest<unknown>({
            url: `/admin/content/banners/${encodeURIComponent(bannerId)}`,
            method: "DELETE",
        });
    },
};
