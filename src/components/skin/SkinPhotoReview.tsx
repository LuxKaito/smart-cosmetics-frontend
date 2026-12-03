"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Eye, EyeOff, Maximize2, X } from "lucide-react";
import {
    acneByRegion,
    ANNOTATION_GROUPS,
    centroid,
    CONCERN_TABS,
    countByGroup,
    groupOf,
    outlinePoints,
    photoAnnotations,
    photoRegions,
    REGION_ORDER,
    zoneTints,
    type AnnotationGroupId,
    type ConcernTab,
    type ConcernTabId,
    type PhotoAnnotations,
    type ZoneTint,
} from "../../lib/skin/annotations";
import { capitalize, photoLabel, REGION_LABEL } from "../../lib/skin/labels";
import type { RegionId, SkinAnalysis, SkinRegionPolygons, SkinResult } from "../../types/skin";
import { PhotoPlaceholder, useStoredPhoto } from "./StoredPhoto";

type Visible = Record<AnnotationGroupId, boolean>;

interface ShownPhoto {
    pose: string;
    /** Tên hiển thị; có từ 2 ảnh cận da thì đánh số (Cận da 1, Cận da 2). */
    label: string;
    /** Ảnh còn trong trình duyệt (vừa chụp); không có thì tải ảnh khách đã đồng ý lưu. */
    local?: string;
    annotations: PhotoAnnotations;
    regions: SkinRegionPolygons;
    counts: Record<AnnotationGroupId, number>;
}

/** Những gì vẽ lên ảnh lúc này: nhóm đánh dấu của thẻ đang chọn, màu tô vùng, vùng đang làm sáng, có hiện lớp vẽ không. */
interface Layers {
    groups: Set<AnnotationGroupId>;
    tints: Partial<Record<RegionId, ZoneTint>>;
    zones: boolean;
    activeZone: RegionId | null;
    show: boolean;
}

const ALL_ON = Object.fromEntries(ANNOTATION_GROUPS.map((group) => [group.id, true])) as Visible;

/** Vòng tròn quanh một nốt (khung chuẩn hoá theo ảnh): tròn thật theo pixel nhờ tỉ lệ ảnh `aspect` = rộng / cao, rộng hơn nốt
 *  một chút và có cỡ tối thiểu để nốt nhỏ vẫn thấy rõ. */
function lesionCircle([x1, y1, x2, y2]: [number, number, number, number], aspect: number) {
    const radius = Math.max(0.012, (Math.max(x2 - x1, (y2 - y1) / aspect) / 2) * 1.35);
    return { cx: (x1 + x2) / 2, cy: (y1 + y2) / 2, rx: radius, ry: radius * aspect };
}

const tabCount = (tab: ConcernTab, photo: ShownPhoto) => tab.groups.reduce((sum, id) => sum + photo.counts[id], 0);

/** Lớp vẽ đè (toạ độ chuẩn hoá 0–1 nên khớp ảnh ở mọi cỡ): màu tô vùng, viền vùng da, nếp nhăn, viền vết thâm, vòng tròn
 *  từng nốt. Đang chọn một vùng thì vùng đó sáng lên, phần ngoài mờ đi. */
