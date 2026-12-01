import { apiRequest } from "../lib/apiClient";
import { bannerDisplayStatus, postDisplayStatus } from "../lib/content/bannerSlots";
import type {
    AdminBanner,
    AdminBannerPayload,
    AdminBannerPosition,
    AdminPost,
    AdminPostListResult,
    AdminPostPayload,
    AdminPostStatusFilter,
    AdminPostType,
    BannerDisplayStatus,
    BannerSlot,
    BannerSlotFallback,
    BannerSlotsResult,
    PostDisplayStatus,
} from "../types/content";
import { cleanQuery, normalizePagination } from "./adminShared";

export interface AdminPostQuery {
    page?: number;
    limit?: number;
    category?: AdminPostType;
    /** SCHEDULED: đã đăng nhưng chưa tới ngày đăng (BFF cũ không hiểu giá trị này). */
    status?: AdminPostStatusFilter;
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
    const status = text(raw.status).toUpperCase() === "PUBLISHED" ? "PUBLISHED" : "DRAFT";
    const publishedAt = text(raw.publishedAt) || null;
    const display = text(raw.displayStatus).toUpperCase() as PostDisplayStatus;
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
        status,
        publishedAt,
        pinnedOrder: typeof raw.pinnedOrder === "number" && Number.isFinite(raw.pinnedOrder) ? raw.pinnedOrder : null,
        displayStatus: POST_DISPLAY_STATUSES.includes(display) ? display : postDisplayStatus({ status, publishedAt }),
        createdAt: text(raw.createdAt) || undefined,
        updatedAt: text(raw.updatedAt) || undefined,
    };
};

const POST_DISPLAY_STATUSES: PostDisplayStatus[] = ["DRAFT", "SCHEDULED", "PUBLISHED"];
/** Thứ tự các ô trên trang chủ (khớp `BANNER_SLOTS` của catalog). */
export const BANNER_POSITIONS: AdminBannerPosition[] = ["HERO", "PROMO", "HOT", "BESTSELLER", "BRAND"];
const BANNER_DISPLAY_STATUSES: BannerDisplayStatus[] = ["LIVE", "SCHEDULED", "EXPIRED", "DISABLED"];
const SLOT_FALLBACKS: BannerSlotFallback[] = ["AUTO", "HIDDEN", "KEEP"];

const normalizeBanner = (raw: unknown): AdminBanner | null => {
    if (!isRecord(raw)) return null;
    const id = text(raw._id);
    if (!id) return null;
    const position = text(raw.position).toUpperCase() as AdminBannerPosition;
    const isActive = raw.isActive !== false;
    // Banner cũ chưa có hai trường thời gian: null = không giới hạn, đang bật thì LIVE.
    const startsAt = text(raw.startsAt) || null;
    const endsAt = text(raw.endsAt) || null;
    const display = text(raw.displayStatus).toUpperCase() as BannerDisplayStatus;
    return {
        _id: id,
        title: text(raw.title),
        imageUrl: text(raw.imageUrl),
        publicId: text(raw.publicId) || null,
        mobileImageUrl: text(raw.mobileImageUrl) || null,
        linkUrl: text(raw.linkUrl),
        position: BANNER_POSITIONS.includes(position) ? position : "HERO",
        sortOrder: Number(raw.sortOrder ?? 0) || 0,
        isActive,
        startsAt,
        endsAt,
        caption: text(raw.caption) || null,
        displayStatus: BANNER_DISPLAY_STATUSES.includes(display)
            ? display
            : bannerDisplayStatus({ isActive, startsAt, endsAt }),
        createdAt: text(raw.createdAt) || undefined,
        updatedAt: text(raw.updatedAt) || undefined,
    };
};

const positiveNumber = (value: unknown, fallback: number) => {
    const number = Number(value);
    return Number.isFinite(number) && number > 0 ? number : fallback;
};

