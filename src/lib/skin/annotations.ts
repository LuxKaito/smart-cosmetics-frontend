// Khoanh vùng trên ảnh đã phân tích: tổn thương mô hình tìm thấy (khung) và vết thâm đo bằng màu (đường viền), theo từng ảnh.
// Nhóm tổn thương khớp đúng 4 nhóm của kết quả (SkinLesionGroups) để số trên ảnh khớp số trong báo cáo.
import type { RegionId, SkinAnalysis, SkinDetection, SkinMark, SkinRegionPolygons, SkinResult } from "../../types/skin";

export type AnnotationGroupId = "comedo" | "inflamed" | "nodule" | "scar" | "acne" | "wrinkle" | "red" | "dark";

export interface AnnotationGroup {
    id: AnnotationGroupId;
    label: string;
    /** Màu nét vẽ, đủ tương phản trên nền da. */
    color: string;
    /** Loại tổn thương của mô hình thuộc nhóm; vết thâm thì là kind của SkinMark. */
    kinds: string[];
    /** Vết thâm đo bằng màu: chỉ để tham khảo, không dùng để kết luận. */
    reference?: boolean;
}

export const ANNOTATION_GROUPS: AnnotationGroup[] = [
    { id: "comedo", label: "Nhân mụn (đầu trắng, đầu đen)", color: "#F5C400", kinds: ["closed_comedo", "open_comedo"] },
    { id: "inflamed", label: "Mụn viêm (sẩn, mủ)", color: "#FF2D6F", kinds: ["papule", "pustule"] },
    { id: "nodule", label: "Nang / cục", color: "#9B5CFF", kinds: ["nodule"] },
    { id: "scar", label: "Sẹo (lõm, lồi) — ước tính", color: "#00C2FF", kinds: ["atrophic_scar", "hypertrophic_scar"] },
    // lần phân tích làm bằng mô hình cũ (một lớp "acne", chưa tách loại)
    { id: "acne", label: "Nốt mụn", color: "#FF2D6F", kinds: ["acne"] },
    { id: "wrinkle", label: "Nếp nhăn", color: "#22E3A0", kinds: ["wrinkle"] },
    { id: "red", label: "Thâm đỏ", color: "#FF8A00", kinds: ["red"], reference: true },
    { id: "dark", label: "Thâm đen", color: "#8D5A2B", kinds: ["dark"], reference: true },
];

/** Vòng khoanh quanh một nốt (khung chuẩn hoá theo ảnh, `aspect` = rộng / cao của ảnh): ôm theo từng chiều của khung, rộng
 *  hơn một chút và có cỡ tối thiểu để nốt nhỏ vẫn thấy rõ. Khung dẹt (rãnh, nếp) ra elip dẹt chứ không thành vòng tròn to. */
export function lesionEllipse([x1, y1, x2, y2]: [number, number, number, number], aspect: number) {
    const rx = Math.max(0.012, ((x2 - x1) / 2) * 1.2);
    const ry = Math.max(0.012 * aspect, ((y2 - y1) / 2) * 1.2);
    return { cx: (x1 + x2) / 2, cy: (y1 + y2) / 2, rx, ry };
}

const GROUP_OF_KIND = new Map(ANNOTATION_GROUPS.flatMap((group) => group.kinds.map((kind) => [kind, group] as const)));

export const groupOf = (kind: string): AnnotationGroup | undefined => GROUP_OF_KIND.get(kind);

export interface PhotoAnnotations {
    lesions: SkinDetection[];
    marks: SkinMark[];
    /** Nếp nhăn mô hình tô (chỉ ảnh thẳng): mỗi nếp là một đường gấp khúc. */
    wrinkles: number[][][];
}

/** Tổn thương và vết thâm của một ảnh (front / left / right / close-N) trong kết quả phân tích. */
export function photoAnnotations(analysis: SkinAnalysis, pose: string): PhotoAnnotations {
    const measures = analysis.measures ?? {};
    let lesions: SkinDetection[] = [];
    if (pose === "front") lesions = analysis.detections ?? [];
    else if (pose.startsWith("close-")) lesions = measures.closeups?.[Number(pose.slice(6)) - 1]?.detections ?? [];
    else lesions = measures.sides?.[pose]?.detections ?? [];
    return {
        lesions: lesions.filter((item) => groupOf(item.kind) && item.box?.length === 4),
        marks: (measures.marks?.[pose] ?? []).filter((mark) => groupOf(mark.kind) && mark.outline?.length >= 3),
        wrinkles: pose === "front" ? (measures.wrinkles?.lines ?? []).filter((line) => line.length >= 2) : [],
    };
}

/** Số khoanh của từng nhóm trên một ảnh. */
export function countByGroup({ lesions, marks, wrinkles }: PhotoAnnotations): Record<AnnotationGroupId, number> {
    const counts = Object.fromEntries(ANNOTATION_GROUPS.map((group) => [group.id, 0])) as Record<AnnotationGroupId, number>;
    counts.wrinkle = wrinkles.length;
    for (const item of [...lesions, ...marks]) {
        const group = groupOf(item.kind);
        if (group) counts[group.id] += 1;
    }
    return counts;
}

