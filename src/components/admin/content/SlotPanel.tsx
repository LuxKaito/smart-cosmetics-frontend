"use client";

import { useId, useState } from "react";
import { ArrowDown, ArrowUp, Edit3, Eye, EyeOff, ExternalLink, Plus, Trash2, X } from "lucide-react";
import ConfirmDialog from "../ConfirmDialog";
import StatusBadge from "../StatusBadge";
import IconActionButton, { RowActions } from "../ui/IconActionButton";
import { CELL_MAIN, CELL_SUB, ListError } from "../ui/ListTable";
import { ToolbarButton } from "../ui/ListToolbar";
import { ApiError, getErrorMessage } from "../../../lib/errors";
import {
    BANNER_STATUS_LABELS,
    BANNER_STATUS_TONES,
    bannerDisplayStatus,
    bannerErrorMessage,
    describeWindow,
    formatVnShort,
    fromVnInputValue,
    maxConcurrentLive,
    SLOT_FULL_HINT,
} from "../../../lib/content/bannerSlots";
import { BEST_SELLER_TABS, bestSellerTabOf } from "../../../lib/content/homeBannerLinks";
import { adminContentService } from "../../../services/adminContentService";
import type { AdminBanner, BannerSlot } from "../../../types/content";
import BannerDialog from "./BannerDialog";
import { FALLBACK_LABELS } from "./SlotMap";

interface SlotPanelProps {
    slot: BannerSlot;
    /** Mọi banner của ô (kể cả tắt / hết hạn), theo thứ tự hiển thị. */
    banners: AdminBanner[];
    loading: boolean;
    error?: string;
    /** Sau mỗi thao tác lưu (làm mới danh sách + trang chủ). */
    onChanged: () => Promise<void>;
    /** `id` của khung (sơ đồ ô trỏ tới). */
    id: string;
}

const THUMB_HEIGHT = 72;

/** Tên tab "Top bán chạy" của liên kết ảnh BESTSELLER. */
const tabLabel = (linkUrl: string) => {
    const slug = bestSellerTabOf(linkUrl);
    return BEST_SELLER_TABS.find((tab) => tab.slug === slug)?.label ?? slug ?? "?";
};

/** Số banner khác của ô hiện cùng lúc nhiều nhất trong khoảng của `banner`, từ bây giờ (luật giới hạn ô của catalog). */
const overlapping = (banner: AdminBanner, banners: AdminBanner[]) =>
    maxConcurrentLive(
        banner,
        banners.filter((item) => item._id !== banner._id && item.isActive),
    );

/**
 * Khung bên phải của tab "Giao diện trang chủ": các ảnh của một ô (đúng tỉ lệ ô, chip trạng thái, khoảng thời gian) với
 * nút biểu tượng Lên · Xuống (đổi thứ tự cả ô) · Sửa · Bật (xanh) / Tắt · Xoá (đỏ, hỏi lại); "Thêm ảnh" khoá kèm lý do khi
 * ô đang đủ ảnh; ô "Xem như ngày" tính lại trạng thái ở trình duyệt và chỉ giữ ảnh sẽ hiện lúc đó; link mở trang chủ.
 */
