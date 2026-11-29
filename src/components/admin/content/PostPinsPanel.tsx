"use client";

import { useId, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, ExternalLink, PinOff } from "lucide-react";
import IconActionButton, { RowActions } from "../ui/IconActionButton";
import { CELL_MAIN, CELL_SUB, ListError } from "../ui/ListTable";
import { postPinsErrorMessage } from "../../../lib/content/bannerSlots";
import { getErrorMessage } from "../../../lib/errors";
import { adminContentService } from "../../../services/adminContentService";
import type { AdminPost } from "../../../types/content";
import { PINS_KEY } from "./contentQueries";

/** Số bài ghim tối đa ở "Góc làm đẹp". */
export const POST_PIN_LIMIT = 8;

/** Lý do không ghim được bài (null = ghim được). */
export function pinBlockedReason(post: AdminPost, pinnedCount: number, limit = POST_PIN_LIMIT): string | null {
    if (post.type === "POLICY") return "Bài chính sách không ghim lên trang chủ";
    if (post.displayStatus === "DRAFT") return "Bài chưa đăng nên chưa ghim được";
    if (post.displayStatus === "SCHEDULED") return "Bài chưa tới giờ đăng nên chưa ghim được";
    if (pinnedCount >= limit) return `Đã ghim đủ ${limit} bài — bỏ ghim một bài trước`;
    return null;
}

/**
 * Danh sách bài đang ghim và thao tác ghim: `ids` gửi đi luôn dựng từ danh sách ghim hiện có (không từ trang đang xem của
 * bảng), vì API thay toàn bộ danh sách ghim.
 */
export function usePostPins(onChanged: () => Promise<void>) {
    const pins = useQuery({ queryKey: PINS_KEY, queryFn: () => adminContentService.listPinnedPosts() });
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const pinned = pins.data ?? [];

    const save = async (ids: string[]) => {
        setBusy(true);
        setError("");
        try {
            await adminContentService.setPostPins(ids);
            await onChanged();
        } catch (requestError) {
            setError(postPinsErrorMessage(requestError));
        } finally {
            setBusy(false);
        }
    };

    return {
        pins,
        pinned,
        busy,
        error,
        clearError: () => setError(""),
        pin: (post: AdminPost) => save([...pinned.map((item) => item._id).filter((id) => id !== post._id), post._id]),
        unpin: (post: AdminPost) => save(pinned.map((item) => item._id).filter((id) => id !== post._id)),
        move: (post: AdminPost, direction: -1 | 1) => {
            const ids = pinned.map((item) => item._id);
            const index = ids.indexOf(post._id);
            const target = index + direction;
            if (index < 0 || target < 0 || target >= ids.length) return Promise.resolve();
            [ids[index], ids[target]] = [ids[target], ids[index]];
            return save(ids);
        },
    };
}

export type PostPinsState = ReturnType<typeof usePostPins>;

const publicHref = (post: AdminPost) => `${post.type === "REVIEW" ? "/reviews" : "/news"}/${post.slug}`;

/**
 * Khu "Ghim trên trang chủ x/8": bài ghim hiện trước ở "Góc làm đẹp" theo thứ tự này, bài review mới nhất lấp chỗ còn
 * lại. Nút biểu tượng Lên · Xuống · Bỏ ghim (đỏ) · Xem trên trang. Ghim thêm bài ở bảng bài viết.
 */
export default function PostPinsPanel({ state, hint }: { state: PostPinsState; hint?: string }) {
    const headingId = useId();
    const { pins, pinned, busy, error } = state;

    return (
        <section
            aria-labelledby={headingId}
            className="min-w-0 rounded-2xl border border-[#F3E3EA] bg-white p-4 shadow-[0_8px_24px_rgba(43,27,36,0.04)]">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 id={headingId} className="text-base font-bold text-[#2B1B24]">
                    Ghim trên trang chủ{" "}
                    <span className="tabular-nums">
                        {pinned.length}/{POST_PIN_LIMIT}
                    </span>
                </h2>
                <p className="text-xs text-[#6B5A62]">{hint ?? "Bài ghim hiện trước ở “Góc làm đẹp”, bài mới nhất lấp chỗ còn lại."}</p>
            </div>
            <div className="mt-3 space-y-3">
                {pins.isError ? <ListError>{getErrorMessage(pins.error, "Không tải được bài ghim.")}</ListError> : null}
                {error ? <ListError>{error}</ListError> : null}
                {pins.isPending ? (
                    <p className="py-4 text-center text-sm text-[#6B5A62]">Đang tải bài ghim...</p>
                ) : pinned.length ? (
                    <ol className="divide-y divide-[#F5E5EC]" aria-busy={busy}>
                        {pinned.map((post, index) => (
                            <li key={post._id} className="flex flex-wrap items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                                <span className="w-6 shrink-0 text-center text-sm font-bold tabular-nums text-[#B14063]">
                                    {index + 1}
                                </span>
                                {post.thumbnailUrl ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img
                                        src={post.thumbnailUrl}
                                        alt=""
                                        className="h-12 w-16 shrink-0 rounded-lg border border-[#F3E3EA] bg-[#FFF7FA] object-cover"
                                    />
                                ) : (
                                    <span aria-hidden="true" className="h-12 w-16 shrink-0 rounded-lg border border-[#F3E3EA] bg-[#FFF7FA]" />
                                )}
                                <div className="min-w-[9rem] flex-1">
                                    <span className={CELL_MAIN} title={post.title}>
                                        {post.title}
                                    </span>
                                    <span className={CELL_SUB}>{post.type === "REVIEW" ? "Review mỹ phẩm" : "Tin tức"}</span>
                                </div>
                                <RowActions>
                                    <IconActionButton
                                        label="Lên trên"
                                        icon={ArrowUp}
                                        onClick={() => void state.move(post, -1)}
                                        disabled={busy || index === 0}
                                        disabledReason={busy ? "Đang lưu thay đổi khác" : "Bài đã ở đầu"}
                                    />
                                    <IconActionButton
                                        label="Xuống dưới"
                                        icon={ArrowDown}
                                        onClick={() => void state.move(post, 1)}
                                        disabled={busy || index === pinned.length - 1}
                                        disabledReason={busy ? "Đang lưu thay đổi khác" : "Bài đã ở cuối"}
                                    />
                                    <IconActionButton label="Xem trên trang" icon={ExternalLink} href={publicHref(post)} external />
                                    <IconActionButton
                                        label="Bỏ ghim"
                                        icon={PinOff}
                                        tone="danger"
                                        onClick={() => void state.unpin(post)}
                                        disabled={busy}
                                        disabledReason="Đang lưu thay đổi khác"
                                    />
                                </RowActions>
                            </li>
                        ))}
                    </ol>
                ) : (
                    <p className="rounded-xl border border-dashed border-[#EADDE2] px-4 py-6 text-center text-sm text-[#6B5A62]">
                        Chưa ghim bài nào: “Góc làm đẹp” đang lấy bài review mới nhất. Ghim bài bằng nút ghim ở bảng bài viết.
                    </p>
                )}
            </div>
        </section>
    );
}
