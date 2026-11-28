// Nhãn và cách trình bày dùng chung của tính năng "Phân tích da".
import type { RegionId, SkinResult } from "../../types/skin";
import type { PhotoKind } from "./photo";

export const MAX_SKIN_PHOTOS = 3;

export const SKIN_LOGIN_HREF = "/login?redirect=/skin";

export const KIND_LABEL: Record<PhotoKind, string> = {
    front: "Nhìn thẳng",
    left: "Nghiêng trái",
    right: "Nghiêng phải",
    closeup: "Cận da",
    many_faces: "Nhiều người",
    unreadable: "Lỗi ảnh",
};

const STORED_PHOTO_LABEL: Record<string, string> = {
    front: "Nhìn thẳng",
    left: "Nghiêng trái",
    right: "Nghiêng phải",
};

/** Nhãn của một ảnh đã phân tích theo tên máy chủ đặt: front, left, right, close-1… */
export const photoLabel = (name: string) =>
    STORED_PHOTO_LABEL[name] || (name.startsWith("close-") ? "Cận da" : name);

export const REGION_LABEL: Record<RegionId, string> = {
    forehead: "Trán",
    nose: "Mũi",
    right_cheek: "Má phải",
    left_cheek: "Má trái",
    chin: "Cằm",
};

/** Mức độ dạng 0–3 vạch: không giả vờ chính xác tới từng nốt (AI có thể bỏ sót nốt nhỏ). */
const LEVEL_STEPS: Record<string, number> = {
    "không thấy rõ": 0,
    "chưa chắc chắn": 0,
    ít: 1,
    nhẹ: 1,
    vừa: 2,
    nhiều: 3,
    nặng: 3,
    "rất nhiều": 3,
};

export const levelSteps = (level: string) => LEVEL_STEPS[level] ?? 0;

/** Mức mụn mà Bộ Y tế khuyên gặp bác sĩ; dưới mức này, lời khuyên đi khám là vì có nang / cục. */
export const DOCTOR_ACNE_LEVELS = ["vừa", "nặng", "nhiều", "rất nhiều"];

export const formatVnd = (value: number) =>
    `${Number(value || 0).toLocaleString("vi-VN")} đ`;

export function formatSkinDate(iso: string): string {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "--";
    return new Intl.DateTimeFormat("vi-VN", {
        day: "numeric",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    }).format(date);
}

export const capitalize = (text: string) =>
    text ? `${text.charAt(0).toUpperCase()}${text.slice(1)}` : text;

export const ROUTINE_BUDGETS: { value: number | null; label: string }[] = [
    { value: null, label: "Không giới hạn" },
    { value: 200_000, label: "Dưới 200.000 đ" },
    { value: 400_000, label: "Dưới 400.000 đ" },
    { value: 700_000, label: "Dưới 700.000 đ" },
];

export type MetricId = "acne" | "redness" | "wrinkle" | "oil" | "sensitive";

export interface MetricTile {
    id: MetricId;
    name: string;
    level: string;
    detail: string;
    basis: "Đo từ ảnh" | "Từ câu trả lời" | "Ảnh + câu trả lời";
    /** Không thấy vấn đề ở chỉ số này. */
    muted: boolean;
}

const isRegionId = (value: string): value is RegionId => value in REGION_LABEL;

/** Năm ô chỉ số của kết quả: mụn, độ đỏ, nếp nhăn (đo từ ảnh), dầu / ẩm và độ nhạy cảm (chủ yếu từ câu trả lời). */
export function metricTiles(result: SkinResult): MetricTile[] {
    const concerns = result.concerns || [];
    const find = (id: string) => concerns.find((concern) => concern.id === id);
    const lowDetail = result.capture?.detail === "low";

    const acne = find("acne");
    const acneWhere = Object.entries(acne?.regions || {})
        .filter((entry): entry is [RegionId, string] =>
            Boolean(entry[1]) && isRegionId(entry[0]),
        )
        .sort((a, b) => levelSteps(b[1]) - levelSteps(a[1]))
        .map(([region]) => REGION_LABEL[region].toLowerCase());
    const acneDetail = () => {
        if (!acne) {
            return lowDetail
                ? "Ảnh hơi ít chi tiết, có thể bỏ sót nốt nhỏ"
                : "Không thấy nốt mụn rõ";
        }
        if (acneWhere.length) {
            return `Nhiều nhất ở ${acneWhere.slice(0, 2).join(" và ")}`;
        }
        return acne.where?.includes("ảnh chụp cận")
            ? "Trên ảnh chụp cận da"
            : "Rải rác trên mặt";
    };

    const redness = find("redness");
    const wrinkle = find("wrinkle");
    const oil = find("oil");
    const dry = find("dry");
    const sensitive = find("sensitive") || find("reactive");
    const zoneT = result.zones?.T;
    const zoneU = result.zones?.U;
    const fromPhoto = [zoneT, zoneU].filter((zone) => zone?.basis === "ảnh")
        .length;

    return [
        {
            id: "acne",
            name: "Mụn",
            level: acne
                ? acne.level
                : lowDetail
                  ? "chưa chắc chắn"
                  : "không thấy rõ",
            detail: acneDetail(),
            basis: "Đo từ ảnh",
            muted: !acne,
        },
        {
            id: "redness",
            name: "Vùng da đỏ",
            level: redness ? redness.level : "không thấy rõ",
            detail: redness
                ? redness.where?.length
                    ? `Ở ${redness.where.join(" và ")}`
                    : redness.label
                : "Màu da đều so với khuôn mặt mẫu",
            basis: "Đo từ ảnh",
            muted: !redness,
        },
        {
            id: "wrinkle",
            name: "Nếp nhăn",
            level: wrinkle ? wrinkle.level : "không thấy rõ",
            detail: wrinkle
                ? wrinkle.where?.length
                    ? `Ở ${wrinkle.where.join(", ")}`
                    : wrinkle.label
                : "Ít hơn phần lớn khuôn mặt mẫu",
            basis: "Đo từ ảnh",
            muted: !wrinkle,
        },
        {
            id: "oil",
            name: "Dầu và độ ẩm",
            level: oil ? oil.level : dry ? dry.level : "ít",
            detail:
                zoneT && zoneU
                    ? `Vùng chữ T ${zoneT.label} · vùng má ${zoneU.label}`
                    : oil?.label || dry?.label || "Chưa thấy dấu hiệu rõ",
            basis:
                fromPhoto === 2
                    ? "Đo từ ảnh"
                    : fromPhoto === 1
                      ? "Ảnh + câu trả lời"
                      : "Từ câu trả lời",
            muted: !oil && !dry,
        },
        {
            id: "sensitive",
            name: "Độ nhạy cảm",
            level: sensitive ? sensitive.level : "ít",
            detail: sensitive ? sensitive.label : "Ít khi kích ứng",
            basis: "Từ câu trả lời",
            muted: !sensitive,
        },
    ];
}
