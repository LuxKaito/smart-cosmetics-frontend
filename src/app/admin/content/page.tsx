"use client";

import { Suspense, useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { Edit3, ExternalLink, Plus, Trash2 } from "lucide-react";
import AdminPagination from "../../../components/admin/AdminPagination";
import ConfirmDialog from "../../../components/admin/ConfirmDialog";
import ContentBannerForm, { BANNER_POSITION_LABELS } from "../../../components/admin/ContentBannerForm";
import ContentPostForm from "../../../components/admin/ContentPostForm";
import StatusBadge from "../../../components/admin/StatusBadge";
import IconActionButton, { RowActions } from "../../../components/admin/ui/IconActionButton";
import ListTable, { CELL_MAIN, CELL_SUB, ListError, ROW, TD, TH, TableMessageRow } from "../../../components/admin/ui/ListTable";
import ListToolbar, { ToolbarButton, ToolbarSelect } from "../../../components/admin/ui/ListToolbar";
import StatusTabs from "../../../components/admin/ui/StatusTabs";
import { pickAllowed, readLimit, useListParams, useSearchParamText } from "../../../hooks/useListParams";
import { getErrorMessage } from "../../../lib/errors";
import { adminContentService, type AdminPostQuery } from "../../../services/adminContentService";
import type { Pagination } from "../../../types/api";
import type { AdminBanner, AdminBannerPayload, AdminPost, AdminPostPayload, AdminPostType } from "../../../types/content";

const emptyPagination: Pagination = { page: 1, limit: 10, total: 0, pages: 1 };
const QUERY_KEY = ["admin-content"] as const;
const TABLE_ID = "admin-content-table";
const TAB_VALUES = ["banners"] as const;
const TYPE_VALUES = ["NEWS", "REVIEW", "POLICY"] as const;
const POST_STATUS_VALUES = ["PUBLISHED", "DRAFT"] as const;

type DeleteTarget = { kind: "post"; item: AdminPost } | { kind: "banner"; item: AdminBanner };

const formatDate = (value?: string | null) => {
    if (!value) return "--";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "--" : date.toLocaleDateString("vi-VN");
};

// Đường dẫn công khai của bài đã xuất bản (route theo loại bài). Bài chính sách đọc theo slug ở trang riêng
// (slug chinh-sach-doi-tra → /policies/returns): slug nào chưa có trang thì không có "Xem trên trang".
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

export default function AdminContentPage() {
    return (
        <Suspense fallback={null}>
            <ContentLists />
        </Suspense>
    );
}

/**
 * Nội dung (quyền `content.update`): tab Bài viết / Banner có số đếm (`?tab=banners`). Bài viết có thanh công cụ tìm theo
 * tiêu đề + loại bài + trạng thái đăng, mọi bộ lọc trên URL (`?q=&type=&status=`); banner là danh sách ngắn, không lọc.
 */
function ContentLists() {
    const queryClient = useQueryClient();
    const params = useListParams();
    const [searchText, setSearchText] = useSearchParamText(params);
    const tab = pickAllowed(params.get("tab"), TAB_VALUES) || "posts";
    const type = pickAllowed(params.get("type"), TYPE_VALUES);
    const postStatus = pickAllowed(params.get("status"), POST_STATUS_VALUES);
    const keyword = params.get("q").trim();
    const limit = readLimit(params.get("limit"));

    const [postFormOpen, setPostFormOpen] = useState(false);
    const [selectedPost, setSelectedPost] = useState<AdminPost | null>(null);
    const [bannerFormOpen, setBannerFormOpen] = useState(false);
    const [selectedBanner, setSelectedBanner] = useState<AdminBanner | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
    const [deleting, setDeleting] = useState(false);
    const [actionError, setActionError] = useState("");

    const postQuery: AdminPostQuery = {
        page: params.page,
        limit,
        category: type || undefined,
        status: postStatus || undefined,
        search: keyword || undefined,
    };
    const posts = useQuery({
        queryKey: [...QUERY_KEY, "posts", postQuery],
        queryFn: () => adminContentService.listPosts(postQuery),
        placeholderData: keepPreviousData,
        enabled: tab === "posts",
    });
    // Tổng số bài (không lọc) cho huy hiệu tab, và danh sách banner (ngắn, tải một lần) cho cả số đếm lẫn bảng.
    const postTotal = useQuery({
        queryKey: [...QUERY_KEY, "posts-total"],
        queryFn: async () => (await adminContentService.listPosts({ limit: 1 })).pagination.total,
        staleTime: 30_000,
    });
    const banners = useQuery({
        queryKey: [...QUERY_KEY, "banners"],
        queryFn: () => adminContentService.listBanners(),
    });
    const reload = () => queryClient.invalidateQueries({ queryKey: QUERY_KEY });
    const filtered = Boolean(keyword || type || postStatus);

    const submitPost = async (payload: AdminPostPayload | Partial<AdminPostPayload>) => {
        if (selectedPost) {
            await adminContentService.updatePost(selectedPost._id, payload);
        } else {
            // Form bài mới luôn gửi đủ trường bắt buộc (loại, tiêu đề, nội dung, trạng thái).
            await adminContentService.createPost(payload as AdminPostPayload);
        }
        setPostFormOpen(false);
        await reload();
    };

    const submitBanner = async (payload: AdminBannerPayload) => {
        if (selectedBanner) await adminContentService.updateBanner(selectedBanner._id, payload);
        else await adminContentService.createBanner(payload);
        setBannerFormOpen(false);
        await reload();
    };

    const confirmDelete = async () => {
        if (!deleteTarget) return;
        try {
            setDeleting(true);
            setActionError("");
            if (deleteTarget.kind === "post") await adminContentService.removePost(deleteTarget.item._id);
            else await adminContentService.removeBanner(deleteTarget.item._id);
            setDeleteTarget(null);
            await reload();
        } catch (requestError) {
            setDeleteTarget(null);
            setActionError(getErrorMessage(requestError, "Không xoá được nội dung."));
        } finally {
            setDeleting(false);
        }
    };

    const createButton =
        tab === "posts" ? (
            <ToolbarButton
                onClick={() => {
                    setSelectedPost(null);
                    setPostFormOpen(true);
                }}>
                <Plus size={17} aria-hidden="true" />
                Thêm bài viết
            </ToolbarButton>
        ) : (
            <ToolbarButton
                onClick={() => {
                    setSelectedBanner(null);
                    setBannerFormOpen(true);
                }}>
                <Plus size={17} aria-hidden="true" />
                Thêm banner
            </ToolbarButton>
        );

    return (
        <div className="min-w-0 space-y-5">
            {/* Tiêu đề và mô tả trang nằm ở dải đầu khung quản trị (`adminNav.ts`). */}
            <StatusTabs
                tabs={[
                    { value: "posts", label: "Bài viết", count: postTotal.data },
                    { value: "banners", label: "Banner", count: banners.data?.length },
                ]}
                value={tab}
                onChange={(value) => {
                    setActionError("");
                    // Mỗi tab có bộ lọc riêng: đổi tab thì bỏ bộ lọc của tab kia.
                    setSearchText("");
                    params.write({ tab: value === "posts" ? null : value, q: null, type: null, status: null, limit: null });
                }}
                label="Loại nội dung"
                controls={TABLE_ID}
            />

            {tab === "posts" ? (
                <ListToolbar
                    search={{ value: searchText, onChange: setSearchText, placeholder: "Tìm theo tiêu đề…", label: "Tìm bài viết theo tiêu đề" }}
                    filtered={filtered}
                    onReset={() => {
                        setSearchText("");
                        params.write({ q: null, type: null, status: null });
                    }}
                    actions={createButton}>
                    <ToolbarSelect
                        aria-label="Lọc theo loại bài"
                        value={type}
                        onChange={(event) => params.write({ type: event.target.value || null })}>
                        <option value="">Mọi loại bài</option>
                        <option value="NEWS">Tin tức LuxBerry</option>
                        <option value="REVIEW">Review mỹ phẩm</option>
                        <option value="POLICY">Chính sách</option>
                    </ToolbarSelect>
                    <ToolbarSelect
                        aria-label="Lọc theo trạng thái đăng"
                        value={postStatus}
                        onChange={(event) => params.write({ status: event.target.value || null })}>
                        <option value="">Mọi trạng thái đăng</option>
                        <option value="PUBLISHED">Đã đăng</option>
                        <option value="DRAFT">Bản nháp</option>
                    </ToolbarSelect>
                </ListToolbar>
            ) : (
                <ListToolbar actions={createButton} />
            )}

            {actionError ? <ListError>{actionError}</ListError> : null}

            {tab === "posts" ? (
                <>
                    {posts.isError ? <ListError>{getErrorMessage(posts.error, "Không tải được bài viết.")}</ListError> : null}
                    <ListTable
                        id={TABLE_ID}
                        label="Danh sách bài viết"
                        columns={["46%", "14%", "12%", "11%", 136]}
                        busy={posts.isFetching}
                        head={
                            <tr>
                                <th className={TH}>Bài viết</th>
                                <th className={TH}>Loại</th>
                                <th className={TH}>Trạng thái</th>
                                <th className={TH}>Ngày đăng</th>
                                <th className={`${TH} text-right`}>
                                    <span className="sr-only">Thao tác</span>
                                </th>
                            </tr>
                        }
                        footer={
                            <AdminPagination
                                pagination={posts.data?.pagination ?? { ...emptyPagination, limit }}
                                onPageChange={params.setPage}
                                onLimitChange={(next) => params.write({ limit: next === 10 ? null : next })}
                            />
                        }>
                        {posts.isPending ? (
                            <TableMessageRow colSpan={5}>Đang tải bài viết...</TableMessageRow>
                        ) : posts.data?.items.length ? (
                            posts.data.items.map((post) => {
                                const publicHref = post.status === "PUBLISHED" ? publicPostHref(post) : null;
                                return (
                                    <tr key={post._id} className={ROW}>
                                        <td className={TD}>
                                            <div className="flex min-w-0 items-center gap-3">
                                                {post.thumbnailUrl ? (
                                                    // eslint-disable-next-line @next/next/no-img-element
                                                    <img
                                                        src={post.thumbnailUrl}
                                                        alt=""
                                                        className="h-11 w-16 shrink-0 rounded-lg border border-[#F3E3EA] bg-[#FFF7FA] object-cover"
                                                    />
                                                ) : (
                                                    <span aria-hidden="true" className="h-11 w-16 shrink-0 rounded-lg border border-[#F3E3EA] bg-[#FFF7FA]" />
                                                )}
                                                <div className="min-w-0">
                                                    <span className={CELL_MAIN} title={post.title}>
                                                        {post.title}
                                                    </span>
                                                    <span className={CELL_SUB} title={post.slug}>
                                                        /{post.slug}
                                                    </span>
                                                </div>
                                            </div>
                                        </td>
                                        <td className={TD}>
                                            <StatusBadge tone={POST_TYPE_BADGE[post.type].tone}>{POST_TYPE_BADGE[post.type].label}</StatusBadge>
                                        </td>
                                        <td className={TD}>
                                            {post.status === "PUBLISHED" ? (
                                                <StatusBadge tone="green">Đã đăng</StatusBadge>
                                            ) : (
                                                <StatusBadge tone="gray">Bản nháp</StatusBadge>
                                            )}
                                        </td>
                                        <td className={`${TD} whitespace-nowrap text-[#6B5A62]`}>{formatDate(post.publishedAt || post.createdAt)}</td>
                                        <td className={TD}>
                                            <RowActions>
                                                {publicHref ? (
                                                    <IconActionButton label="Xem trên trang" icon={ExternalLink} href={publicHref} external />
                                                ) : (
                                                    <IconActionButton
                                                        label="Xem trên trang"
                                                        icon={ExternalLink}
                                                        disabled
                                                        disabledReason={
                                                            post.status === "PUBLISHED"
                                                                ? "Bài chính sách này chưa có trang hiển thị"
                                                                : "Bài chưa đăng nên chưa xem được trên trang"
                                                        }
                                                    />
                                                )}
                                                <IconActionButton
                                                    label="Sửa bài viết"
                                                    icon={Edit3}
                                                    onClick={() => {
                                                        setSelectedPost(post);
                                                        setPostFormOpen(true);
                                                    }}
                                                />
                                                <IconActionButton
                                                    label="Xoá bài viết"
                                                    icon={Trash2}
                                                    tone="danger"
                                                    onClick={() => setDeleteTarget({ kind: "post", item: post })}
                                                />
                                            </RowActions>
                                        </td>
                                    </tr>
                                );
                            })
                        ) : (
                            <TableMessageRow colSpan={5}>{filtered ? "Không có bài viết nào khớp bộ lọc." : "Chưa có bài viết nào."}</TableMessageRow>
                        )}
                    </ListTable>
                </>
            ) : (
                <>
                    {banners.isError ? <ListError>{getErrorMessage(banners.error, "Không tải được banner.")}</ListError> : null}
                    <ListTable
                        id={TABLE_ID}
                        label="Danh sách banner"
                        columns={["48%", "17%", "8%", "12%", 100]}
                        busy={banners.isFetching}
                        head={
                            <tr>
                                <th className={TH}>Banner</th>
                                <th className={TH}>Vị trí</th>
                                <th className={`${TH} text-right`}>Thứ tự</th>
                                <th className={TH}>Trạng thái</th>
                                <th className={`${TH} text-right`}>
                                    <span className="sr-only">Thao tác</span>
                                </th>
                            </tr>
                        }>
                        {banners.isPending ? (
                            <TableMessageRow colSpan={5}>Đang tải banner...</TableMessageRow>
                        ) : banners.data?.length ? (
                            banners.data.map((banner) => (
                                <tr key={banner._id} className={ROW}>
                                    <td className={TD}>
                                        <div className="flex min-w-0 items-center gap-3">
                                            {/* eslint-disable-next-line @next/next/no-img-element */}
                                            <img
                                                src={banner.imageUrl}
                                                alt=""
                                                className="h-12 w-24 shrink-0 rounded-lg border border-[#F3E3EA] bg-[#FFF7FA] object-cover"
                                            />
                                            <div className="min-w-0">
                                                <span className={CELL_MAIN} title={banner.title}>
                                                    {banner.title || "--"}
                                                </span>
                                                <span className={CELL_SUB} title={banner.linkUrl}>
                                                    {banner.linkUrl || "Không có liên kết"}
                                                </span>
                                            </div>
                                        </div>
                                    </td>
                                    <td className={`${TD} truncate text-[#2B1B24]`}>{BANNER_POSITION_LABELS[banner.position]}</td>
                                    <td className={`${TD} text-right tabular-nums`}>{banner.sortOrder}</td>
                                    <td className={TD}>
                                        {banner.isActive ? (
                                            <StatusBadge tone="green">Đang hiển thị</StatusBadge>
                                        ) : (
                                            <StatusBadge tone="gray">Đang ẩn</StatusBadge>
                                        )}
                                    </td>
                                    <td className={TD}>
                                        <RowActions>
                                            <IconActionButton
                                                label="Sửa banner"
                                                icon={Edit3}
                                                onClick={() => {
                                                    setSelectedBanner(banner);
                                                    setBannerFormOpen(true);
                                                }}
                                            />
                                            <IconActionButton
                                                label="Xoá banner"
                                                icon={Trash2}
                                                tone="danger"
                                                onClick={() => setDeleteTarget({ kind: "banner", item: banner })}
                                            />
                                        </RowActions>
                                    </td>
                                </tr>
                            ))
                        ) : (
                            <TableMessageRow colSpan={5}>
                                Chưa có banner nào. Vị trí chưa có banner đang bật sẽ không hiển thị trên trang chủ.
                            </TableMessageRow>
                        )}
                    </ListTable>
                </>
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
