import type { Pagination } from "./api";

// POLICY: trang chính sách, đọc theo slug: chinh-sach-doi-tra (trang /policies/returns), chinh-sach-bao-mat (/policies/privacy).
export type AdminPostType = "NEWS" | "REVIEW" | "POLICY";
export type AdminPostStatus = "DRAFT" | "PUBLISHED";
// Trạng thái tính ra của bài: SCHEDULED = status PUBLISHED nhưng `publishedAt` còn ở tương lai (khách chưa thấy).
export type PostDisplayStatus = "DRAFT" | "SCHEDULED" | "PUBLISHED";
// Bộ lọc trạng thái của GET /admin/content/posts (SCHEDULED: PUBLISHED + publishedAt > now).
export type AdminPostStatusFilter = PostDisplayStatus;
// Ô banner của trang chủ (backend `BANNER_SLOTS`). BESTSELLER: ảnh bên trái mục "Top bán chạy"; HOT: thẻ của
// "LuxBerry có gì HOT?" (liên kết bắt buộc là một danh mục).
export type AdminBannerPosition = "HERO" | "PROMO" | "HOT" | "BESTSELLER" | "BRAND";
// Trạng thái tính ra của banner (không lưu): tắt · chưa tới giờ · đã hết giờ · đang hiện.
export type BannerDisplayStatus = "LIVE" | "SCHEDULED" | "EXPIRED" | "DISABLED";
// Ô trống thì trang chủ: lấy tự động · ẩn · giữ cách hiện nay.
export type BannerSlotFallback = "AUTO" | "HIDDEN" | "KEEP";

/** Một ô banner của trang chủ (GET /admin/content/slots), theo thứ tự trên trang. */
export interface BannerSlot {
    position: AdminBannerPosition;
    label: string;
    /** Số banner hiện cùng lúc tối đa. */
    limit: number;
    /** Rộng / cao, ví dụ 2/5 = 0.4. */
    aspectRatio: number;
    recommendedSize: { width: number; height: number };
    fallback: BannerSlotFallback;
    /** Ô HOT: liên kết là danh mục `/collections/{slug}` hoặc thương hiệu `/collections/all?brands=…` có thật. */
    requiresCollectionLink: boolean;
    /** Ô BESTSELLER: liên kết là tab `/collections/{slug}?sort=-soldCount`, mỗi tab một ảnh hiện cùng lúc. */
    requiresTabLink: boolean;
    /** Ảnh cho điện thoại (không bắt buộc) của ô; null = ô không dùng. */
    mobileImage: { aspectRatio: number; recommendedSize: { width: number; height: number } } | null;
    /** Đang hiện lúc này. */
    liveCount: number;
    /** Đang bật nhưng chưa tới giờ. */
    scheduledCount: number;
}

export interface BannerSlotsResult {
    items: BannerSlot[];
    /** Bài ghim ở "Góc làm đẹp": tối đa `limit` (8), đang ghim `count`. */
    postPins: { limit: number; count: number };
}
// TEXT: văn bản thuần của bài cũ (trang chi tiết dựng bố cục theo dòng); HTML: bài soạn bằng trình soạn,
// catalog đã lọc khi ghi và trang chi tiết lọc lại khi hiển thị.
export type PostContentFormat = "TEXT" | "HTML";

// Dòng của danh sách quản trị: API danh sách không trả `content` (form sửa gọi getPost).
export interface AdminPost {
    _id: string;
    type: AdminPostType;
    title: string;
    slug: string;
    excerpt: string;
    content?: string;
    contentFormat: PostContentFormat;
    thumbnailUrl: string;
    slogan: string;
    metaDescription: string;
    status: AdminPostStatus;
    publishedAt?: string | null;
    /** Thứ tự ghim ở "Góc làm đẹp" (0 trước); null = không ghim. */
    pinnedOrder: number | null;
    /** Backend trả; API cũ không có thì tính từ `status` + `publishedAt` (xem `postDisplayStatus`). */
    displayStatus: PostDisplayStatus;
    createdAt?: string;
    updatedAt?: string;
}

// Thân của POST/PUT /admin/content/posts. `null` hoặc chuỗi rỗng xoá trường tuỳ chọn; thiếu trường (khi sửa) thì giữ.
export interface AdminPostPayload {
    type: AdminPostType;
    title: string;
    slug?: string;
    excerpt?: string | null;
    content: string;
    contentFormat?: PostContentFormat;
    thumbnailUrl?: string | null;
    slogan?: string | null;
    metaDescription?: string | null;
    status: AdminPostStatus;
    /** ISO 8601; ở tương lai cùng status PUBLISHED = lên lịch đăng. Bỏ trống thì backend lấy lúc xuất bản. */
    publishedAt?: string;
}