const normalizeSlot = (raw: unknown): BannerSlot | null => {
    if (!isRecord(raw)) return null;
    const position = text(raw.position).toUpperCase() as AdminBannerPosition;
    if (!BANNER_POSITIONS.includes(position)) return null;
    const size = isRecord(raw.recommendedSize) ? raw.recommendedSize : {};
    const fallback = text(raw.fallback).toUpperCase() as BannerSlotFallback;
    const mobile = isRecord(raw.mobileImage) ? raw.mobileImage : null;
    const mobileSize = mobile && isRecord(mobile.recommendedSize) ? mobile.recommendedSize : {};
    return {
        position,
        label: text(raw.label) || position,
        limit: Math.max(1, Math.trunc(positiveNumber(raw.limit, 1))),
        aspectRatio: positiveNumber(raw.aspectRatio, 1),
        recommendedSize: {
            width: Math.round(positiveNumber(size.width, 0)),
            height: Math.round(positiveNumber(size.height, 0)),
        },
        fallback: SLOT_FALLBACKS.includes(fallback) ? fallback : "HIDDEN",
        requiresCollectionLink: raw.requiresCollectionLink === true,
        requiresTabLink: raw.requiresTabLink === true,
        mobileImage: mobile
            ? {
                  aspectRatio: positiveNumber(mobile.aspectRatio, 1),
                  recommendedSize: {
                      width: Math.round(positiveNumber(mobileSize.width, 0)),
                      height: Math.round(positiveNumber(mobileSize.height, 0)),
                  },
              }
            : null,
        liveCount: Math.max(0, Math.trunc(Number(raw.liveCount) || 0)),
        scheduledCount: Math.max(0, Math.trunc(Number(raw.scheduledCount) || 0)),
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
    /** Số bài khớp bộ lọc (một dòng, chỉ đọc `pagination.total`), cho số đếm trên tab trạng thái. */
    async countPosts(query: Omit<AdminPostQuery, "page" | "limit"> = {}): Promise<number> {
        return (await adminContentService.listPosts({ ...query, limit: 1 })).pagination.total;
    },
    /**
     * Bài đang ghim ở "Góc làm đẹp", theo `pinnedOrder` (`GET /admin/content/posts?pinned=true`). BFF cũ bỏ qua
     * `pinned`: không bài nào có `pinnedOrder` nên danh sách rỗng.
     */
    async listPinnedPosts(): Promise<AdminPost[]> {
        const data = await apiRequest<unknown>({
            url: "/admin/content/posts",
            params: { pinned: true, limit: 8 },
        });
        return readItems(data, "posts")
            .map(normalizePost)
            .filter((item): item is AdminPost => Boolean(item) && item?.pinnedOrder !== null && item?.type !== "POLICY")
            .sort((a, b) => (a.pinnedOrder ?? 0) - (b.pinnedOrder ?? 0));
    },
    /** Ghim đúng các bài `ids` theo thứ tự này (≤ 8, bài đã đăng, không phải chính sách); bài khác bị bỏ ghim. */
    async setPostPins(ids: string[]): Promise<AdminPost[]> {
        const data = await apiRequest<unknown>({
            url: "/admin/content/posts/pins",
            method: "PUT",
            data: { ids },
        });
        return readItems(data, "posts")
            .map(normalizePost)
            .filter((item): item is AdminPost => Boolean(item));
    },
    /** Các ô banner của trang chủ theo thứ tự trên trang, kèm số đang hiện / lên lịch và số bài đang ghim. */
    async listSlots(): Promise<BannerSlotsResult> {
        const data = await apiRequest<unknown>({ url: "/admin/content/slots" });
        const pins = isRecord(data) && isRecord(data.postPins) ? data.postPins : {};
        return {
            items: readItems(data, "slots")
                .map(normalizeSlot)
                .filter((item): item is BannerSlot => Boolean(item)),
            postPins: {
                limit: Math.trunc(positiveNumber(pins.limit, 8)),
                count: Math.max(0, Math.trunc(Number(pins.count) || 0)),
            },
        };
    },
    /** Đổi thứ tự trong một ô: `ids` phải là đủ mọi banner của ô (kể cả banner tắt / hết hạn). */
    async reorderBanners(position: AdminBannerPosition, ids: string[]): Promise<AdminBanner[]> {
        const data = await apiRequest<unknown>({
            url: "/admin/content/banners/reorder",
            method: "PUT",
            data: { position, ids },
        });
        return readItems(data, "banners")
            .map(normalizeBanner)
            .filter((item): item is AdminBanner => Boolean(item));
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
                    BANNER_POSITIONS.indexOf(a.position) - BANNER_POSITIONS.indexOf(b.position) ||
                    a.sortOrder - b.sortOrder ||
                    (a.createdAt ?? "").localeCompare(b.createdAt ?? ""),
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
