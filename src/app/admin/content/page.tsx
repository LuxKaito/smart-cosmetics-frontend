"use client";

import { useCallback, useEffect, useState } from "react";
import { Edit3, ExternalLink, Plus, Search, Trash2 } from "lucide-react";
import AdminFilterBar from "../../../components/admin/AdminFilterBar";
import AdminPagination from "../../../components/admin/AdminPagination";
import ConfirmDialog from "../../../components/admin/ConfirmDialog";
import ContentBannerForm, {
    BANNER_POSITION_LABELS,
} from "../../../components/admin/ContentBannerForm";
import ContentPostForm from "../../../components/admin/ContentPostForm";
import StatusBadge from "../../../components/admin/StatusBadge";
import {
    adminContentService,
    type AdminPostQuery,
} from "../../../services/adminContentService";
import type { Pagination } from "../../../types/api";
import type {
    AdminBanner,
    AdminBannerPayload,
    AdminPost,
    AdminPostPayload,
    AdminPostStatus,
    AdminPostType,
} from "../../../types/content";

const emptyPagination: Pagination = { page: 1, limit: 10, total: 0, pages: 1 };

type ContentTab = "posts" | "banners";
type DeleteTarget =
    | { kind: "post"; item: AdminPost }
    | { kind: "banner"; item: AdminBanner };

const formatDate = (value?: string | null) => {
    if (!value) return "--";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "--" : date.toLocaleDateString("vi-VN");
};

// Đường dẫn công khai của bài đã xuất bản (route theo loại bài). Bài chính sách đọc theo slug ở trang riêng
// (slug chinh-sach-doi-tra → /policies/returns): slug nào chưa có trang thì không hiện "Xem trên trang".
const POLICY_ROUTES = new Map([["chinh-sach-doi-tra", "/policies/returns"]]);
const publicPostHref = (post: AdminPost): string | null => {
    if (post.type === "POLICY") return POLICY_ROUTES.get(post.slug) ?? null;
    return `${post.type === "REVIEW" ? "/reviews" : "/news"}/${post.slug}`;
};

const POST_TYPE_BADGE: Record<AdminPostType, { tone: "purple" | "pink" | "blue"; label: string }> = {
    NEWS: { tone: "pink", label: "Tin tức" },
    REVIEW: { tone: "purple", label: "Review mỹ phẩm" },
    POLICY: { tone: "blue", label: "Chính sách" },
};

const messageOf = (error: unknown, fallback: string) =>
    error instanceof Error ? error.message : fallback;

