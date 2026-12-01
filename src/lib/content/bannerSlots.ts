// Luật hiển thị banner / bài viết theo thời gian, chép đúng `banner-slots.ts` của catalog: khoảng hiển thị là
// [startsAt, endsAt), null = không giới hạn ở đầu đó. Dùng khi API cũ chưa trả `displayStatus`, cho ô "Xem như ngày" của
// trang quản trị và để lọc phòng hờ ở trang chủ. Giờ hiển thị / nhập luôn theo giờ Việt Nam (UTC+7, không đổi giờ mùa hè).
import { getApiErrorInfo, getErrorMessage } from "../errors";
import type { AdminBannerPosition, BannerDisplayStatus, PostDisplayStatus } from "../../types/content";

export type ScheduleWindow = { startsAt: string | null; endsAt: string | null };

const time = (value: string | null | undefined): number | null => {
    if (!value) return null;
    const ms = new Date(value).getTime();
    return Number.isNaN(ms) ? null : ms;
};

/** LIVE khi bật và `startsAt <= now < endsAt` (đầu nào null thì bỏ qua đầu đó). */
export function bannerDisplayStatus(
    banner: ScheduleWindow & { isActive: boolean },
    now: Date = new Date(),
): BannerDisplayStatus {
    if (!banner.isActive) return "DISABLED";
    const at = now.getTime();
    const start = time(banner.startsAt);
    const end = time(banner.endsAt);
    if (start !== null && start > at) return "SCHEDULED";
    if (end !== null && end <= at) return "EXPIRED";
    return "LIVE";
}

/** Hai khoảng [start, end) có giao nhau không; null là vô hạn. Nối tiếp nhau (end của A = start của B) thì không giao. */
export function windowsOverlap(a: ScheduleWindow, b: ScheduleWindow): boolean {
    const aStart = time(a.startsAt) ?? -Infinity;
    const aEnd = time(a.endsAt) ?? Infinity;
    const bStart = time(b.startsAt) ?? -Infinity;
    const bEnd = time(b.endsAt) ?? Infinity;
    return aStart < bEnd && bStart < aEnd;
}

/**
 * Số banner hiện cùng lúc nhiều nhất trong khoảng của `target`, chỉ tính từ `now` trở đi (banner đã hết giờ không
 * chiếm chỗ), giống cách catalog kiểm giới hạn ô khi bật / tạo banner. `others` là các banner khác đang bật của ô.
 */
export function maxConcurrentLive(target: ScheduleWindow, others: ScheduleWindow[], now: Date = new Date()): number {
    const from = Math.max(time(target.startsAt) ?? -Infinity, now.getTime());
    const to = time(target.endsAt) ?? Infinity;
    if (from >= to) return 0;
    const windows = others
        .map((item) => ({ start: time(item.startsAt) ?? -Infinity, end: time(item.endsAt) ?? Infinity }))
        .filter((item) => item.start < to && item.end > from);
    // Số đang hiện chỉ tăng ở đầu khoảng: đủ xét `from` và các lúc bắt đầu nằm trong khoảng.
    const points = [from, ...windows.map((item) => item.start).filter((start) => start > from && start < to)];
    return points.reduce(
        (max, at) => Math.max(max, windows.filter((item) => item.start <= at && item.end > at).length),
        0,
    );
}

/** Trạng thái của bài: nháp · đã đăng nhưng ngày đăng ở tương lai (lên lịch) · đã đăng. */
export function postDisplayStatus(
    post: { status: string; publishedAt?: string | null },
    now: Date = new Date(),
): PostDisplayStatus {
    if (post.status !== "PUBLISHED") return "DRAFT";
    const published = time(post.publishedAt);
    return published !== null && published > now.getTime() ? "SCHEDULED" : "PUBLISHED";
}

export const BANNER_STATUS_LABELS: Record<BannerDisplayStatus, string> = {
    LIVE: "Đang hiện",
    SCHEDULED: "Lên lịch",
    EXPIRED: "Hết hạn",
    DISABLED: "Đã tắt",
};

export const BANNER_STATUS_TONES: Record<BannerDisplayStatus, "green" | "blue" | "gray" | "orange"> = {
    LIVE: "green",
    SCHEDULED: "blue",
    EXPIRED: "orange",
    DISABLED: "gray",
};