function Overlay({ photo, layers, aspect }: { photo: ShownPhoto; layers: Layers; aspect: number }) {
    const { groups, tints, zones, activeZone } = layers;
    const dim = (region?: string) => (activeZone && region !== activeZone ? 0.3 : 1);
    const wrinkle = groupOf("wrinkle");
    return (
        <>
            <svg aria-hidden="true" viewBox="0 0 1 1" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full">
                {REGION_ORDER.map((region) => {
                    const points = photo.regions[region];
                    const tint = tints[region];
                    if (!points?.length || (!zones && !tint)) return null;
                    const active = region === activeZone;
                    return (
                        <polygon
                            key={region}
                            points={outlinePoints(points)}
                            fill={tint ? tint.color : active ? "#FFFFFF" : "none"}
                            fillOpacity={tint ? tint.opacity : active ? 0.22 : 0}
                            stroke={active ? "#A73458" : "#FFFFFF"}
                            strokeOpacity={zones || active ? (active ? 1 : 0.85) : 0}
                            strokeWidth={active ? 2.5 : 1.25}
                            strokeDasharray={active ? undefined : "5 4"}
                            opacity={dim(region)}
                            vectorEffect="non-scaling-stroke"
                        />
                    );
                })}
                {wrinkle && groups.has("wrinkle")
                    ? photo.annotations.wrinkles.map((line, index) => (
                          <polyline
                              key={`w-${index}`}
                              points={outlinePoints(line)}
                              fill="none"
                              stroke={wrinkle.color}
                              strokeWidth={2}
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              opacity={activeZone ? 0.3 : 0.9}
                              vectorEffect="non-scaling-stroke"
                          />
                      ))
                    : null}
                {photo.annotations.marks.map((mark, index) => {
                    const group = groupOf(mark.kind);
                    if (!group || !groups.has(group.id)) return null;
                    return (
                        <polygon
                            key={`m-${index}`}
                            points={outlinePoints(mark.outline)}
                            fill={group.color}
                            fillOpacity={0.14}
                            stroke={group.color}
                            strokeWidth={1.75}
                            strokeDasharray="4 3"
                            opacity={activeZone ? 0.3 : 1}
                            vectorEffect="non-scaling-stroke"
                        />
                    );
                })}
                {photo.annotations.lesions.map((lesion, index) => {
                    const group = groupOf(lesion.kind);
                    if (!group || !groups.has(group.id)) return null;
                    const circle = lesionCircle(lesion.box, aspect);
                    return (
                        <g key={`l-${index}`} opacity={dim(lesion.region)}>
                            <ellipse {...circle} fill="none" stroke="#000" strokeOpacity={0.45} strokeWidth={3.5} vectorEffect="non-scaling-stroke" />
                            <ellipse {...circle} fill="none" stroke={group.color} strokeWidth={2} vectorEffect="non-scaling-stroke" />
                        </g>
                    );
                })}
            </svg>
            {zones
                ? REGION_ORDER.map((region) => {
                      const points = photo.regions[region];
                      if (!points?.length) return null;
                      const [x, y] = centroid(points);
                      const active = region === activeZone;
                      const tint = tints[region];
                      return (
                          <span
                              key={region}
                              aria-hidden="true"
                              style={{ left: `${x * 100}%`, top: `${y * 100}%` }}
                              className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold shadow-sm ${
                                  active ? "bg-[#A73458] text-white" : "bg-white/85 text-[#2B1B24]"
                              } ${activeZone && !active ? "opacity-50" : ""}`}>
                              {REGION_LABEL[region]}
                              {tint ? ` · ${tint.label}` : ""}
                          </span>
                      );
                  })
                : null}
        </>
    );
}

/** Ảnh (trình duyệt hoặc đã lưu) kèm lớp vẽ; ảnh giữ đúng tỉ lệ gốc để dấu trùng chỗ. */
function AnnotatedImage({
    analysisId,
    photo,
    layers,
    imageClass,
}: {
    analysisId: string;
    photo: ShownPhoto;
    layers: Layers | null;
    imageClass: string;
}) {
    const stored = useStoredPhoto(analysisId, photo.pose, !photo.local);
    const src = photo.local || (stored.status === "ready" ? stored.url : "");
    const [aspect, setAspect] = useState(1);
    if (!src) {
        return <PhotoPlaceholder loading={stored.status === "loading"} className={`w-full rounded-xl ${layers ? "h-72" : "h-16"}`} />;
    }
    return (
        <span className="relative inline-block max-w-full align-middle">
            {/* eslint-disable-next-line @next/next/no-img-element -- ảnh data URL / object URL, không qua next/image */}
            <img
                src={src}
                alt={`Ảnh ${photo.label.toLowerCase()}`}
                className={`block w-auto max-w-full rounded-xl ${imageClass}`}
                onLoad={(event) => {
                    const { naturalWidth, naturalHeight } = event.currentTarget;
                    if (naturalWidth && naturalHeight) setAspect(naturalWidth / naturalHeight);
                }}
            />
            {layers?.show ? <Overlay photo={photo} layers={layers} aspect={aspect} /> : null}
        </span>
    );
}

/** Xem ảnh phóng to toàn màn hình, chuyển ảnh bằng nút hoặc phím mũi tên, Esc để đóng. */
function Lightbox({
    analysisId,
    photos,
    index,
    layers,
    title,
    onIndex,
    onClose,
}: {
    analysisId: string;
    photos: ShownPhoto[];
    index: number;
    layers: Layers;
    title: string;
    onIndex: (next: number) => void;
    onClose: () => void;
}) {
    const closeRef = useRef<HTMLButtonElement>(null);
    const photo = photos[index];
    const step = useCallback((delta: number) => onIndex((index + delta + photos.length) % photos.length), [index, photos.length, onIndex]);

    useEffect(() => {
        closeRef.current?.focus();
        const onKey = (event: KeyboardEvent) => {
            if (event.key === "Escape") onClose();
            if (photos.length > 1 && event.key === "ArrowRight") step(1);
            if (photos.length > 1 && event.key === "ArrowLeft") step(-1);
        };
        document.addEventListener("keydown", onKey);
        const overflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => {
            document.removeEventListener("keydown", onKey);
            document.body.style.overflow = overflow;
        };
    }, [onClose, photos.length, step]);

    const nav = "grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/15 text-white hover:bg-white/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white";
    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-label={`Ảnh ${photo.label.toLowerCase()}: ${title}`}
            className="fixed inset-0 z-[100] flex flex-col bg-[#120a0e]/95 p-3 sm:p-6"
            onClick={(event) => event.target === event.currentTarget && onClose()}>
            <div className="flex items-center justify-between gap-3 text-white">
                <p className="m-0 text-sm font-semibold">
                    {photo.label} · {title}
                    {photos.length > 1 ? <span className="font-normal text-white/70"> · {index + 1}/{photos.length}</span> : null}
                </p>
                <button ref={closeRef} type="button" onClick={onClose} aria-label="Đóng" className={nav}>
                    <X className="h-5 w-5" aria-hidden="true" />
                </button>
            </div>
            <div className="flex min-h-0 flex-1 items-center justify-center gap-2 py-3">
                {photos.length > 1 ? (
                    <button type="button" onClick={() => step(-1)} aria-label="Ảnh trước" className={nav}>
                        <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                    </button>
                ) : null}
                <div className="flex min-w-0 flex-1 justify-center">
                    <AnnotatedImage key={photo.pose} analysisId={analysisId} photo={photo} layers={layers} imageClass="max-h-[80vh]" />
                </div>
                {photos.length > 1 ? (
                    <button type="button" onClick={() => step(1)} aria-label="Ảnh sau" className={nav}>
                        <ChevronRight className="h-5 w-5" aria-hidden="true" />
                    </button>
                ) : null}
            </div>
        </div>
    );
}

/** Mục "Ảnh của bạn" của trang kết quả, xem theo từng vấn đề da (thẻ Mụn / Sẹo / Thâm / Nếp nhăn / Đỏ da / Dầu – khô, giống
 *  cách các công cụ phân tích da vẽ bản đồ riêng cho từng vấn đề): ảnh bên trái chỉ hiện lớp của thẻ đang chọn — vòng tròn từng
 *  nốt (màu theo loại, như nhãn của bộ dữ liệu bác sĩ đánh dấu), đường nếp nhăn, viền vết thâm, hoặc màu tô theo vùng; bên phải
 *  là mức độ, số đếm và từng vùng của đúng thẻ đó trên ảnh đang xem. Số theo từng ảnh vì báo cáo lấy ảnh thấy nhiều nhất cho
 *  mỗi loại, không cộng các góc. */
export default function SkinPhotoReview({
    analysis,
    result,
    localPhotos,
    compact = false,
}: {
    analysis: SkinAnalysis;
    result: SkinResult;
    /** Ảnh khách vừa chọn, cùng thứ tự với `analysis.photos`. */
    localPhotos?: string[];
    /** Trong khung chat: một cột, ảnh nhỏ hơn. */
    compact?: boolean;
}) {
    const photos = useMemo<ShownPhoto[]>(() => {
        const closeups = (analysis.photos || []).filter((pose) => pose.startsWith("close-")).length;
        return (analysis.photos || []).flatMap((pose, index) => {
            const local = localPhotos?.[index];
            if (!local && !analysis.has_photo) return [];
            const annotations = photoAnnotations(analysis, pose);
            const label = closeups > 1 && pose.startsWith("close-") ? `${photoLabel(pose)} ${pose.slice(6)}` : photoLabel(pose);
            return [{ pose, label, local, annotations, regions: photoRegions(analysis, pose), counts: countByGroup(annotations) }];
        });
    }, [analysis, localPhotos]);
    const hasZones = photos.some((photo) => Object.keys(photo.regions).length > 0);
    const tabs = useMemo(
        () =>
            CONCERN_TABS.filter((tab) => {
                if (tab.id === "redness" || tab.id === "oil") return hasZones && Object.keys(zoneTints(result, tab.id)).length > 0;
                if (tab.id === "all") return true;
                return photos.some((photo) => tabCount(tab, photo) > 0);
            }),
        [photos, result, hasZones],
    );
    const [tabId, setTabId] = useState<ConcernTabId>("all");
    const [selected, setSelected] = useState(0);
    const [visible, setVisible] = useState<Visible>(ALL_ON);
    const [zones, setZones] = useState(true);
    const [activeZone, setActiveZone] = useState<RegionId | null>(null);
    const [show, setShow] = useState(true);
    const [open, setOpen] = useState(false);

    if (!photos.length) return null;

    const tab = tabs.find((item) => item.id === tabId) ?? tabs[0];
    const photo = photos[Math.min(selected, photos.length - 1)];
    const tabGroups = ANNOTATION_GROUPS.filter((group) => tab.groups.includes(group.id) && photos.some((item) => item.counts[group.id] > 0));
    const tints = zoneTints(result, tab.id);
    // viền 5 vùng da chỉ có nghĩa khi đếm mụn theo vùng hoặc tô màu theo vùng
    const zoneTab = tab.id === "all" || tab.id === "acne" || Object.keys(tints).length > 0;
    const layers: Layers = {
        groups: new Set(tabGroups.filter((group) => visible[group.id]).map((group) => group.id)),
        tints,
        zones: zones && zoneTab,
        activeZone,
        show,
    };
    const zoneRows = REGION_ORDER.filter((region) => photo.regions[region]?.length);
    const acneZones = acneByRegion(photo.annotations.lesions);
    const zoneLevels = analysis.acne_overview?.regions ?? {};
    const concern = (id: string) => (result.concerns || []).find((item) => item.id === id);
    const lesions = result.lesions;

    const choose = (index: number) => {
        setSelected(index);
        setActiveZone(null);
    };
    const chooseTab = (id: ConcernTabId) => {
        setTabId(id);
        setActiveZone(null);
    };

    // Phần đầu bảng bên phải: mức độ của vấn đề theo kết quả (cả lần phân tích)
    const summary = (() => {
        if (tab.id === "all" || tab.id === "acne") {
            return {
                title: "Mức mụn ước tính (cả lần phân tích)",
                value: result.acne_level ? capitalize(result.acne_level) : "Không thấy rõ",
                detail: lesions
                    ? `${lesions.non_inflammatory} nhân mụn · ${lesions.inflammatory} mụn viêm · ${lesions.nodular} nang / cục${lesions.scars ? ` · ${lesions.scars} vết sẹo` : ""}`
                    : "",
            };
        }
        if (tab.id === "scar") {
            return { title: "Sẹo mụn", value: concern("scar")?.level ?? `${tabCount(tab, photo)} vết trên ảnh này`, detail: "Sẹo lõm, sẹo lồi; mỹ phẩm chỉ hỗ trợ sẹo nông." };
        }
        if (tab.id === "marks") {
            return { title: "Vết thâm (tham khảo)", value: `${tabCount(tab, photo)} vết trên ảnh này`, detail: "Đo theo màu da so với vùng xung quanh, không dùng để kết luận." };
        }
        if (tab.id === "wrinkle") {
            const wrinkle = concern("wrinkle");
            return {
                title: "Nếp nhăn",
                value: wrinkle ? capitalize(wrinkle.level) : "Không nổi bật",
                detail: wrinkle?.where?.length ? `Rõ ở ${wrinkle.where.join(", ")}` : "So với 800 khuôn mặt mẫu; nếp do cười hay nhíu mày cũng được tính.",
            };
        }
        if (tab.id === "redness") {
            const red = concern("redness");
            return { title: "Đỏ da", value: red ? capitalize(red.level) : "Không thấy rõ", detail: red?.where?.length ? `Ở ${red.where.join(", ")}; phụ thuộc ánh sáng khi chụp.` : "" };
        }
        return {
            title: "Dầu / khô theo vùng",
            value: `Chữ T: ${result.zones?.T?.label ?? "chưa rõ"} · Má: ${result.zones?.U?.label ?? "chưa rõ"}`,
            detail: "Theo câu trả lời của bạn và độ bóng trên ảnh.",
        };
    })();

    const chip = (active: boolean) =>
        `inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#A73458] ${
            active ? "border-[#A73458] bg-[#A73458] text-white" : "border-[#EADEE5] bg-white text-[#5A3C4B] hover:border-[#F999B7]"
        }`;

    return (
        <div>
            {tabs.length > 1 ? (
                <div role="tablist" aria-label="Xem theo vấn đề da" className="-mx-1 mb-4 flex gap-2 overflow-x-auto px-1 pb-1">
                    {tabs.map((item) => {
                        const n = tabCount(item, photo);
                        return (
                            <button
                                key={item.id}
                                type="button"
                                role="tab"
                                aria-selected={item.id === tab.id}
                                onClick={() => chooseTab(item.id)}
                                className={`${chip(item.id === tab.id)} shrink-0`}>
                                {item.label}
                                {item.groups.length && item.id !== "all" ? <span className="tabular-nums opacity-80">{n}</span> : null}
                            </button>
                        );
                    })}
                </div>
            ) : null}

            <div className={`grid gap-5 ${compact ? "" : "lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]"}`}>
                {/* Ảnh */}
                <div className="min-w-0">
                    <div className="relative">
                        <button
                            type="button"
                            onClick={() => setOpen(true)}
                            aria-label={`Phóng to ảnh ${photo.label.toLowerCase()}`}
                            className="flex w-full items-center justify-center rounded-2xl bg-[#1E1418] p-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A73458]">
                            <AnnotatedImage
                                key={photo.pose}
                                analysisId={analysis.analysis_id}
                                photo={photo}
                                layers={layers}
                                imageClass={compact ? "max-h-72" : "max-h-[460px]"}
                            />
                        </button>
                        <div className="absolute right-3 top-3 flex gap-1.5">
                            <button
                                type="button"
                                onClick={() => setShow((now) => !now)}
                                aria-pressed={!show}
                                className="inline-flex items-center gap-1.5 rounded-full bg-black/60 px-2.5 py-1 text-xs font-semibold text-white hover:bg-black/75 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">
                                {show ? <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Eye className="h-3.5 w-3.5" aria-hidden="true" />}
                                {show ? "Ảnh gốc" : "Hiện đánh dấu"}
                            </button>
                            <button
                                type="button"
                                onClick={() => setOpen(true)}
                                className="inline-flex items-center gap-1.5 rounded-full bg-black/60 px-2.5 py-1 text-xs font-semibold text-white hover:bg-black/75 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">
                                <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" /> Phóng to
                            </button>
                        </div>
                    </div>

                    {photos.length > 1 ? (
                        <div role="tablist" aria-label="Chọn ảnh" className="mt-3 grid grid-cols-3 gap-2">
                            {photos.map((item, index) => {
                                const active = item.pose === photo.pose;
                                return (
                                    <button
                                        key={item.pose}
                                        type="button"
                                        role="tab"
                                        aria-selected={active}
                                        onClick={() => choose(index)}
                                        className={`flex flex-col items-center gap-1 rounded-xl border p-1.5 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#A73458] ${
                                            active ? "border-[#A73458] bg-[#FFF0F5]" : "border-[#F1E4EA] bg-white hover:border-[#F999B7]"
                                        }`}>
                                        <AnnotatedImage analysisId={analysis.analysis_id} photo={item} layers={null} imageClass="h-16 object-cover" />
                                        <span className="text-xs font-semibold text-[#2B1B24]">{item.label}</span>
                                        {tab.groups.length ? (
                                            <span className="text-[11px] tabular-nums text-[#7A6A70]">{tabCount(tab, item)} đánh dấu</span>
                                        ) : null}
                                    </button>
                                );
                            })}
                        </div>
                    ) : null}
                </div>

                {/* Kết quả của thẻ đang chọn trên ảnh đang xem */}
                <div className="flex min-w-0 flex-col gap-4">
                    <div className="rounded-2xl border border-[#FFD4E1] bg-[#FFF7FA] p-4">
                        <p className="m-0 text-xs font-semibold uppercase tracking-wide text-[#7A6A70]">{summary.title}</p>
                        <p className="m-0 mt-1 text-xl font-bold text-[#2B1B24]">{summary.value}</p>
                        {summary.detail ? <p className="m-0 mt-1 text-sm leading-relaxed text-[#5F5056]">{summary.detail}</p> : null}
                    </div>

                    {tabGroups.length ? (
                        <div>
                            <h4 className="m-0 text-sm font-bold text-[#2B1B24]">Trên ảnh {photo.label.toLowerCase()}</h4>
                            <ul className="m-0 mt-2 flex list-none flex-col gap-1.5 p-0">
                                {tabGroups.map((group) => {
                                    const n = photo.counts[group.id];
                                    return (
                                        <li key={group.id}>
                                            <label className={`flex min-h-10 cursor-pointer items-center gap-2.5 rounded-xl border border-[#F1E4EA] bg-white px-3 py-2 text-sm ${n ? "text-[#2B1B24]" : "text-[#9A8A90]"}`}>
                                                <input
                                                    type="checkbox"
                                                    checked={visible[group.id]}
                                                    onChange={(event) => setVisible((now) => ({ ...now, [group.id]: event.target.checked }))}
                                                    className="h-4 w-4 accent-[#A73458]"
                                                />
                                                {group.id === "wrinkle" ? (
                                                    <span aria-hidden="true" className="h-[3px] w-3.5 shrink-0 rounded-full" style={{ backgroundColor: group.color }} />
                                                ) : (
                                                    <span
                                                        aria-hidden="true"
                                                        className={`h-3.5 w-3.5 shrink-0 border-2 ${group.reference ? "rounded-[3px] border-dashed" : "rounded-full"}`}
                                                        style={{ borderColor: group.color }}
                                                    />
                                                )}
                                                <span className="flex-1">
                                                    {group.label}
                                                    {group.reference ? <span className="text-[#7A6A70]"> · tham khảo</span> : null}
                                                </span>
                                                <span className="font-semibold tabular-nums">{n}</span>
                                            </label>
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>
                    ) : null}

                    {zoneRows.length && zoneTab ? (
                        <div>
                            <div className="flex items-center justify-between gap-2">
                                <h4 className="m-0 text-sm font-bold text-[#2B1B24]">Theo vùng da</h4>
                                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-[#5F5056]">
                                    <input type="checkbox" checked={zones} onChange={(event) => setZones(event.target.checked)} className="h-3.5 w-3.5 accent-[#A73458]" />
                                    Hiện viền vùng
                                </label>
                            </div>
                            <ul className="m-0 mt-2 grid list-none grid-cols-1 gap-1.5 p-0 sm:grid-cols-2">
                                {zoneRows.map((region) => {
                                    const active = region === activeZone;
                                    const tint = tints[region];
                                    const level = tint ? tint.label : zoneLevels[region];
                                    return (
                                        <li key={region}>
                                            <button
                                                type="button"
                                                aria-pressed={active}
                                                onClick={() => {
                                                    setZones(true);
                                                    setActiveZone(active ? null : region);
                                                }}
                                                className={`flex min-h-10 w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#A73458] ${
                                                    active ? "border-[#A73458] bg-[#FFF0F5]" : "border-[#F1E4EA] bg-white hover:border-[#F999B7]"
                                                }`}>
                                                <span className="flex items-center gap-2 font-semibold text-[#2B1B24]">
                                                    {tint ? <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: tint.color }} /> : null}
                                                    {REGION_LABEL[region]}
                                                </span>
                                                <span className="text-xs text-[#5F5056]">
                                                    {tab.id === "all" || tab.id === "acne" ? (
                                                        <>
                                                            <span className="font-semibold tabular-nums text-[#2B1B24]">{acneZones[region] ?? 0}</span> nốt mụn
                                                            {level ? ` · ${level}` : ""}
                                                        </>
                                                    ) : (
                                                        level ?? "bình thường"
                                                    )}
                                                </span>
                                            </button>
                                        </li>
                                    );
                                })}
                            </ul>
                            <p className="m-0 mt-1.5 text-xs text-[#7A6A70]">Bấm một vùng để làm sáng vùng đó trên ảnh.</p>
                        </div>
                    ) : null}

                    <p className="m-0 text-xs leading-relaxed text-[#7A6A70]">
                        Vị trí do mô hình đánh dấu, chỉ để bạn đối chiếu, không thay chẩn đoán của bác sĩ.
                        {photos.length > 1 ? " Các góc chụp chồng lên nhau nên số tổng phía trên lấy ảnh thấy nhiều nhất cho từng loại." : ""}{" "}
                        Thâm đỏ / thâm đen đo theo màu da so với xung quanh, có thể khoanh cả chỗ hơi đỏ hoặc bóng đổ, nên không dùng để
                        kết luận.
                    </p>
                </div>
            </div>

            {open ? (
                <Lightbox
                    analysisId={analysis.analysis_id}
                    photos={photos}
                    index={photos.indexOf(photo)}
                    layers={layers}
                    title={tab.label}
                    onIndex={choose}
                    onClose={() => setOpen(false)}
                />
            ) : null}
        </div>
    );
}