export default function AdminContentPage() {
    const [tab, setTab] = useState<ContentTab>("posts");
    const [error, setError] = useState("");

    const [posts, setPosts] = useState<AdminPost[]>([]);
    const [pagination, setPagination] = useState<Pagination>(emptyPagination);
    const [query, setQuery] = useState<AdminPostQuery>({ page: 1, limit: 10 });
    const [typeFilter, setTypeFilter] = useState<AdminPostType | "all">("all");
    const [statusFilter, setStatusFilter] = useState<AdminPostStatus | "all">("all");
    const [searchText, setSearchText] = useState("");
    const [postsLoading, setPostsLoading] = useState(true);
    const [postFormOpen, setPostFormOpen] = useState(false);
    const [selectedPost, setSelectedPost] = useState<AdminPost | null>(null);

    const [banners, setBanners] = useState<AdminBanner[]>([]);
    const [bannersLoading, setBannersLoading] = useState(false);
    const [bannersLoaded, setBannersLoaded] = useState(false);
    const [bannerFormOpen, setBannerFormOpen] = useState(false);
    const [selectedBanner, setSelectedBanner] = useState<AdminBanner | null>(null);

    const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
    const [deleting, setDeleting] = useState(false);

    const loadPosts = useCallback(async () => {
        try {
            setPostsLoading(true);
            setError("");
            const response = await adminContentService.listPosts(query);
            setPosts(response.items);
            setPagination(response.pagination);
        } catch (requestError) {
            setPosts([]);
            setError(messageOf(requestError, "Không tải được bài viết."));
        } finally {
            setPostsLoading(false);
        }
    }, [query]);

    const loadBanners = useCallback(async () => {
        try {
            setBannersLoading(true);
            setError("");
            setBanners(await adminContentService.listBanners());
        } catch (requestError) {
            setBanners([]);
            setError(messageOf(requestError, "Không tải được banner."));
        } finally {
            setBannersLoading(false);
            setBannersLoaded(true);
        }
    }, []);

    useEffect(() => {
        void loadPosts();
    }, [loadPosts]);

    useEffect(() => {
        if (tab === "banners" && !bannersLoaded) void loadBanners();
    }, [tab, bannersLoaded, loadBanners]);

    const applyFilters = () => {
        setQuery((prev) => ({
            ...prev,
            page: 1,
            category: typeFilter === "all" ? undefined : typeFilter,
            status: statusFilter === "all" ? undefined : statusFilter,
            search: searchText.trim() || undefined,
        }));
    };

    const resetFilters = () => {
        setTypeFilter("all");
        setStatusFilter("all");
        setSearchText("");
        setQuery({ page: 1, limit: pagination.limit || 10 });
    };

    const submitPost = async (
        payload: AdminPostPayload | Partial<AdminPostPayload>,
    ) => {
        if (selectedPost) {
            await adminContentService.updatePost(selectedPost._id, payload);
        } else {
            // Form bài mới luôn gửi đủ trường bắt buộc (loại, tiêu đề, nội dung, trạng thái).
            await adminContentService.createPost(payload as AdminPostPayload);
        }
        setPostFormOpen(false);
        await loadPosts();
    };

    const submitBanner = async (payload: AdminBannerPayload) => {
        if (selectedBanner) {
            await adminContentService.updateBanner(selectedBanner._id, payload);
        } else {
            await adminContentService.createBanner(payload);
        }
        setBannerFormOpen(false);
        await loadBanners();
    };

    const confirmDelete = async () => {
        if (!deleteTarget) return;
        try {
            setDeleting(true);
            setError("");
            if (deleteTarget.kind === "post") {
                await adminContentService.removePost(deleteTarget.item._id);
                await loadPosts();
            } else {
                await adminContentService.removeBanner(deleteTarget.item._id);
                await loadBanners();
            }
            setDeleteTarget(null);
        } catch (requestError) {
            setDeleteTarget(null);
            setError(messageOf(requestError, "Không xoá được nội dung."));
        } finally {
            setDeleting(false);
        }
    };

    const openCreate = () => {
        if (tab === "posts") {
            setSelectedPost(null);
            setPostFormOpen(true);
        } else {
            setSelectedBanner(null);
            setBannerFormOpen(true);
        }
    };

    return (
        <div className="min-w-0 space-y-6">
            <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                <div>
                    <h1 className="text-3xl font-bold text-[#2B1B24]">Nội dung</h1>
                    <p className="mt-2 text-sm text-[#7A6A70]">
                        Quản lý bài viết và banner hiển thị trên cửa hàng
                    </p>
                </div>
                <button
                    type="button"
                    onClick={openCreate}
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#F999B7] px-6 font-semibold text-white shadow-[0_12px_24px_rgba(249,153,183,0.24)]">
                    <Plus size={18} />
                    {tab === "posts" ? "Thêm bài viết" : "Thêm banner"}
                </button>
            </div>

            <div className="flex gap-2" role="tablist" aria-label="Loại nội dung">
                {(
                    [
                        { value: "posts", label: "Bài viết" },
                        { value: "banners", label: "Banner" },
                    ] as { value: ContentTab; label: string }[]
                ).map((item) => (
                    <button
                        key={item.value}
                        type="button"
                        role="tab"
                        aria-selected={tab === item.value}
                        onClick={() => {
                            setError("");
                            setTab(item.value);
                        }}
                        className={`h-11 rounded-xl px-5 text-sm font-semibold ${
                            tab === item.value
                                ? "bg-[#F999B7] text-white"
                                : "border border-[#FFD4E1] bg-white text-[#2B1B24]"
                        }`}>
                        {item.label}
                    </button>
                ))}
            </div>

            {error ? <p className="rounded-2xl border border-[#FFD4E1] bg-white p-4 text-sm text-[#E11D48]">{error}</p> : null}

            {tab === "posts" ? (
                <>
                    <AdminFilterBar>
                        <label className="relative min-w-[240px] flex-1">
                            <span className="sr-only">Tìm theo tiêu đề</span>
                            <Search size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#b59aa4]" />
                            <input
                                value={searchText}
                                onChange={(event) => setSearchText(event.target.value)}
                                onKeyDown={(event) => {
                                    if (event.key === "Enter") applyFilters();
                                }}
                                maxLength={120}
                                placeholder="Tìm theo tiêu đề"
                                className="admin-input has-left-icon w-full"
                            />
                        </label>
                        <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value as AdminPostType | "all")} className="admin-input">
                            <option value="all">Tất cả loại bài</option>
                            <option value="NEWS">Tin tức LuxBerry</option>
                            <option value="REVIEW">Review mỹ phẩm</option>
                            <option value="POLICY">Chính sách</option>
                        </select>
                        <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as AdminPostStatus | "all")} className="admin-input">
                            <option value="all">Tất cả trạng thái</option>
                            <option value="PUBLISHED">Đã đăng</option>
                            <option value="DRAFT">Bản nháp</option>
                        </select>
                        <button type="button" onClick={applyFilters} className="h-12 rounded-xl bg-[#F999B7] px-5 font-semibold text-white">
                            Lọc
                        </button>
                        <button type="button" onClick={resetFilters} className="h-12 rounded-xl border border-[#F999B7] bg-white px-5 font-semibold text-[#F999B7]">
                            Bỏ lọc
                        </button>
                    </AdminFilterBar>

                    <section className="overflow-hidden rounded-[20px] border border-[#FFE3EC] bg-white shadow-[0_16px_38px_rgba(43,27,36,0.04)]">
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[960px] text-left text-sm">
                                <thead className="bg-[#FFF7FA] text-xs uppercase text-[#7A6A70]">
                                    <tr>
                                        <th className="px-5 py-4">Bài viết</th>
                                        <th className="px-5 py-4">Loại</th>
                                        <th className="px-5 py-4">Trạng thái</th>
                                        <th className="px-5 py-4">Ngày đăng</th>
                                        <th className="px-5 py-4 text-center">Thao tác</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-[#F5E5EC]">
                                    {postsLoading ? (
                                        <tr><td colSpan={5} className="py-12 text-center text-[#7A6A70]">Đang tải bài viết...</td></tr>
                                    ) : posts.length ? (
                                        posts.map((post) => (
                                            <tr key={post._id} className="hover:bg-[#FFF9FB]">
                                                <td className="px-5 py-4">
                                                    <div className="flex items-center gap-3">
                                                        {post.thumbnailUrl ? (
                                                            // eslint-disable-next-line @next/next/no-img-element
                                                            <img src={post.thumbnailUrl} alt="" className="h-12 w-16 shrink-0 rounded-lg bg-[#FFF7FA] object-cover" />
                                                        ) : (
                                                            <span className="h-12 w-16 shrink-0 rounded-lg bg-[#FFF7FA]" />
                                                        )}
                                                        <div className="min-w-0">
                                                            <p className="max-w-[380px] truncate font-semibold text-[#2B1B24]" title={post.title}>{post.title}</p>
                                                            <p className="max-w-[380px] truncate text-xs text-[#7A6A70]" title={post.slug}>/{post.slug}</p>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-5 py-4 whitespace-nowrap"><StatusBadge tone={POST_TYPE_BADGE[post.type].tone}>{POST_TYPE_BADGE[post.type].label}</StatusBadge></td>
                                                <td className="px-5 py-4 whitespace-nowrap">{post.status === "PUBLISHED" ? <StatusBadge tone="green">Đã đăng</StatusBadge> : <StatusBadge tone="gray">Bản nháp</StatusBadge>}</td>
                                                <td className="px-5 py-4 whitespace-nowrap">{formatDate(post.publishedAt || post.createdAt)}</td>
                                                <td className="px-5 py-4">
                                                    <div className="flex justify-end gap-2">
                                                        {post.status === "PUBLISHED" && publicPostHref(post) ? (
                                                            <a href={publicPostHref(post) ?? undefined} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-xl border border-[#EADDE2] px-3 font-semibold text-[#2B1B24]">
                                                                <ExternalLink size={15} /> Xem trên trang
                                                            </a>
                                                        ) : null}
                                                        <button type="button" onClick={() => { setSelectedPost(post); setPostFormOpen(true); }} className="inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-xl border border-[#EADDE2] px-3 font-semibold text-[#2B1B24]">
                                                            <Edit3 size={15} /> Sửa
                                                        </button>
                                                        <button type="button" onClick={() => setDeleteTarget({ kind: "post", item: post })} className="inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3 font-semibold text-[#BE123C] transition hover:bg-[#FFE4E6] focus-visible:outline-2 focus-visible:outline-[#BE123C] disabled:cursor-not-allowed disabled:border-[#EADDE2] disabled:bg-[#F5F2F3] disabled:text-[#A79BA1]">
                                                            <Trash2 size={15} /> Xoá
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))
                                    ) : (
                                        <tr><td colSpan={5} className="py-12 text-center text-[#7A6A70]">Chưa có bài viết phù hợp.</td></tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                        <AdminPagination
                            pagination={pagination}
                            onPageChange={(page) => setQuery((prev) => ({ ...prev, page }))}
                            onLimitChange={(limit) => setQuery((prev) => ({ ...prev, page: 1, limit }))}
                        />
                    </section>
                </>
            ) : (
                <section className="overflow-hidden rounded-[20px] border border-[#FFE3EC] bg-white shadow-[0_16px_38px_rgba(43,27,36,0.04)]">
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[960px] text-left text-sm">
                            <thead className="bg-[#FFF7FA] text-xs uppercase text-[#7A6A70]">
                                <tr>
                                    <th className="px-5 py-4">Banner</th>
                                    <th className="px-5 py-4">Vị trí</th>
                                    <th className="px-5 py-4">Thứ tự</th>
                                    <th className="px-5 py-4">Trạng thái</th>
                                    <th className="px-5 py-4 text-center">Thao tác</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#F5E5EC]">
                                {bannersLoading ? (
                                    <tr><td colSpan={5} className="py-12 text-center text-[#7A6A70]">Đang tải banner...</td></tr>
                                ) : banners.length ? (
                                    banners.map((banner) => (
                                        <tr key={banner._id} className="hover:bg-[#FFF9FB]">
                                            <td className="px-5 py-4">
                                                <div className="flex items-center gap-3">
                                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                                    <img src={banner.imageUrl} alt="" className="h-14 w-28 shrink-0 rounded-lg bg-[#FFF7FA] object-cover" />
                                                    <div className="min-w-0">
                                                        <p className="max-w-[320px] truncate font-semibold text-[#2B1B24]" title={banner.title}>{banner.title || "--"}</p>
                                                        <p className="max-w-[320px] truncate text-xs text-[#7A6A70]" title={banner.linkUrl}>{banner.linkUrl || "Không có liên kết"}</p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-5 py-4 whitespace-nowrap">{BANNER_POSITION_LABELS[banner.position]}</td>
                                            <td className="px-5 py-4 whitespace-nowrap">{banner.sortOrder}</td>
                                            <td className="px-5 py-4 whitespace-nowrap">{banner.isActive ? <StatusBadge tone="green">Đang hiển thị</StatusBadge> : <StatusBadge tone="gray">Đang ẩn</StatusBadge>}</td>
                                            <td className="px-5 py-4">
                                                <div className="flex justify-end gap-2">
                                                    <button type="button" onClick={() => { setSelectedBanner(banner); setBannerFormOpen(true); }} className="inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-xl border border-[#EADDE2] px-3 font-semibold text-[#2B1B24]">
                                                        <Edit3 size={15} /> Sửa
                                                    </button>
                                                    <button type="button" onClick={() => setDeleteTarget({ kind: "banner", item: banner })} className="inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3 font-semibold text-[#BE123C] transition hover:bg-[#FFE4E6] focus-visible:outline-2 focus-visible:outline-[#BE123C] disabled:cursor-not-allowed disabled:border-[#EADDE2] disabled:bg-[#F5F2F3] disabled:text-[#A79BA1]">
                                                        <Trash2 size={15} /> Xoá
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr><td colSpan={5} className="py-12 text-center text-[#7A6A70]">Chưa có banner nào. Vị trí chưa có banner đang bật sẽ không hiển thị trên trang chủ.</td></tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </section>
            )}

            <ContentPostForm
                open={postFormOpen}
                mode={selectedPost ? "edit" : "create"}
                initialValue={selectedPost}
                onClose={() => setPostFormOpen(false)}
                onSubmit={submitPost}
            />
            <ContentBannerForm
                open={bannerFormOpen}
                mode={selectedBanner ? "edit" : "create"}
                initialValue={selectedBanner}
                onClose={() => setBannerFormOpen(false)}
                onSubmit={submitBanner}
            />
            <ConfirmDialog
                open={Boolean(deleteTarget)}
                title={deleteTarget?.kind === "banner" ? "Xoá banner" : "Xoá bài viết"}
                description={`"${deleteTarget?.item.title || ""}" sẽ bị xoá và không khôi phục được.`}
                confirmLabel="Xoá"
                danger
                isLoading={deleting}
                onClose={() => setDeleteTarget(null)}
                onConfirm={() => void confirmDelete()}
            />
        </div>
    );
}