export default function SlotPanel({ slot, banners, loading, error, onChanged, id }: SlotPanelProps) {
    const headingId = useId();
    const previewId = useId();
    const [dialog, setDialog] = useState<{ banner: AdminBanner | null } | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<AdminBanner | null>(null);
    const [busyId, setBusyId] = useState<string | null>(null);
    const [actionError, setActionError] = useState("");
    const [preview, setPreview] = useState("");

    const previewAt = (() => {
        const iso = fromVnInputValue(preview);
        return iso ? new Date(iso) : null;
    })();
    const statusOf = (banner: AdminBanner) =>
        previewAt ? bannerDisplayStatus(banner, previewAt) : banner.displayStatus;
    const visible = previewAt
        ? banners.filter((banner) => statusOf(banner) === "LIVE").slice(0, slot.limit)
        : banners;

    const full = slot.liveCount >= slot.limit;
    const { width, height } = slot.recommendedSize;
    const thumbWidth = Math.round(Math.min(Math.max(THUMB_HEIGHT * slot.aspectRatio, 32), 160));

    const run = async (bannerId: string, action: () => Promise<unknown>, toMessage: (error: unknown) => string) => {
        setBusyId(bannerId);
        setActionError("");
        try {
            await action();
            await onChanged();
        } catch (requestError) {
            setActionError(toMessage(requestError));
        } finally {
            setBusyId(null);
        }
    };

    const move = (banner: AdminBanner, direction: -1 | 1) => {
        const ids = banners.map((item) => item._id);
        const index = ids.indexOf(banner._id);
        const target = index + direction;
        if (index < 0 || target < 0 || target >= ids.length) return;
        [ids[index], ids[target]] = [ids[target], ids[index]];
        void run(
            banner._id,
            async () => {
                try {
                    await adminContentService.reorderBanners(slot.position, ids);
                } catch (requestError) {
                    // BFF cũ chưa có API đổi thứ tự: ghi lại `sortOrder` từng banner.
                    if (!(requestError instanceof ApiError) || requestError.status !== 404) throw requestError;
                    const byId = new Map(banners.map((item) => [item._id, item]));
                    for (let order = 0; order < ids.length; order += 1) {
                        if (byId.get(ids[order])?.sortOrder !== order) {
                            await adminContentService.updateBanner(ids[order], { sortOrder: order });
                        }
                    }
                }
            },
            (requestError) => getErrorMessage(requestError, "Không đổi được thứ tự."),
        );
    };

    const toggle = (banner: AdminBanner) =>
        void run(
            banner._id,
            () => adminContentService.updateBanner(banner._id, { isActive: !banner.isActive }),
            (requestError) => bannerErrorMessage(requestError, slot.limit),
        );

    const confirmDelete = async () => {
        if (!deleteTarget) return;
        const target = deleteTarget;
        await run(
            target._id,
            () => adminContentService.removeBanner(target._id),
            (requestError) => getErrorMessage(requestError, "Không xoá được ảnh."),
        );
        setDeleteTarget(null);
    };

    return (
        <section
            id={id}
            aria-labelledby={headingId}
            className="min-w-0 rounded-2xl border border-[#F3E3EA] bg-white shadow-[0_8px_24px_rgba(43,27,36,0.04)]">
            <header className="space-y-3 border-b border-[#F5E5EC] p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                        <h2 id={headingId} className="text-base font-bold text-[#2B1B24]">
                            {slot.label}
                        </h2>
                        <p className="mt-0.5 text-sm text-[#6B5A62]">
                            <span className="font-semibold tabular-nums text-[#2B1B24]">
                                {slot.liveCount}/{slot.limit}
                            </span>{" "}
                            đang hiện
                            {slot.scheduledCount ? ` · ${slot.scheduledCount} lên lịch` : ""}
                            {slot.liveCount === 0 ? ` · ${FALLBACK_LABELS[slot.fallback]}` : ""}
                        </p>
                        <p className="mt-0.5 text-xs text-[#6B5A62]">
                            {width && height ? `Ảnh gợi ý ${width}×${height} px · ` : ""}
                            {slot.requiresCollectionLink
                                ? "Mỗi ảnh là một thẻ danh mục hoặc thương hiệu; thẻ trống lấy tự động."
                                : slot.requiresTabLink
                                  ? "Mỗi ảnh thuộc một tab; tab chưa có ảnh thì sản phẩm chiếm cả hàng."
                                  : "Thứ tự trong danh sách là thứ tự trên trang."}
                        </p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                        {/* Ô đang đủ vẫn thêm được ảnh hẹn giờ thay thế; backend kiểm giao nhau (409 nếu vẫn đầy). */}
                        <ToolbarButton
                            onClick={() => setDialog({ banner: null })}
                            aria-describedby={full ? `${headingId}-full` : undefined}>
                            <Plus size={17} aria-hidden="true" />
                            Thêm ảnh
                        </ToolbarButton>
                        {full ? (
                            <p id={`${headingId}-full`} className="max-w-[18rem] text-right text-xs text-[#B45309]">
                                {SLOT_FULL_HINT}.
                            </p>
                        ) : null}
                    </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <label htmlFor={previewId} className="text-sm font-semibold text-[#2B1B24]">
                        Xem như ngày
                    </label>
                    <input
                        id={previewId}
                        type="datetime-local"
                        value={preview}
                        onChange={(event) => setPreview(event.target.value)}
                        className={`h-10 rounded-lg border px-2.5 text-sm text-[#2B1B24] outline-none focus-visible:border-[#F06C98] focus-visible:ring-2 focus-visible:ring-[#F06C98]/40 ${
                            preview ? "border-[#F06C98] bg-[#FFF5F8]" : "border-[#EADDE2] bg-white"
                        }`}
                    />
                    {preview ? (
                        <button
                            type="button"
                            onClick={() => setPreview("")}
                            className="inline-flex h-10 items-center gap-1 rounded-lg px-2.5 text-sm font-semibold text-[#B14063] outline-none hover:bg-[#FFF0F5] focus-visible:ring-2 focus-visible:ring-[#F06C98]">
                            <X size={15} aria-hidden="true" /> Về hiện tại
                        </button>
                    ) : null}
                    <a
                        href="/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ml-auto inline-flex h-10 items-center gap-1.5 rounded-lg px-2.5 text-sm font-semibold text-[#B14063] outline-none hover:bg-[#FFF0F5] focus-visible:ring-2 focus-visible:ring-[#F06C98]">
                        <ExternalLink size={15} aria-hidden="true" /> Mở trang chủ
                        <span className="sr-only"> (mở tab mới)</span>
                    </a>
                </div>
                {previewAt ? (
                    <p className="rounded-lg bg-[#E6F0FF] px-3 py-2 text-xs text-[#1D4ED8]" aria-live="polite">
                        Lúc {formatVnShort(previewAt.toISOString())} ô sẽ hiện {visible.length} ảnh
                        {visible.length === 0 ? ` (${FALLBACK_LABELS[slot.fallback].toLowerCase()})` : ""}. Đổi thứ tự tạm
                        khoá khi đang xem theo ngày.
                    </p>
                ) : null}
            </header>

            <div className="space-y-3 p-4">
                {error ? <ListError>{error}</ListError> : null}
                {actionError ? <ListError>{actionError}</ListError> : null}
                {loading ? (
                    <p className="py-8 text-center text-sm text-[#6B5A62]">Đang tải ảnh...</p>
                ) : visible.length ? (
                    <ol className="divide-y divide-[#F5E5EC]" aria-label={`Ảnh của ô ${slot.label}`}>
                        {visible.map((banner) => {
                            const index = banners.findIndex((item) => item._id === banner._id);
                            const status = statusOf(banner);
                            const busy = busyId !== null;
                            const blockedReason = previewAt ? "Về hiện tại để đổi thứ tự" : busy ? "Đang lưu thay đổi khác" : "";
                            const enableBlocked = !banner.isActive && overlapping(banner, banners) >= slot.limit;
                            return (
                                <li key={banner._id} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0">
                                    <span
                                        className="shrink-0 overflow-hidden rounded-lg border border-[#F3E3EA] bg-[#FFF7FA]"
                                        style={{ width: thumbWidth, maxWidth: "40%", aspectRatio: String(slot.aspectRatio) }}>
                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                        <img src={banner.imageUrl} alt="" className="h-full w-full object-cover" />
                                    </span>
                                    <div className="min-w-[9rem] flex-1">
                                        <span className={CELL_MAIN} title={banner.title}>
                                            {banner.title || "(Chưa có tiêu đề)"}
                                        </span>
                                        <span className={CELL_SUB} title={banner.linkUrl}>
                                            {slot.requiresTabLink ? `Tab ${tabLabel(banner.linkUrl)} · ` : ""}
                                            {slot.mobileImage && banner.mobileImageUrl ? "Có ảnh điện thoại · " : ""}
                                            {banner.caption ? `${banner.caption} · ` : ""}
                                            {banner.linkUrl || "Không có liên kết"}
                                        </span>
                                        <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                                            <StatusBadge tone={BANNER_STATUS_TONES[status]}>{BANNER_STATUS_LABELS[status]}</StatusBadge>
                                            <span className="text-xs text-[#6B5A62]">{describeWindow(banner)}</span>
                                        </span>
                                    </div>
                                    <div className="w-full sm:ml-auto sm:w-auto">
                                        <RowActions>
                                            <IconActionButton
                                                label="Lên trên"
                                                icon={ArrowUp}
                                                onClick={() => move(banner, -1)}
                                                disabled={Boolean(blockedReason) || index <= 0}
                                                disabledReason={blockedReason || "Ảnh đã ở đầu ô"}
                                            />
                                            <IconActionButton
                                                label="Xuống dưới"
                                                icon={ArrowDown}
                                                onClick={() => move(banner, 1)}
                                                disabled={Boolean(blockedReason) || index >= banners.length - 1}
                                                disabledReason={blockedReason || "Ảnh đã ở cuối ô"}
                                            />
                                            <IconActionButton
                                                label="Sửa ảnh"
                                                icon={Edit3}
                                                onClick={() => setDialog({ banner })}
                                            />
                                            {banner.isActive ? (
                                                <IconActionButton
                                                    label="Tắt hiển thị"
                                                    icon={EyeOff}
                                                    onClick={() => toggle(banner)}
                                                    disabled={busy}
                                                    disabledReason="Đang lưu thay đổi khác"
                                                />
                                            ) : (
                                                <IconActionButton
                                                    label="Bật hiển thị"
                                                    icon={Eye}
                                                    tone="success"
                                                    onClick={() => toggle(banner)}
                                                    disabled={busy || enableBlocked}
                                                    disabledReason={
                                                        enableBlocked
                                                            ? `Ô đã đủ ${slot.limit} ảnh trong khoảng thời gian này — tắt hoặc hẹn giờ ảnh khác`
                                                            : "Đang lưu thay đổi khác"
                                                    }
                                                />
                                            )}
                                            <IconActionButton
                                                label="Xoá ảnh"
                                                icon={Trash2}
                                                tone="danger"
                                                onClick={() => setDeleteTarget(banner)}
                                                disabled={busy}
                                                disabledReason="Đang lưu thay đổi khác"
                                            />
                                        </RowActions>
                                    </div>
                                </li>
                            );
                        })}
                    </ol>
                ) : (
                    <p className="rounded-xl border border-dashed border-[#EADDE2] px-4 py-8 text-center text-sm text-[#6B5A62]">
                        {previewAt
                            ? "Không có ảnh nào hiện ở thời điểm này."
                            : `Ô chưa có ảnh. ${FALLBACK_LABELS[slot.fallback]}.`}
                    </p>
                )}
            </div>

            <BannerDialog
                open={Boolean(dialog)}
                slot={slot}
                banner={dialog?.banner ?? null}
                slotBanners={banners}
                onClose={() => setDialog(null)}
                onSaved={onChanged}
            />
            <ConfirmDialog
                open={Boolean(deleteTarget)}
                trapFocus
                title="Xoá ảnh"
                description={`"${deleteTarget?.title || "Ảnh này"}" sẽ bị xoá khỏi ô ${slot.label} và không khôi phục được.`}
                confirmLabel="Xoá"
                danger
                isLoading={busyId !== null && busyId === deleteTarget?._id}
                onClose={() => setDeleteTarget(null)}
                onConfirm={() => void confirmDelete()}
            />
        </section>
    );
}
