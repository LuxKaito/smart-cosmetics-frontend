"use client";

import { useState } from "react";
import { keepPreviousData, useQueries, useQuery } from "@tanstack/react-query";
import { Edit3, ExternalLink, Pin, PinOff, Plus, Trash2 } from "lucide-react";
import AdminPagination from "../AdminPagination";
import ConfirmDialog from "../ConfirmDialog";
import ContentPostForm from "../ContentPostForm";
import StatusBadge from "../StatusBadge";
import IconActionButton, { RowActions } from "../ui/IconActionButton";
import ListTable, { CELL_MAIN, CELL_SUB, ListError, ROW, TD, TH, TableMessageRow } from "../ui/ListTable";
import ListToolbar, { ToolbarButton, ToolbarSelect } from "../ui/ListToolbar";
import StatusTabs from "../ui/StatusTabs";
import { pickAllowed, readLimit, useSearchParamText, type ListParams } from "../../../hooks/useListParams";
import { formatVnShort } from "../../../lib/content/bannerSlots";
import { getErrorMessage } from "../../../lib/errors";
import { adminContentService, type AdminPostQuery } from "../../../services/adminContentService";
import type { Pagination } from "../../../types/api";
import type { AdminPost, AdminPostPayload, AdminPostType, PostDisplayStatus } from "../../../types/content";
import { ADMIN_CONTENT_KEY } from "./contentQueries";
import PostPinsPanel, { pinBlockedReason, type PostPinsState } from "./PostPinsPanel";

const emptyPagination: Pagination = { page: 1, limit: 10, total: 0, pages: 1 };
const TABLE_ID = "admin-content-posts-table";
const TYPE_VALUES = ["NEWS", "REVIEW", "POLICY"] as const;
const STATUS_VALUES = ["DRAFT", "SCHEDULED", "PUBLISHED"] as const;
const STATUS_TABS: Array<{ value: "" | PostDisplayStatus; label: string }> = [
    { value: "", label: "Tất cả" },
    { value: "DRAFT", label: "Nháp" },
    { value: "SCHEDULED", label: "Lên lịch" },
    { value: "PUBLISHED", label: "Đã đăng" },
];

const POST_TYPE_BADGE: Record<AdminPostType, { tone: "purple" | "pink" | "blue"; label: string }> = {
    NEWS: { tone: "pink", label: "Tin tức" },
    REVIEW: { tone: "purple", label: "Review mỹ phẩm" },
    POLICY: { tone: "blue", label: "Chính sách" },
};

const STATUS_BADGE: Record<PostDisplayStatus, { tone: "gray" | "blue" | "green"; label: string }> = {
    DRAFT: { tone: "gray", label: "Bản nháp" },
    SCHEDULED: { tone: "blue", label: "Lên lịch" },
    PUBLISHED: { tone: "green", label: "Đã đăng" },
};

// Đường dẫn công khai của bài đã đăng (route theo loại bài). Bài chính sách đọc theo slug ở trang riêng
// (slug chinh-sach-doi-tra → /policies/returns, chinh-sach-bao-mat → /policies/privacy): slug nào chưa có trang thì
// không có "Xem trên trang".
const POLICY_ROUTES = new Map([
    ["chinh-sach-doi-tra", "/policies/returns"],
    ["chinh-sach-bao-mat", "/policies/privacy"],
]);
const publicPostHref = (post: AdminPost): string | null => {
    if (post.type === "POLICY") return POLICY_ROUTES.get(post.slug) ?? null;
    return `${post.type === "REVIEW" ? "/reviews" : "/news"}/${post.slug}`;
};

const viewBlockedReason = (post: AdminPost) =>
    post.displayStatus === "DRAFT"
        ? "Bài chưa đăng nên chưa xem được trên trang"
        : post.displayStatus === "SCHEDULED"
          ? "Bài chưa tới giờ đăng nên khách chưa xem được"
          : "Bài chính sách này chưa có trang hiển thị";

interface PostsTabProps {
    params: ListParams;
    pins: PostPinsState;
    onChanged: () => Promise<void>;
}

/**
 * Tab "Bài viết": tab trạng thái Tất cả / Nháp / Lên lịch / Đã đăng có số đếm (`?status=`), thanh công cụ tìm theo tiêu
 * đề + loại bài (`?q=&type=`), khu "Ghim trên trang chủ x/8", bảng bài viết với nút biểu tượng Xem trên trang · Ghim /
 * Bỏ ghim · Sửa · Xoá.
 */