export interface AdminPostListResult {
    items: AdminPost[];
    pagination: Pagination;
}

export interface AdminBanner {
    _id: string;
    title: string;
    imageUrl: string;
    publicId?: string | null;
    /** Ảnh cho điện thoại (ô BESTSELLER); null = dùng `imageUrl`. */
    mobileImageUrl: string | null;
    linkUrl: string;
    position: AdminBannerPosition;
    sortOrder: number;
    isActive: boolean;
    /** ISO 8601; null = không giới hạn (banner cũ không có hai trường này). */
    startsAt: string | null;
    endsAt: string | null;
    /** Dòng chữ nhỏ trên thẻ HOT. */
    caption: string | null;
    /** Backend trả; API cũ không có thì tính bằng `bannerDisplayStatus`. */
    displayStatus: BannerDisplayStatus;
    createdAt?: string;
    updatedAt?: string;
}

export interface AdminBannerPayload {
    /** Bắt buộc khi tạo (làm mô tả ảnh `alt`). */
    title: string;
    imageUrl: string;
    publicId?: string | null;
    mobileImageUrl?: string | null;
    linkUrl?: string;
    position: AdminBannerPosition;
    sortOrder?: number;
    isActive: boolean;
    startsAt?: string | null;
    endsAt?: string | null;
    caption?: string | null;
}

// Bài viết đã đổi sang dạng mà các component editorial hiển thị (thẻ bài, trang chi tiết).
export interface EditorialArticle {
    slug: string;
    /** Loại bài (NEWS → /news, REVIEW → /reviews); thẻ ở trang chủ trộn bài ghim nhiều loại nên cần biết. */
    type?: AdminPostType;
    title: string;
    summary: string;
    category: string;
    publishedAt: string;
    tone: "rose" | "beige" | "peach" | "lavender";
    imageUrl?: string;
    slogan?: string;
    detailImages?: string[];
    content?: string;
    contentFormat?: PostContentFormat;
    metaDescription?: string;
}

export interface EditorialArticlePage {
    items: EditorialArticle[];
    pagination: Pagination;
}

export interface UploadedMedia {
    url: string;
    publicId: string;
}

// Khoản tiền SePay báo về (bảng bank_transfers của dịch vụ order).
export type UnmatchedTransferStatus =
    | "UNMATCHED"
    | "MATCHED"
    | "IGNORED"
    | "RESOLVED";

// Bộ lọc của GET /admin/payments/unmatched: NEEDS_REVIEW (mặc định) = khoản chưa khớp và khoản thừa tiền chưa
// hoàn; AWAITING_BALANCE = khoản chuyển thiếu của đơn còn chờ khách chuyển nốt (không phải việc của quản trị viên).
export type UnmatchedTransferFilter =
    | "NEEDS_REVIEW"
    | "AWAITING_BALANCE"
    | UnmatchedTransferStatus
    | "ALL";

export type UnmatchedResolveAction = "MATCH" | "IGNORE" | "REFUNDED";

export interface UnmatchedTransfer {
    _id: string;
    sepayId?: string;
    gateway?: string;
    accountNumber?: string;
    content?: string;
    code?: string;
    transferAmount: number;
    referenceCode?: string;
    transactionDate?: string;
    status: string;
    // Mã lý do (ORDER_NOT_FOUND, UNDERPAID, OVERPAID…) và câu tiếng Việt tương ứng do backend trả; khoản thiếu / thừa
    // có nhãn suy từ trạng thái đơn lúc đọc ("Chờ khách chuyển nốt", "Đã hoàn tiền ở đơn"...).
    issue?: string;
    issueLabel?: string;
    // Phần chuyển thừa cần hoàn tay.
    excessAmount?: number;
    // Đơn đã gắn (DH…), trạng thái hiện tại và cờ "cần hoàn tiền" của đơn đó.
    orderCode?: string;
    orderStatus?: string;
    orderRefundRequired?: boolean;
    // Backend quyết định thao tác: nút "Xử lý" bật theo `canResolve`, chỉ hiện các thao tác trong `actions`.
    canResolve: boolean;
    actions: UnmatchedResolveAction[];
    // Khoản được hoàn bằng nút "Đã hoàn tiền" ở chi tiết đơn `orderCode`: hiện "Mở đơn" thay cho "Xử lý".
    refundAtOrder: boolean;
    resolvedBy?: string;
    resolvedNote?: string;
    resolvedAt?: string;
    createdAt?: string;
}

export interface UnmatchedTransferListResult {
    items: UnmatchedTransfer[];
    pagination: Pagination;
}

export interface UnmatchedResolvePayload {
    action: UnmatchedResolveAction;
    orderCode?: string;
    note?: string;
}
