"use client";

import { Suspense } from "react";
import { useQuery } from "@tanstack/react-query";
import { Newspaper } from "lucide-react";
import PostPinsPanel, { usePostPins, type PostPinsState } from "../../../components/admin/content/PostPinsPanel";
import PostsTab from "../../../components/admin/content/PostsTab";
import SlotMap, { type SlotKey } from "../../../components/admin/content/SlotMap";
import SlotPanel from "../../../components/admin/content/SlotPanel";
import {
    ADMIN_CONTENT_KEY,
    BANNERS_KEY,
    SLOTS_KEY,
    useAfterContentChange,
} from "../../../components/admin/content/contentQueries";
import StatusTabs from "../../../components/admin/ui/StatusTabs";
import { pickAllowed, useListParams, type ListParams } from "../../../hooks/useListParams";
import { ApiError, getErrorMessage } from "../../../lib/errors";
import { adminContentService, BANNER_POSITIONS } from "../../../services/adminContentService";

const TAB_PANEL_ID = "admin-content-panel";
const SLOT_PANEL_ID = "admin-content-slot-panel";
const SLOT_VALUES: readonly SlotKey[] = [...BANNER_POSITIONS, "POSTS"];

export default function AdminContentPage() {
    return (
        <Suspense fallback={null}>
            <ContentPage />
        </Suspense>
    );
}

/**
 * Nội dung (quyền `content.update`): tab "Giao diện trang chủ" (sơ đồ các ô + ảnh của ô đang chọn, `?slot=`) và tab
 * "Bài viết" (`?tab=posts`, lọc `?status=&q=&type=`). Link cũ `?tab=banners` mở tab giao diện. Mọi thao tác lưu làm mới
 * trang chủ ngay (`revalidateContent`).
 */
function ContentPage() {
    const params = useListParams();
    const tab = params.get("tab") === "posts" ? "posts" : "layout";
    const onChanged = useAfterContentChange();
    const pins = usePostPins(onChanged);
    const postTotal = useQuery({
        queryKey: [...ADMIN_CONTENT_KEY, "post-count", ""],
        queryFn: () => adminContentService.countPosts(),
        staleTime: 30_000,
        retry: false,
    });

    return (
        <div className="min-w-0 space-y-5">
            {/* Tiêu đề và mô tả trang nằm ở dải đầu khung quản trị (`adminNav.ts`). */}
            <StatusTabs
                tabs={[
                    { value: "layout", label: "Giao diện trang chủ" },
                    { value: "posts", label: "Bài viết", count: postTotal.data },
                ]}
                value={tab}
                onChange={(value) => {
                    pins.clearError();
                    // Mỗi tab có tham số riêng: đổi tab thì bỏ tham số của tab kia.
                    params.write({
                        tab: value === "layout" ? null : value,
                        slot: null,
                        q: null,
                        type: null,
                        status: null,
                        limit: null,
                    });
                }}
                label="Loại nội dung"
                controls={TAB_PANEL_ID}
            />

            <div id={TAB_PANEL_ID} role="tabpanel" aria-label={tab === "posts" ? "Bài viết" : "Giao diện trang chủ"}>
                {tab === "posts" ? (
                    <PostsTab params={params} pins={pins} onChanged={onChanged} />
                ) : (
                    <LayoutTab params={params} pins={pins} onChanged={onChanged} />
                )}
            </div>
        </div>
    );
}

// BFF chưa có API ô (404) thì báo ngay, không thử lại.
const retryUnlessMissing = (count: number, error: unknown) =>
    !(error instanceof ApiError && (error.status === 404 || error.status === 403)) && count < 1;

function LayoutTab({ params, pins, onChanged }: { params: ListParams; pins: PostPinsState; onChanged: () => Promise<void> }) {
    const slots = useQuery({ queryKey: SLOTS_KEY, queryFn: () => adminContentService.listSlots(), retry: retryUnlessMissing });
    const banners = useQuery({ queryKey: BANNERS_KEY, queryFn: () => adminContentService.listBanners() });

    const slotsError = slots.isError
        ? slots.error instanceof ApiError && slots.error.status === 404
            ? "Máy chủ chưa hỗ trợ quản lý theo ô (chưa cập nhật API). Phần bài ghim vẫn dùng được."
            : getErrorMessage(slots.error, "Không tải được danh sách ô của trang chủ.")
        : undefined;

    const fromUrl = pickAllowed(params.get("slot"), SLOT_VALUES);
    const selected: SlotKey | "" = fromUrl || slots.data?.items[0]?.position || (slots.isError ? "POSTS" : "");
    const slot = selected && selected !== "POSTS" ? slots.data?.items.find((item) => item.position === selected) : undefined;
    const slotBanners = slot ? (banners.data ?? []).filter((banner) => banner.position === slot.position) : [];

    let panel = null;
    if (selected === "POSTS") {
        panel = (
            <div id={SLOT_PANEL_ID} className="min-w-0 space-y-3">
                <PostPinsPanel state={pins} />
                <p className="flex flex-wrap items-center gap-2 text-sm text-[#6B5A62]">
                    <Newspaper size={16} aria-hidden="true" />
                    Ghim thêm bài bằng nút ghim ở
                    <button
                        type="button"
                        onClick={() => params.write({ tab: "posts", slot: null })}
                        className="rounded-md font-semibold text-[#B14063] underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-[#F06C98]">
                        tab Bài viết
                    </button>
                </p>
            </div>
        );
    } else if (slot) {
        panel = (
            <SlotPanel
                key={slot.position}
                id={SLOT_PANEL_ID}
                slot={slot}
                banners={slotBanners}
                loading={banners.isPending}
                error={banners.isError ? getErrorMessage(banners.error, "Không tải được ảnh của ô.") : undefined}
                onChanged={onChanged}
            />
        );
    } else if (!slots.isPending) {
        panel = (
            <p id={SLOT_PANEL_ID} className="rounded-2xl border border-dashed border-[#EADDE2] bg-white px-4 py-10 text-center text-sm text-[#6B5A62]">
                {slots.isError ? "Chưa xem được ảnh theo ô khi danh sách ô chưa tải được." : "Chọn một ô ở sơ đồ bên trái."}
            </p>
        );
    }

    return (
        <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(15rem,17.5rem)_minmax(0,1fr)]">
            <div className="min-w-0 lg:self-start">
                <SlotMap
                    slots={slots.data}
                    loading={slots.isPending}
                    error={slotsError}
                    onRetry={() => void slots.refetch()}
                    selected={selected}
                    onSelect={(value) => params.write({ slot: value })}
                    controls={SLOT_PANEL_ID}
                    pinCount={pins.pins.data ? pins.pinned.length : undefined}
                />
            </div>
            <div className="min-w-0">{panel}</div>
        </div>
    );
}
