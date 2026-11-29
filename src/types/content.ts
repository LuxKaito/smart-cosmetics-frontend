import type { Pagination } from "./api";

// POLICY: trang chính sách (đổi trả…), đọc theo slug, ví dụ slug chinh-sach-doi-tra (trang /policies/returns).
export type AdminPostType = "NEWS" | "REVIEW" | "POLICY";
export type AdminPostStatus = "DRAFT" | "PUBLISHED";
// BESTSELLER: ảnh bên trái mục "Top bán chạy" của trang chủ.
export type AdminBannerPosition = "HERO" | "BRAND" | "PROMO" | "BESTSELLER";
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
    linkUrl: string;
    position: AdminBannerPosition;
    sortOrder: number;
    isActive: boolean;
    createdAt?: string;
    updatedAt?: string;
}

export interface AdminBannerPayload {
    title?: string;
    imageUrl: string;
    publicId?: string | null;
    linkUrl?: string;
    position: AdminBannerPosition;
    sortOrder: number;
    isActive: boolean;
}

// Bài viết đã đổi sang dạng mà các component editorial hiển thị (thẻ bài, trang chi tiết).
export interface EditorialArticle {
    slug: string;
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
