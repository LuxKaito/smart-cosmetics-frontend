"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ChevronRight, History, LogIn, RefreshCw, Trash2 } from "lucide-react";
import {
    capitalize,
    formatSkinDate,
    photoLabel,
} from "../../lib/skin/labels";
import {
    deleteSkinAnalysis,
    fetchSkinHistory,
    SkinApiError,
} from "../../services/skinService";
import { useAuthStore } from "../../stores/authStore";
import LoginPromptButton from "../auth/LoginPromptButton";
import type { SkinHistoryItem } from "../../types/skin";
import {
    SKIN_BTN_GHOST,
    SKIN_BTN_PRIMARY,
    SKIN_BTN_SECONDARY,
    SKIN_CARD,
    SkinMessage,
    SkinSpinner,
} from "./SkinUi";
import StoredPhoto from "./StoredPhoto";

// Mỗi ảnh đã lưu là một lần tải riêng (cần cookie), nên chỉ hiện vài dòng đầu; khách bấm mới hiện hết.
const FIRST_ROWS = 5;

type HistoryState =
    | { status: "idle" }
    | { status: "loading" }
    | { status: "error"; message: string }
    | { status: "ready"; owner: string; items: SkinHistoryItem[] };

const lowerFirst = (text: string) =>
    text ? `${text.charAt(0).toLowerCase()}${text.slice(1)}` : text;

/** Lịch sử phân tích da của khách đã đăng nhập (GET /ai/skin/analyses): mở lại từng kết quả hoặc xoá.
 *  Khách chưa đăng nhập thấy lời mời đăng nhập. Trạng thái đăng nhập đọc từ store nên khối tự tải
 *  khi /auth/me trả về sau lúc trang đã hiện. */
export default function SkinHistoryList({
    reloadKey = 0,
    onDeleted,
}: {
    /** Đổi giá trị để tải lại (vừa có kết quả mới, vừa xoá ở nơi khác). */
    reloadKey?: number;
    /** Báo cho trang biết mã vừa xoá, phòng khi kết quả đó đang hiện trên màn hình. */
    onDeleted?: (analysisId: string) => void;
}) {
    const user = useAuthStore((state) => state.user);
    const hydrated = useAuthStore((state) => state.hydrated);
    const userKey = user?._id || user?.email || "";
    const [state, setState] = useState<HistoryState>({ status: "idle" });
    const [attempt, setAttempt] = useState(0);
    const [showAll, setShowAll] = useState(false);
    const [deletingId, setDeletingId] = useState("");

    useEffect(() => {
        if (!userKey) {
            // Đăng xuất (hoặc chưa đăng nhập): không giữ lại dữ liệu của tài khoản trước.
            setState({ status: "idle" });
            return;
        }
        let active = true;
        // Tải lại của cùng tài khoản thì giữ danh sách đang hiện, tránh nháy khối;
        // đổi tài khoản thì bỏ ngay danh sách của tài khoản trước.
        setState((current) =>
            current.status === "ready" && current.owner === userKey
                ? current
                : { status: "loading" },
        );
        fetchSkinHistory()
            .then((data) => {
                if (!active) return;
                setState({
                    status: "ready",
                    owner: userKey,
                    items: Array.isArray(data?.analyses) ? data.analyses : [],
                });
            })
            .catch((caught: unknown) => {
                if (!active) return;
                setState({
                    status: "error",
                    message:
                        caught instanceof SkinApiError
                            ? caught.message
                            : "Chưa tải được lịch sử phân tích da. Bạn thử lại nhé.",
                });
            });
        return () => {
            active = false;
        };
        // `user` nằm trong danh sách phụ thuộc dù thân effect chỉ dùng `userKey`: /auth/me trả về sau khi trang đã hiện
        // (có thể vừa làm mới phiên) và đặt lại `user`, lúc đó tải lại để không kẹt ở kết quả của lần gọi quá sớm.
    }, [user, userKey, reloadKey, attempt]);

    const handleDelete = async (item: SkinHistoryItem) => {
        if (
            !window.confirm(
                "Xoá lần phân tích da này? Ảnh đã lưu cũng bị xoá.",
            )
        ) {
            return;
        }
        setDeletingId(item.analysis_id);
        try {
            await deleteSkinAnalysis(item.analysis_id);
            setState((current) =>
                current.status === "ready"
                    ? {
                          ...current,
                          items: current.items.filter(
                              (row) => row.analysis_id !== item.analysis_id,
                          ),
                      }
                    : current,
            );
            toast.success("Đã xoá lần phân tích da.");
            onDeleted?.(item.analysis_id);
        } catch (caught) {
            toast.error(
                caught instanceof SkinApiError
                    ? caught.message
                    : "Chưa xoá được, bạn thử lại nhé.",
            );
        } finally {
            setDeletingId("");
        }
    };

    // Chưa đọc xong trạng thái đăng nhập: chưa hiện gì để khỏi nháy lời mời đăng nhập với khách đã đăng nhập.
    if (!hydrated) return null;

    const heading = (
        <h2
            id="skin-history"
            className="m-0 flex items-center gap-2 text-xl font-bold text-[#2B1B24]">
            <History className="h-5 w-5 text-[#F999B7]" aria-hidden="true" />
            Lịch sử phân tích da
        </h2>
    );

    if (!userKey) {
        return (
            <section className={SKIN_CARD} aria-labelledby="skin-history">
                {heading}
                <p className="mt-2 text-sm leading-relaxed text-[#7A6A70]">
                    Bạn chưa đăng nhập nên kết quả chỉ được giữ tạm trong 24
                    giờ. Đăng nhập để các lần phân tích được lưu vào tài khoản
                    và xem lại ở đây.
                </p>
                <LoginPromptButton
                    reason="skin"
                    className={`mt-4 ${SKIN_BTN_PRIMARY}`}>
                    <LogIn className="h-4 w-4" aria-hidden="true" />
                    Đăng nhập
                </LoginPromptButton>
            </section>
        );
    }

    const items = state.status === "ready" ? state.items : [];
    const visible = showAll ? items : items.slice(0, FIRST_ROWS);

    return (
        <section className={SKIN_CARD} aria-labelledby="skin-history">
            {heading}
            <p className="mt-1 text-sm leading-relaxed text-[#7A6A70]">
                Mỗi lần phân tích là một mốc. Dùng routine đều đặn rồi phân tích
                lại sau khoảng một tuần, chụp cùng chỗ sáng và cùng tư thế để so
                sánh.
            </p>

            {state.status === "idle" || state.status === "loading" ? (
                <p
                    role="status"
                    className="mt-4 flex items-center gap-2 text-sm text-[#7A6A70]">
                    <SkinSpinner />
                    Đang tải lịch sử…
                </p>
            ) : null}

            {state.status === "error" ? (
                <div className="mt-4 space-y-3">
                    <SkinMessage>{state.message}</SkinMessage>
                    <button
                        type="button"
                        onClick={() => setAttempt((current) => current + 1)}
                        className={SKIN_BTN_SECONDARY}>
                        <RefreshCw className="h-4 w-4" aria-hidden="true" />
                        Thử lại
                    </button>
                </div>
            ) : null}

            {state.status === "ready" && items.length === 0 ? (
                <p className="mt-4 rounded-2xl border border-[#FFD4E1] bg-[#FFF7FA] px-4 py-5 text-sm text-[#5F5056]">
                    Chưa có lần phân tích nào. Phân tích da lần đầu để có mốc so
                    sánh và routine riêng cho bạn.
                </p>
            ) : null}

            {visible.length > 0 ? (
                <ol className="mt-4 list-none space-y-3 p-0">
                    {visible.map((item) => (
                        <HistoryRow
                            key={item.analysis_id}
                            item={item}
                            deleting={deletingId === item.analysis_id}
                            onDelete={() => void handleDelete(item)}
                        />
                    ))}
                </ol>
            ) : null}

            {items.length > FIRST_ROWS ? (
                <button
                    type="button"
                    onClick={() => setShowAll((current) => !current)}
                    aria-expanded={showAll}
                    className={`mt-3 ${SKIN_BTN_GHOST}`}>
                    {showAll
                        ? "Thu gọn"
                        : `Xem tất cả ${items.length} lần phân tích`}
                </button>
            ) : null}
        </section>
    );
}