export default function PostsTab({ params, pins, onChanged }: PostsTabProps) {
    const [searchText, setSearchText] = useSearchParamText(params);
    const type = pickAllowed(params.get("type"), TYPE_VALUES);
    const status = pickAllowed(params.get("status"), STATUS_VALUES);
    const keyword = params.get("q").trim();
    const limit = readLimit(params.get("limit"));

    const [formOpen, setFormOpen] = useState(false);
    const [selected, setSelected] = useState<AdminPost | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<AdminPost | null>(null);
    const [deleting, setDeleting] = useState(false);
    const [actionError, setActionError] = useState("");

    const query: AdminPostQuery = {
        page: params.page,
        limit,
        category: type || undefined,
        status: status || undefined,
        search: keyword || undefined,
    };
    const posts = useQuery({
        queryKey: [...ADMIN_CONTENT_KEY, "posts", query],
        queryFn: () => adminContentService.listPosts(query),
        placeholderData: keepPreviousData,
    });
    // Số đếm trên tab trạng thái (không theo ô tìm / loại bài); BFF cũ không hiểu SCHEDULED thì tab đó không có số.
    const counts = useQueries({
        queries: STATUS_TABS.map((tab) => ({
            queryKey: [...ADMIN_CONTENT_KEY, "post-count", tab.value],
            queryFn: () => adminContentService.countPosts({ status: tab.value || undefined }),
            staleTime: 30_000,
            retry: false,
        })),
    });
    const filtered = Boolean(keyword || type);

    const submitPost = async (payload: AdminPostPayload | Partial<AdminPostPayload>) => {
        if (selected) await adminContentService.updatePost(selected._id, payload);
        // Form bài mới luôn gửi đủ trường bắt buộc (loại, tiêu đề, nội dung, trạng thái).
        else await adminContentService.createPost(payload as AdminPostPayload);
        setFormOpen(false);
        await onChanged();
    };

    const confirmDelete = async () => {
        if (!deleteTarget) return;
        try {
            setDeleting(true);
            setActionError("");
            await adminContentService.removePost(deleteTarget._id);
            setDeleteTarget(null);
            await onChanged();
        } catch (requestError) {
            setDeleteTarget(null);
            setActionError(getErrorMessage(requestError, "Không xoá được bài viết."));
        } finally {
            setDeleting(false);
        }
    };

    const pinnedIndex = new Map(pins.pinned.map((post, index) => [post._id, index]));

    return (
        <div className="min-w-0 space-y-4">
            <PostPinsPanel state={pins} />

            <StatusTabs
                tabs={STATUS_TABS.map((tab, index) => ({ value: tab.value, label: tab.label, count: counts[index]?.data }))}
                value={status}
                onChange={(value) => params.write({ status: value || null })}
                label="Lọc bài viết theo trạng thái"
                controls={TABLE_ID}
            />

            <ListToolbar
                search={{ value: searchText, onChange: setSearchText, placeholder: "Tìm theo tiêu đề…", label: "Tìm bài viết theo tiêu đề" }}
                filtered={filtered}
                onReset={() => {
                    setSearchText("");
                    params.write({ q: null, type: null });
                }}
                actions={
                    <ToolbarButton
                        onClick={() => {
                            setSelected(null);
                            setFormOpen(true);
                        }}>
                        <Plus size={17} aria-hidden="true" />
                        Thêm bài viết
                    </ToolbarButton>
                }>
                <ToolbarSelect
                    aria-label="Lọc theo loại bài"
                    value={type}
                    onChange={(event) => params.write({ type: event.target.value || null })}>
                    <option value="">Mọi loại bài</option>
                    <option value="NEWS">Tin tức LuxBerry</option>
                    <option value="REVIEW">Review mỹ phẩm</option>
                    <option value="POLICY">Chính sách</option>
                </ToolbarSelect>
            </ListToolbar>

            {actionError ? <ListError>{actionError}</ListError> : null}
            {posts.isError ? <ListError>{getErrorMessage(posts.error, "Không tải được bài viết.")}</ListError> : null}

            <ListTable
                id={TABLE_ID}
                label="Danh sách bài viết"
                columns={["40%", "13%", "13%", "14%", 184]}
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
                        const publicHref = post.displayStatus === "PUBLISHED" ? publicPostHref(post) : null;
                        const pinIndex = pinnedIndex.get(post._id);
                        const isPinned = pinIndex !== undefined;
                        const pinReason = pins.pins.isError
                            ? "Không tải được danh sách bài ghim"
                            : pins.pins.isPending
                              ? "Đang tải danh sách bài ghim"
                              : pins.busy
                                ? "Đang lưu thay đổi khác"
                                : pinBlockedReason(post, pins.pinned.length);
                        const badge = STATUS_BADGE[post.displayStatus];
                        return (
                            <tr key={post._id} className={ROW}>
                                <td className={TD}>
                                    <div className="flex min-w-0 items-center gap-3">
                                        {post.thumbnailUrl ? (
                                            // eslint-disable-next-line @next/next/no-img-element
                                            <img
                                                src={post.thumbnailUrl}
                                                alt=""
                                                className="h-11 w-[3.75rem] shrink-0 rounded-lg border border-[#F3E3EA] bg-[#FFF7FA] object-cover"
                                            />
                                        ) : (
                                            <span aria-hidden="true" className="h-11 w-[3.75rem] shrink-0 rounded-lg border border-[#F3E3EA] bg-[#FFF7FA]" />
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
                                    <span className="flex flex-col items-start gap-1">
                                        <StatusBadge tone={badge.tone}>{badge.label}</StatusBadge>
                                        {pinIndex !== undefined ? (
                                            <span className="text-xs font-semibold text-[#B14063]">Ghim #{pinIndex + 1}</span>
                                        ) : null}
                                    </span>
                                </td>
                                <td className={`${TD} text-[#6B5A62]`}>
                                    <span className="block truncate" title={formatVnShort(post.publishedAt || post.createdAt)}>
                                        {formatVnShort(post.publishedAt || post.createdAt) || "--"}
                                    </span>
                                </td>
                                <td className={TD}>
                                    <RowActions>
                                        {publicHref ? (
                                            <IconActionButton label="Xem trên trang" icon={ExternalLink} href={publicHref} external />
                                        ) : (
                                            <IconActionButton
                                                label="Xem trên trang"
                                                icon={ExternalLink}
                                                disabled
                                                disabledReason={viewBlockedReason(post)}
                                            />
                                        )}
                                        {isPinned ? (
                                            <IconActionButton
                                                label="Bỏ ghim khỏi trang chủ"
                                                icon={PinOff}
                                                tone="danger"
                                                onClick={() => void pins.unpin(post)}
                                                disabled={pins.busy}
                                                disabledReason="Đang lưu thay đổi khác"
                                            />
                                        ) : (
                                            <IconActionButton
                                                label="Ghim lên trang chủ"
                                                icon={Pin}
                                                tone="success"
                                                onClick={() => void pins.pin(post)}
                                                disabled={Boolean(pinReason)}
                                                disabledReason={pinReason ?? undefined}
                                            />
                                        )}
                                        <IconActionButton
                                            label="Sửa bài viết"
                                            icon={Edit3}
                                            onClick={() => {
                                                setSelected(post);
                                                setFormOpen(true);
                                            }}
                                        />
                                        <IconActionButton
                                            label="Xoá bài viết"
                                            icon={Trash2}
                                            tone="danger"
                                            onClick={() => setDeleteTarget(post)}
                                        />
                                    </RowActions>
                                </td>
                            </tr>
                        );
                    })
                ) : (
                    <TableMessageRow colSpan={5}>
                        {filtered || status ? "Không có bài viết nào khớp bộ lọc." : "Chưa có bài viết nào."}
                    </TableMessageRow>
                )}
            </ListTable>

            <ContentPostForm
                open={formOpen}
                mode={selected ? "edit" : "create"}
                initialValue={selected}
                onClose={() => setFormOpen(false)}
                onSubmit={submitPost}
            />
            <ConfirmDialog
                open={Boolean(deleteTarget)}
                trapFocus
                title="Xoá bài viết"
                description={`"${deleteTarget?.title || ""}" sẽ bị xoá và không khôi phục được.`}
                confirmLabel="Xoá"
                danger
                isLoading={deleting}
                onClose={() => setDeleteTarget(null)}
                onConfirm={() => void confirmDelete()}
            />
        </div>
    );
}
