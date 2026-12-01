// Nội dung công khai (bài viết, banner) lấy từ BFF: GET /content/posts, /content/posts/:slug, /content/banners.
// Dùng được ở cả server component (trang bài viết) và trình duyệt (trang chủ, nút "Xem thêm").
// API là nguồn duy nhất: không có bài thì trả rỗng hoặc null (404), API lỗi thì ném ContentRequestError để trang
// hiện trạng thái lỗi; không thay bằng dữ liệu tĩnh trong src/data.
import { bannerDisplayStatus } from "../lib/content/bannerSlots";
import { API_PREFIX, SERVER_API_PREFIX, serverApiHeaders } from "../lib/config";
import type {
    AdminBannerPosition,
    EditorialArticle,
    EditorialArticlePage,
    PostContentFormat,
} from "../types/content";

export type PostType = "NEWS" | "REVIEW" | "POLICY";
/** BESTSELLER: ảnh bên trái mục "Top bán chạy"; HOT: thẻ "LuxBerry có gì HOT?" (liên kết là một danh mục). */
export type BannerPosition = AdminBannerPosition;

/** Tag Data Cache của Next cho mọi fetch banner / bài viết có cache phía server (`POST /api/revalidate/content`). */
export const CONTENT_CACHE_TAG = "content";

export interface ContentBanner {
    id: string;
    title: string;
    imageUrl: string;
    /** Ảnh cho điện thoại (màn ≤ 720px, ô BESTSELLER); chuỗi rỗng = dùng `imageUrl`. */
    mobileImageUrl: string;
    linkUrl: string;
    position: string;
    sortOrder: number;
    /** Ghi chú của banner HOT trong trang quản trị. */
    caption: string;
}

/** Lỗi khi gọi API nội dung; `status` là mã HTTP (không có khi mất kết nối hoặc hết thời gian chờ). */
export class ContentRequestError extends Error {
    status?: number;

    constructor(message: string, status?: number) {
        super(message);
        this.name = "ContentRequestError";
        this.status = status;
    }
}

export const POST_TYPE_LABELS: Record<PostType, string> = {
    NEWS: "Tin tức LuxBerry",
    REVIEW: "Review mỹ phẩm",
    POLICY: "Chính sách",
};

// Màu nền của thẻ bài khi bài không có ảnh bìa.
const ARTICLE_TONES: EditorialArticle["tone"][] = [
    "peach",
    "rose",
    "beige",
    "lavender",
];

const REQUEST_TIMEOUT_MS = 8000;

type RawRecord = Record<string, unknown>;

const isRecord = (value: unknown): value is RawRecord =>
    Boolean(value) && typeof value === "object" && !Array.isArray(value);

const text = (...values: unknown[]): string => {
    for (const value of values) {
        if (typeof value === "string" && value.trim()) return value.trim();
        if (typeof value === "number" && Number.isFinite(value)) {
            return String(value);
        }
    }
    return "";
};

const prefix = () =>
    typeof window === "undefined" ? SERVER_API_PREFIX : API_PREFIX;

async function getData(
    path: string,
    params: Record<string, string | number | undefined> = {},
    revalidate?: number,
): Promise<unknown> {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== "") query.set(key, String(value));
    });
    const suffix = query.toString() ? `?${query.toString()}` : "";
    let response: Response;
    try {
        response = await fetch(`${prefix()}${path}${suffix}`, {
            headers: { Accept: "application/json", ...serverApiHeaders() },
            ...(revalidate !== undefined
                ? { next: { revalidate, tags: [CONTENT_CACHE_TAG] } }
                : // Trang bài viết render động: admin gỡ hay sửa bài thì lần mở sau thấy ngay, không qua cache của Next.
                  { cache: "no-store" as const }),
            signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });
    } catch {
        throw new ContentRequestError("Không kết nối được máy chủ nội dung.");
    }
    if (!response.ok) {
        throw new ContentRequestError(
            `Máy chủ nội dung trả lỗi ${response.status}.`,
            response.status,
        );
    }
    const body: unknown = await response.json().catch(() => null);
    if (!isRecord(body) || body.success === false) {
        throw new ContentRequestError("Phản hồi của máy chủ nội dung không hợp lệ.");
    }
    return body.data;
}

const formatPublishedAt = (value: unknown): string => {
    const raw = text(value);
    if (!raw) return "";
    const date = new Date(raw);
    if (Number.isNaN(date.getTime())) return raw;
    return new Intl.DateTimeFormat("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        timeZone: "Asia/Ho_Chi_Minh",
    }).format(date);
};

const decodeEntities = (value: string) =>
    value
        .replace(/&nbsp;/g, " ")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'");