/** Tên ngắn của vị trí khi API ô chưa có (bảng cũ, thông báo lỗi). */
export const BANNER_POSITION_LABELS: Record<AdminBannerPosition, string> = {
    HERO: "Băng chuyền chính",
    PROMO: "Ô ưu đãi cạnh băng chuyền",
    HOT: "LuxBerry có gì HOT?",
    BESTSELLER: "Top bán chạy",
    BRAND: "Thương hiệu nổi bật",
};

/** Gợi ý khi ô đang đủ ảnh: vẫn thêm được ảnh hẹn giờ thay thế (backend kiểm giao nhau, trả 409 nếu vẫn đầy). */
export const SLOT_FULL_HINT =
    "Ô đang đủ ảnh: ảnh mới cần hẹn giờ bắt đầu sau khi một ảnh đang hiện kết thúc (hoặc tắt bớt một ảnh)";

// ---------- Giờ Việt Nam ----------

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const LOCAL_INPUT = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

/** ISO → giá trị của ô `datetime-local` theo giờ Việt Nam ("2026-12-01T08:00"); rỗng nếu không có / sai. */
export function toVnInputValue(iso: string | null | undefined): string {
    const ms = time(iso);
    if (ms === null) return "";
    return new Date(ms + VN_OFFSET_MS).toISOString().slice(0, 16);
}

/** Giá trị ô `datetime-local` (giờ Việt Nam) → ISO; rỗng / sai thì null. Không dùng `new Date(chuỗi)` (giờ của máy). */
export function fromVnInputValue(value: string): string | null {
    if (!LOCAL_INPUT.test(value)) return null;
    const ms = new Date(`${value}:00+07:00`).getTime();
    return Number.isNaN(ms) ? null : new Date(ms).toISOString();
}

/** "dd/MM HH:mm" theo giờ Việt Nam (thêm "/yyyy" khi khác năm hiện tại). */
export function formatVnShort(iso: string | null | undefined, now: Date = new Date()): string {
    const ms = time(iso);
    if (ms === null) return "";
    const local = new Date(ms + VN_OFFSET_MS).toISOString();
    const thisYear = new Date(now.getTime() + VN_OFFSET_MS).toISOString().slice(0, 4);
    const [year, month, day] = [local.slice(0, 4), local.slice(5, 7), local.slice(8, 10)];
    return `${day}/${month}${year === thisYear ? "" : `/${year}`} ${local.slice(11, 16)}`;
}

/** Mô tả khoảng hiển thị: "Từ 01/12 08:00 đến 31/12 23:59", "Không giới hạn thời gian"… */
export function describeWindow(window: ScheduleWindow, now: Date = new Date()): string {
    const start = formatVnShort(window.startsAt, now);
    const end = formatVnShort(window.endsAt, now);
    if (start && end) return `${start} → ${end}`;
    if (start) return `Từ ${start}`;
    if (end) return `Đến ${end}`;
    return "Không giới hạn thời gian";
}

// ---------- Lỗi của API banner / ghim bài ----------

/** Câu tiếng Việt cho lỗi lưu banner (mã của catalog), `slotLimit` dùng khi lỗi ô đầy không kèm `limit`. */
export function bannerErrorMessage(error: unknown, slotLimit?: number): string {
    const { code, details, status } = getApiErrorInfo(error);
    if (code === "BANNER_SLOT_FULL" || (!code && status === 409)) {
        const limit = Number(details.limit) || slotLimit;
        return `Ô đã đủ ${limit ?? "số"} ảnh trong khoảng thời gian này — tắt hoặc hẹn giờ ảnh khác.`;
    }
    if (code === "BANNER_SCHEDULE_INVALID") return "Thời gian kết thúc phải sau thời gian bắt đầu.";
    if (code === "BANNER_LINK_INVALID") {
        return "Liên kết không hợp lệ: thẻ HOT cần một danh mục hoặc thương hiệu có thật, ảnh Top bán chạy cần một tab có thật.";
    }
    if (code === "BANNER_TAB_TAKEN") {
        return "Tab này đã có ảnh hiện trong khoảng thời gian đã chọn — tắt hoặc hẹn giờ ảnh kia trước.";
    }
    return getErrorMessage(error, "Không lưu được banner.");
}

/** Câu tiếng Việt cho lỗi ghim bài. */
export function postPinsErrorMessage(error: unknown): string {
    const { code } = getApiErrorInfo(error);
    if (code === "POST_PINS_INVALID") {
        return "Chỉ ghim được tối đa 8 bài đã đăng và không phải bài chính sách.";
    }
    return getErrorMessage(error, "Không cập nhật được bài ghim.");
}