/** Đường viền vết thâm dạng thuộc tính `points` của SVG trong hệ toạ độ 0–1. */
export const outlinePoints = (outline: number[][]) => outline.map(([x, y]) => `${x},${y}`).join(" ");

/** Thứ tự vùng da trên mặt, từ trên xuống. */
export const REGION_ORDER: RegionId[] = ["forehead", "nose", "left_cheek", "right_cheek", "chin"];

/** Loại tổn thương không tính là mụn (báo cáo đếm mụn theo vùng không gồm sẹo). */
const NOT_ACNE = new Set(["atrophic_scar", "hypertrophic_scar"]);

/** Đường viền 5 vùng da của một ảnh: ảnh thẳng và ảnh nghiêng có, ảnh cận da không có. */
export function photoRegions(analysis: SkinAnalysis, pose: string): SkinRegionPolygons {
    if (pose === "front") return analysis.regions ?? {};
    if (pose.startsWith("close-")) return {};
    return analysis.measures?.sides?.[pose]?.regions ?? {};
}

/** Số nốt mụn (không tính sẹo) theo từng vùng trên một ảnh, cùng cách đếm với `acne_by_region` của báo cáo. */
export function acneByRegion(lesions: SkinDetection[]): Partial<Record<RegionId, number>> {
    const out: Partial<Record<RegionId, number>> = {};
    for (const lesion of lesions) {
        if (NOT_ACNE.has(lesion.kind) || !REGION_ORDER.includes(lesion.region as RegionId)) continue;
        const region = lesion.region as RegionId;
        out[region] = (out[region] ?? 0) + 1;
    }
    return out;
}

/** Tâm của một đa giác (trung bình các đỉnh), để đặt nhãn tên vùng lên ảnh. */
export function centroid(points: number[][]): [number, number] {
    const n = points.length || 1;
    return [points.reduce((sum, [x]) => sum + x, 0) / n, points.reduce((sum, [, y]) => sum + y, 0) / n];
}

/** Thẻ xem theo từng vấn đề da: mỗi thẻ chỉ vẽ lớp của vấn đề đó lên ảnh (bản đồ riêng cho từng vấn đề). */
export type ConcernTabId = "all" | "acne" | "scar" | "marks" | "wrinkle" | "redness" | "oil";

export interface ConcernTab {
    id: ConcernTabId;
    label: string;
    /** Nhóm đánh dấu vẽ trong thẻ; Đỏ da / Dầu tô màu theo vùng thay vì đánh dấu từng điểm. */
    groups: AnnotationGroupId[];
}

export const CONCERN_TABS: ConcernTab[] = [
    { id: "all", label: "Tất cả", groups: ["comedo", "inflamed", "nodule", "acne", "scar", "wrinkle", "red", "dark"] },
    { id: "acne", label: "Mụn", groups: ["comedo", "inflamed", "nodule", "acne"] },
    { id: "scar", label: "Sẹo", groups: ["scar"] },
    { id: "marks", label: "Thâm", groups: ["red", "dark"] },
    { id: "wrinkle", label: "Nếp nhăn", groups: ["wrinkle"] },
    { id: "redness", label: "Đỏ da", groups: [] },
    { id: "oil", label: "Dầu / khô", groups: [] },
];

export interface ZoneTint {
    color: string;
    /** Độ đậm của màu tô (0–1) theo mức. */
    opacity: number;
    label: string;
}

const T_ZONE: RegionId[] = ["forehead", "nose", "chin"];
const U_ZONE: RegionId[] = ["left_cheek", "right_cheek"];
const strength = (level: string) => (level === "nhiều" ? 0.42 : 0.26);

/** Màu tô từng vùng cho thẻ Đỏ da (theo kết luận "Đỏ da": hai má / mũi) và Dầu / khô (vùng chữ T, vùng má theo nhận định
 *  của kết quả). Thẻ khác không tô vùng. */
export function zoneTints(result: SkinResult | null | undefined, tab: ConcernTabId): Partial<Record<RegionId, ZoneTint>> {
    const out: Partial<Record<RegionId, ZoneTint>> = {};
    if (!result) return out;
    if (tab === "redness") {
        const red = (result.concerns || []).find((concern) => concern.id === "redness");
        if (!red) return out;
        const where = (red.where || []).join(" ");
        const tint = { color: "#FF3B3B", opacity: strength(red.level), label: `Đỏ ${red.level}` };
        if (where.includes("má")) U_ZONE.forEach((region) => (out[region] = tint));
        if (where.includes("mũi")) out.nose = tint;
    }
    if (tab === "oil" && result.zones) {
        const paint = (label: string, regions: RegionId[]) => {
            if (label === "dầu") regions.forEach((region) => (out[region] = { color: "#F5A400", opacity: 0.34, label: "Dầu" }));
            if (label === "khô") regions.forEach((region) => (out[region] = { color: "#2FA8FF", opacity: 0.3, label: "Khô" }));
        };
        paint(result.zones.T?.label, T_ZONE);
        paint(result.zones.U?.label, U_ZONE);
    }
    return out;
}