// Bài TEXT cũ được dựng bố cục từ văn bản thuần theo từng dòng. Nếu một bài TEXT lỡ chứa HTML thì đổi về văn bản
// (không chèn HTML thô vào trang) và lấy riêng các ảnh trong bài. Bài HTML không đi qua hàm này.
function toPlainContent(content: string): { content: string; images: string[] } {
    if (!/<[a-z][\s\S]*>/i.test(content)) return { content, images: [] };
    const images = Array.from(
        content.matchAll(/<img[^>]+src=["']([^"']+)["']/gi),
        (match) => match[1],
    );
    const plain = decodeEntities(
        content
            .replace(/<(script|style)[\s\S]*?<\/\1>/gi, "")
            .replace(/<li[^>]*>/gi, "• ")
            .replace(/<br\s*\/?>/gi, "\n")
            .replace(/<\/(p|div|h[1-6]|li|ul|ol|blockquote|tr)>/gi, "\n")
            .replace(/<[^>]+>/g, ""),
    )
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .join("\n");
    return { content: plain, images };
}

const readPostType = (raw: RawRecord): PostType | "" => {
    const value = text(raw.type).toUpperCase();
    return value === "NEWS" || value === "REVIEW" || value === "POLICY" ? value : "";
};

const readFormat = (raw: RawRecord): PostContentFormat =>
    text(raw.contentFormat).toUpperCase() === "HTML" ? "HTML" : "TEXT";

function toArticle(
    raw: unknown,
    index: number,
    fallbackType: PostType,
): EditorialArticle | null {
    if (!isRecord(raw)) return null;
    const slug = text(raw.slug);
    const title = text(raw.title);
    if (!slug || !title) return null;

    const contentFormat = readFormat(raw);
    const rawContent = text(raw.content);
    const body =
        contentFormat === "HTML"
            ? { content: rawContent, images: [] as string[] }
            : toPlainContent(rawContent);
    const detailImages = (Array.isArray(raw.detailImages) ? raw.detailImages : [])
        .map((item) => text(item))
        .filter(Boolean);

    return {
        slug,
        type: readPostType(raw) || fallbackType,
        title,
        summary: text(raw.excerpt),
        category: POST_TYPE_LABELS[readPostType(raw) || fallbackType],
        publishedAt: formatPublishedAt(raw.publishedAt ?? raw.createdAt),
        tone: ARTICLE_TONES[index % ARTICLE_TONES.length],
        imageUrl: text(raw.thumbnailUrl) || undefined,
        slogan: text(raw.slogan) || undefined,
        detailImages: detailImages.length ? detailImages : body.images,
        content: body.content || undefined,
        contentFormat,
        metaDescription: text(raw.metaDescription) || undefined,
    };
}

const readItems = (data: unknown): unknown[] => {
    if (Array.isArray(data)) return data;
    if (!isRecord(data)) return [];
    return Array.isArray(data.items) ? data.items : [];
};

const positiveInt = (value: unknown, fallback: number) => {
    const number = Number(value);
    return Number.isInteger(number) && number > 0 ? number : fallback;
};

/** Một trang bài viết đã xuất bản theo loại, mới nhất trước. API lỗi thì ném ContentRequestError. */
export async function fetchPostPage(
    type: PostType,
    page = 1,
    limit = 12,
): Promise<EditorialArticlePage> {
    const data = await getData("/content/posts", { page, limit, category: type });
    const offset = (page - 1) * limit;
    const items = readItems(data)
        .map((item, index) => toArticle(item, offset + index, type))
        .filter((item): item is EditorialArticle => Boolean(item));
    const raw = isRecord(data) && isRecord(data.pagination) ? data.pagination : {};
    const total = Number.isFinite(Number(raw.total)) ? Number(raw.total) : items.length;
    const pageLimit = positiveInt(raw.limit, limit);
    return {
        items,
        pagination: {
            page: positiveInt(raw.page, page),
            limit: pageLimit,
            total,
            pages: Math.max(1, positiveInt(raw.pages, Math.ceil(total / pageLimit))),
        },
    };
}

/**
 * Danh sách bài viết theo loại cho trang chủ. Rỗng thì trả mảng rỗng. Tham số `fallback` chỉ còn để
 * `HomePage.tsx` gọi theo cách cũ: chỉ dùng khi API lỗi; nơi gọi mới không truyền và tự hiện trạng thái lỗi.
 */
export async function fetchPostArticles(
    type: PostType,
    fallback?: EditorialArticle[],
    limit = 40,
): Promise<EditorialArticle[]> {
    try {
        return (await fetchPostPage(type, 1, limit)).items;
    } catch (error) {
        if (fallback) return fallback;
        throw error;
    }
}

/** Số bài ở "Góc làm đẹp" trang chủ (cũng là số bài ghim tối đa). */
export const HOME_EDITORIAL_LIMIT = 8;