function HistoryRow({
    item,
    deleting,
    onDelete,
}: {
    item: SkinHistoryItem;
    deleting: boolean;
    onDelete: () => void;
}) {
    const photos = item.photos || [];
    const firstPhoto = photos[0];
    const otherConcerns = (item.concerns || [])
        .filter((concern) => concern.id !== "acne")
        .map((concern) => lowerFirst(concern.label));
    const details = [
        item.acne_level ? `Mụn ${item.acne_level}` : "",
        ...otherConcerns,
    ].filter(Boolean);
    const href = `/skin/report/${encodeURIComponent(item.analysis_id)}`;

    return (
        <li className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#FFD4E1] bg-white p-3 sm:flex-nowrap sm:p-4">
            {item.has_photo && firstPhoto ? (
                <StoredPhoto
                    analysisId={item.analysis_id}
                    pose={firstPhoto}
                    alt={`Ảnh ${photoLabel(firstPhoto).toLowerCase()}`}
                    className="h-20 w-16 shrink-0 rounded-xl"
                />
            ) : null}
            <div className="min-w-0 flex-1 basis-48">
                <p className="text-xs text-[#7A6A70]">
                    {formatSkinDate(item.created_at)}
                </p>
                <Link
                    href={href}
                    className="mt-0.5 block text-base font-bold text-[#2B1B24] hover:text-[#B14063] hover:underline">
                    {item.display_type
                        ? capitalize(item.display_type)
                        : "Kết quả phân tích da"}
                </Link>
                {details.length > 0 ? (
                    <p className="mt-0.5 text-sm text-[#7A6A70]">
                        {details.join("; ")}
                    </p>
                ) : null}
                <p className="mt-0.5 text-xs text-[#7A6A70]">
                    {photos.length} ảnh
                    {item.has_photo ? "" : " · không lưu ảnh"}
                </p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
                <Link href={href} className={SKIN_BTN_SECONDARY}>
                    Xem lại
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <button
                    type="button"
                    onClick={onDelete}
                    disabled={deleting}
                    aria-label={`Xoá lần phân tích ngày ${formatSkinDate(item.created_at)}`}
                    className={SKIN_BTN_GHOST}>
                    {deleting ? (
                        <SkinSpinner />
                    ) : (
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                    )}
                </button>
            </div>
        </li>
    );
}