/**
 * Bài ghim của "Góc làm đẹp" (`GET /content/posts?pinned=true`), theo `pinnedOrder`. Chỉ nhận bài có `pinnedOrder` là
 * số và không phải chính sách: BFF cũ bỏ qua `pinned` và trả bài mới nhất, khi đó danh sách rỗng.
 */
export async function fetchPinnedArticles(limit = HOME_EDITORIAL_LIMIT): Promise<EditorialArticle[]> {
    const data = await getData("/content/posts", { pinned: "true", limit });
    return readItems(data)
        .filter(isRecord)
        .filter((item) => typeof item.pinnedOrder === "number" && readPostType(item) !== "POLICY")
        .sort((a, b) => Number(a.pinnedOrder) - Number(b.pinnedOrder))
        .map((item, index) => toArticle(item, index, "REVIEW"))
        .filter((item): item is EditorialArticle => Boolean(item))
        .slice(0, limit);
}

/**
 * "Góc làm đẹp" trang chủ: bài ghim trước, rồi bài review mới nhất lấp cho đủ `limit`, không trùng. Bài ghim lỗi thì chỉ
 * còn bài mới nhất; cả hai lỗi thì ném lỗi (mục tự ẩn).
 */
export async function fetchHomeEditorialArticles(limit = HOME_EDITORIAL_LIMIT): Promise<EditorialArticle[]> {
    const [pinned, latest] = await Promise.allSettled([
        fetchPinnedArticles(limit),
        fetchPostPage("REVIEW", 1, limit),
    ]);
    if (pinned.status === "rejected" && latest.status === "rejected") throw latest.reason;
    const result = pinned.status === "fulfilled" ? [...pinned.value] : [];
    const seen = new Set(result.map((item) => item.slug));
    for (const item of latest.status === "fulfilled" ? latest.value.items : []) {
        if (result.length >= limit) break;
        if (seen.has(item.slug)) continue;
        seen.add(item.slug);
        result.push(item);
    }
    return result.slice(0, limit);
}

/**
 * Một bài đã xuất bản theo slug. Trả null khi không có bài (404) hoặc bài thuộc loại khác, để trang gọi notFound();
 * API lỗi thì ném ContentRequestError.
 */
export async function fetchPostArticle(
    slug: string,
    type: PostType,
): Promise<EditorialArticle | null> {
    let data: unknown;
    try {
        data = await getData(`/content/posts/${encodeURIComponent(slug)}`);
    } catch (error) {
        if (error instanceof ContentRequestError && error.status === 404) {
            return null;
        }
        throw error;
    }
    const raw = isRecord(data) && isRecord(data.post) ? data.post : null;
    if (!raw) return null;
    const rawType = readPostType(raw);
    if (rawType && rawType !== type) return null;
    return toArticle(raw, 0, type);
}

/**
 * Banner đang hiện (LIVE), đã sắp theo thứ tự; trả mảng rỗng khi API lỗi (vị trí đó không hiện banner).
 * BFF mới chỉ trả banner LIVE; vẫn lọc lại theo `displayStatus` / `startsAt` / `endsAt` nếu có (banner cũ không có hai
 * trường thời gian thì coi như không giới hạn).
 * `revalidate` (giây) chỉ dùng ở server component: cho phép giữ kết quả trong Data Cache của Next (tag `content`).
 */
export async function fetchBanners(
    position?: BannerPosition,
    revalidate?: number,
): Promise<ContentBanner[]> {
    try {
        const data = await getData("/content/banners", { position }, revalidate);
        return readItems(data)
            .filter(isRecord)
            .filter((item) => {
                // Trạng thái của backend là lúc trả lời; dữ liệu có thể đang nằm trong cache (60 giây server, 5 phút
                // React Query) nên kiểm lại khoảng giờ ở thời điểm dùng.
                const status = text(item.displayStatus).toUpperCase();
                if (status && status !== "LIVE") return false;
                return (
                    bannerDisplayStatus({
                        isActive: item.isActive !== false,
                        startsAt: text(item.startsAt) || null,
                        endsAt: text(item.endsAt) || null,
                    }) === "LIVE"
                );
            })
            .map((item, index) => ({
                id: text(item._id) || `banner-${index}`,
                title: text(item.title),
                imageUrl: text(item.imageUrl),
                mobileImageUrl: text(item.mobileImageUrl),
                linkUrl: text(item.linkUrl),
                position: text(item.position).toUpperCase(),
                sortOrder: Number(item.sortOrder ?? index) || 0,
                caption: text(item.caption),
            }))
            .filter((item) => item.imageUrl)
            .sort((a, b) => a.sortOrder - b.sortOrder);
    } catch {
        return [];
    }
}
