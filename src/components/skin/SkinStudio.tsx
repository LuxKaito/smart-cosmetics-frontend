"use client";

import { useCallback, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
    Droplets,
    Glasses,
    ScanFace,
    ShieldCheck,
    SunMedium,
} from "lucide-react";
import {
    KIND_LABEL,
    MAX_SKIN_PHOTOS,
    photoLabel,
} from "../../lib/skin/labels";
import {
    isUsablePhoto,
    preparePhoto,
    type PhotoKind,
} from "../../lib/skin/photo";
import {
    analyzeSkin,
    deleteSkinAnalysis,
    SkinApiError,
} from "../../services/skinService";
import type { SkinAnalysis, SkinSource } from "../../types/skin";
import CameraCapture, { type CameraNextKind } from "./CameraCapture";
import PhotoPicker, { type TrayItem } from "./PhotoPicker";
import QuestionStep from "./QuestionStep";
import SkinHistoryList from "./SkinHistoryList";
import SkinReport from "./SkinReport";
import SkinStepper from "./SkinStepper";
import {
    KeepPhotosChoice,
    SKIN_BTN_GHOST,
    SKIN_BTN_PRIMARY,
    SKIN_BTN_SECONDARY,
    SKIN_CARD,
    SKIN_COMPACT_CARD,
    SKIN_COMPACT_PRIMARY,
    SkinMessage,
    SkinSpinner,
} from "./SkinUi";

type Phase = "pick" | "analyzing" | "questions" | "result";

const STEP_OF_PHASE: Record<Phase, number> = {
    pick: 0,
    analyzing: 0,
    questions: 1,
    result: 2,
};

// Ảnh càng rõ (gần, đủ sáng, không kính che má) thì mô hình càng thấy được nốt mụn nhỏ.
const TIPS = [
    { icon: Droplets, title: "Mặt mộc", detail: "Không trang điểm" },
    { icon: SunMedium, title: "Đủ ánh sáng", detail: "Gần cửa sổ" },
    { icon: Glasses, title: "Bỏ kính, vén tóc", detail: "Lộ rõ cả mặt" },
];

const FACE_KINDS: CameraNextKind[] = ["front", "left", "right"];

/** Vì sao trình duyệt không nhận một ảnh (trước khi gửi). */
const kindProblem = (kind: PhotoKind) => {
    if (kind === "many_faces") return "có nhiều người";
    if (kind === "unreadable") return "không mở được";
    return "";
};

/** Câu báo lỗi khi gửi ảnh thất bại mà máy chủ không chỉ ra ảnh nào. */
function analyzeErrorText(error: unknown): string {
    if (!(error instanceof SkinApiError)) {
        return "Chưa phân tích được ảnh. Bạn thử lại nhé.";
    }
    if (error.status === 413) {
        return "Ảnh quá nặng. Bạn bớt ảnh hoặc chọn ảnh nhẹ hơn nhé.";
    }
    // Câu của VALIDATION_ERROR ghép từ tên trường trong dữ liệu gửi đi, khách đọc không hiểu.
    if (error.code === "VALIDATION_ERROR") {
        return "Ảnh chưa hợp lệ. Bạn bỏ ảnh vừa chọn rồi chọn ảnh khác nhé.";
    }
    return error.message;
}

/** Luồng "Phân tích da": chọn / chụp 1–3 ảnh -> gửi phân tích -> câu hỏi -> kết quả (routine dựng khi khách bấm).
 *  `variant="page"` (trang /skin): có lịch sử phân tích, bố cục hai cột ở màn rộng, cuộn cả cửa sổ.
 *  `variant="embedded"` (trong trang trợ lý): bố cục gọn, không có lịch sử, cuộn vùng chứa gần nhất có
 *  `data-skin-scroll` (không có thì cuộn chính khối này vào tầm nhìn). */
export default function SkinStudio({
    variant = "page",
    onResult,
}: {
    variant?: "page" | "embedded";
    /** Gọi khi khách trả lời xong và có kết quả cuối cùng. */
    onResult?: (analysis: SkinAnalysis) => void;
} = {}) {
    const page = variant === "page";
    const [phase, setPhase] = useState<Phase>("pick");
    const [items, setItems] = useState<TrayItem[]>([]);
    const [keepPhotos, setKeepPhotos] = useState(false);
    const [cameraOpen, setCameraOpen] = useState(false);
    const [overflow, setOverflow] = useState(false);
    const [error, setError] = useState("");
    const [analysis, setAnalysis] = useState<SkinAnalysis | null>(null);
    // Ảnh đã gửi, đúng thứ tự gửi (= thứ tự của `analysis.photos`): trang kết quả hiện lại mà không cần tải từ máy chủ.
    const [sentPhotos, setSentPhotos] = useState<string[]>([]);
    const [historyKey, setHistoryKey] = useState(0);
    const nextId = useRef(1);
    const submitting = useRef(false);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const rootRef = useRef<HTMLDivElement>(null);
    const reduceMotion = useReducedMotion();

    const toTop = useCallback(() => {
        const behavior: ScrollBehavior = window.matchMedia(
            "(prefers-reduced-motion: reduce)",
        ).matches
            ? "auto"
            : "smooth";
        if (variant === "page") {
            window.scrollTo({ top: 0, behavior });
            return;
        }
        const root = rootRef.current;
        if (!root) return;
        const container = root.closest("[data-skin-scroll]");
        if (container instanceof HTMLElement) {
            const top =
                root.getBoundingClientRect().top -
                container.getBoundingClientRect().top +
                container.scrollTop;
            container.scrollTo({ top: Math.max(top - 8, 0), behavior });
        } else {
            root.scrollIntoView({ block: "start", behavior });
        }
    }, [variant]);

    const addSources = (
        sources: (File | HTMLCanvasElement)[],
        origin: TrayItem["origin"],
    ) => {
        const room = Math.max(MAX_SKIN_PHOTOS - items.length, 0);
        setOverflow(sources.length > room);
        const fresh = sources.slice(0, room).map((source) => {
            const id = nextId.current;
            nextId.current += 1;
            return { id, source };
        });
        if (!fresh.length) return;
        setError("");
        setItems((all) =>
            [
                ...all,
                ...fresh.map(
                    ({ id }): TrayItem => ({ id, origin, photo: null }),
                ),
            ].slice(0, MAX_SKIN_PHOTOS),
        );
        // preparePhoto không ném lỗi; ảnh đã bị khách bỏ trước khi đọc xong thì kết quả tự rơi mất.
        fresh.forEach(({ id, source }) => {
            void preparePhoto(source).then((photo) =>
                setItems((all) =>
                    all.map((item) =>
                        item.id === id ? { ...item, photo } : item,
                    ),
                ),
            );
        });
    };

    const handleFiles = (files: File[]) => {
        // Vài máy không điền `type` cho ảnh (HEIC…): vẫn thử đọc, không đọc được thì ô ảnh báo "Lỗi ảnh".
        addSources(
            files.filter(
                (file) => !file.type || file.type.startsWith("image/"),
            ),
            "upload",
        );
    };

    const handleCapture = (canvas: HTMLCanvasElement) => {
        addSources([canvas], "webcam");
        if (items.length + 1 >= MAX_SKIN_PHOTOS) setCameraOpen(false);
    };

    const handleRemove = (id: number) => {
        setItems((all) => all.filter((item) => item.id !== id));
        setOverflow(false);
        setError("");
    };

    const closeCamera = useCallback(() => setCameraOpen(false), []);

    const reset = () => {
        setItems([]);
        setAnalysis(null);
        setSentPhotos([]);
        // Mỗi lần phân tích hỏi lại ý lưu ảnh, không mang lựa chọn của lần trước sang.
        setKeepPhotos(false);
        setCameraOpen(false);
        setOverflow(false);
        setError("");
        setPhase("pick");
        toTop();
    };

    const pending = items.some((item) => !item.photo);
    const problems = items.flatMap((item, index) => {
        if (item.rejected) return [`Ảnh ${index + 1}: ${item.rejected}`];
        const kind = item.photo?.kind;
        if (kind && !isUsablePhoto(kind)) {
            return [
                `Ảnh ${index + 1} ${kindProblem(kind)}, bạn bỏ ảnh này và chọn ảnh khác nhé.`,
            ];
        }
        return [];
    });
    const canSubmit =
        phase === "pick" &&
        items.length > 0 &&
        !pending &&
        problems.length === 0;
    const landmarkerFailed = items.some(
        (item) => item.photo?.landmarkerFailed,
    );
    const kinds = items.flatMap((item) =>
        item.photo ? [item.photo.kind] : [],
    );
    const repeatedKind = FACE_KINDS.find(
        (kind) => kinds.filter((value) => value === kind).length > 1,
    );
    const missingFront =
        canSubmit && !landmarkerFailed && !kinds.includes("front");
    // Lời dẫn của camera theo góc còn thiếu trong các ảnh đã đọc xong (không theo số lần chụp). Không nhận diện
    // được khuôn mặt thì mọi ảnh đều là ảnh cận da: dùng lời dẫn chung.
    const nextKind = landmarkerFailed
        ? null
        : FACE_KINDS.find((kind) => !kinds.includes(kind)) || null;
    const previewImage = items.find((item) => item.photo?.image)?.photo?.image;

    const submit = async () => {
        if (!canSubmit || submitting.current) return;
        const sent = items.flatMap((item) =>
            item.photo ? [{ id: item.id, photo: item.photo }] : [],
        );
        const source: SkinSource = items.every(
            (item) => item.origin === "webcam",
        )
            ? "webcam"
            : "upload";
        submitting.current = true;
        setError("");
        setOverflow(false);
        setPhase("analyzing");
        try {
            const draft = await analyzeSkin({
                photos: sent.map(({ photo }) => ({
                    image: photo.image,
                    landmarks: photo.landmarks,
                })),
                source,
            });
            if (!draft?.analysis_id) {
                throw new SkinApiError(
                    "BAD_RESPONSE",
                    "Máy chủ trả về dữ liệu không đọc được. Bạn thử lại nhé.",
                    200,
                );
            }
            setSentPhotos(sent.map(({ photo }) => photo.image));
            setAnalysis(draft);
            setPhase("questions");
            toTop();
        } catch (caught) {
            // `photo` là vị trí trong danh sách ĐÃ GỬI: đổi về đúng ô ảnh của khách để tô đỏ và báo lý do.
            const rejected =
                caught instanceof SkinApiError && caught.photo !== undefined
                    ? sent[caught.photo]
                    : undefined;
            if (rejected && caught instanceof SkinApiError) {
                const reason = caught.message;
                setItems((all) =>
                    all.map((item) =>
                        item.id === rejected.id
                            ? { ...item, rejected: reason }
                            : item,
                    ),
                );
            } else {
                setError(analyzeErrorText(caught));
            }
            setPhase("pick");
        } finally {
            submitting.current = false;
        }
    };

    const cancelDraft = () => {
        // Bản nháp còn giữ ảnh tạm trên máy chủ dù khách chưa đồng ý lưu: xoá ngay thay vì chờ đợt dọn sau 24 giờ.
        // Xoá không được cũng không chặn khách (máy chủ tự dọn bản nháp khi có lần phân tích mới).
        if (analysis) {
            void deleteSkinAnalysis(analysis.analysis_id).catch(() => undefined);
        }
        reset();
    };

    const handleAnswered = (final: SkinAnalysis) => {
        setAnalysis(final);
        setPhase("result");
        setHistoryKey((current) => current + 1);
        onResult?.(final);
        toTop();
    };

    const handleReportDeleted = () => {
        setHistoryKey((current) => current + 1);
        reset();
    };

    const handleHistoryDeleted = (analysisId: string) => {
        // Kết quả đang hiện vừa bị xoá từ khối lịch sử: không để lại một báo cáo không còn trên máy chủ.
        if (analysis?.analysis_id === analysisId) reset();
    };

    const statusText = pending
        ? null
        : items.length
          ? `Đã có ${items.length}/${MAX_SKIN_PHOTOS} ảnh`
          : "Thêm ít nhất 1 ảnh";

    // Thanh nút "Phân tích da" là con cuối của thẻ (sticky không ra khỏi được khối cha): trên điện thoại, và luôn
    // luôn trong bản nhúng, thanh dính ở đáy màn hình / vùng cuộn; màn rộng của trang là hàng cuối của thẻ.
    const ctaBarClass = page
        ? "mt-5 border-t border-[#FFE5ED] pt-4 sm:flex sm:items-center sm:justify-between sm:gap-4 max-sm:sticky max-sm:bottom-0 max-sm:z-10 max-sm:-mx-5 max-sm:-mb-5 max-sm:rounded-b-[24px] max-sm:bg-white/95 max-sm:px-5 max-sm:pb-[max(1rem,env(safe-area-inset-bottom))] max-sm:pt-3 max-sm:backdrop-blur-sm"
        : "mt-5 border-t border-[#EEE4EA] py-3 max-sm:sticky max-sm:bottom-0 max-sm:z-10 max-sm:bg-white/95 max-sm:pb-[max(0.75rem,env(safe-area-inset-bottom))] max-sm:backdrop-blur-sm sm:flex sm:items-center sm:justify-between sm:gap-4";
    const sectionClass = page ? SKIN_CARD : SKIN_COMPACT_CARD;

    return (
        <div ref={rootRef} className="space-y-5">
            <div className={page
                ? "rounded-[24px] bg-white px-2 py-4 shadow-[0_10px_30px_rgba(249,153,183,0.12)] sm:px-6"
                : "mx-auto max-w-[32rem] rounded-2xl bg-[#FCF8FA] p-1 ring-1 ring-[#EEE4EA]"}>
                <SkinStepper current={STEP_OF_PHASE[phase]} compact={!page} />
            </div>

            {phase === "pick" ? (
                <section className={page ? SKIN_CARD : "sm:px-1"} aria-labelledby="skin-pick">
                    <h2
                        id="skin-pick"
                        className={page ? "m-0 text-xl font-bold text-[#2B1B24]" : "sr-only"}>
                        Chụp ảnh khuôn mặt
                    </h2>
                    <p className={page ? "mt-1 text-sm text-[#7A6A70]" : "mx-auto max-w-lg text-center text-sm leading-relaxed text-[#6F6069]"}>
                        1 ảnh nhìn thẳng là đủ, thêm góc nghiêng để rõ hơn.
                    </p>

                    <div
                        className={
                            page
                                ? "mt-4 lg:grid lg:grid-cols-[minmax(0,1fr)_17rem] lg:gap-8"
                                : "mt-5 lg:grid lg:grid-cols-[minmax(0,1fr)_15rem] lg:gap-6"
                        }>
                        <div className="min-w-0">
                            <ul
                                aria-label="Mẹo chụp ảnh"
                                className={page
                                    ? "m-0 grid list-none grid-cols-3 gap-2 p-0"
                                    : "m-0 flex list-none flex-wrap items-center justify-center gap-x-4 gap-y-1.5 p-0 lg:justify-start"}>
                                {TIPS.map(({ icon: Icon, title, detail }) => (
                                    <li
                                        key={title}
                                        className={page
                                            ? "flex flex-col items-center gap-1.5 rounded-2xl bg-[#FFF7FA] px-1.5 py-2.5 text-center sm:flex-row sm:gap-2.5 sm:px-3 sm:text-left"
                                            : "flex items-center gap-1.5"}>
                                        <span className={page
                                            ? "flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#B14063]"
                                            : "grid h-6 w-6 shrink-0 place-items-center rounded-md bg-[#F8EEF3] text-[#A73458]"}>
                                            <Icon
                                                className={page ? "h-[18px] w-[18px]" : "h-3.5 w-3.5"}
                                                aria-hidden="true"
                                            />
                                        </span>
                                        <span className="min-w-0">
                                            <span className={page ? "block text-xs font-bold leading-tight text-[#2B1B24] sm:text-sm" : "text-xs font-medium text-[#5A3C4B] sm:text-sm"}>
                                                {title}
                                            </span>
                                            {page ? (
                                                <span className="mt-0.5 block text-[11px] leading-tight text-[#7A6A70] sm:text-xs">
                                                    {detail}
                                                </span>
                                            ) : null}
                                        </span>
                                    </li>
                                ))}
                            </ul>

                            <div className="mt-4">
                                <PhotoPicker
                                    items={items}
                                    compact={!page}
                                    onAddFiles={handleFiles}
                                    onOpenCamera={() => setCameraOpen(true)}
                                    onRemove={handleRemove}
                                    fileInputRef={fileInputRef}
                                />
                            </div>

                            {overflow ||
                            problems.length ||
                            landmarkerFailed ||
                            repeatedKind ||
                            missingFront ? (
                                <div className="mt-4 space-y-2">
                                    {overflow ? (
                                        <SkinMessage tone="info">
                                            Chỉ dùng tối đa {MAX_SKIN_PHOTOS}{" "}
                                            ảnh, ảnh thừa đã được bỏ qua.
                                        </SkinMessage>
                                    ) : null}
                                    {problems.map((problem) => (
                                        <SkinMessage key={problem}>
                                            {problem}
                                        </SkinMessage>
                                    ))}
                                    {landmarkerFailed ? (
                                        <SkinMessage tone="info">
                                            Chưa nhận ra khuôn mặt nên chỉ xem
                                            được mụn, không chia theo vùng; tải
                                            lại trang rồi chọn lại ảnh để thử
                                            lại nhé.
                                        </SkinMessage>
                                    ) : null}
                                    {repeatedKind ? (
                                        <SkinMessage tone="info">
                                            Có hơn một ảnh{" "}
                                            {KIND_LABEL[
                                                repeatedKind
                                            ].toLowerCase()}
                                            , ảnh thừa sẽ được xem như ảnh cận
                                            da.
                                        </SkinMessage>
                                    ) : null}
                                    {missingFront ? (
                                        <SkinMessage tone="info">
                                            Thêm 1 ảnh nhìn thẳng để đo được
                                            vùng da đỏ và nếp nhăn (không bắt
                                            buộc).
                                        </SkinMessage>
                                    ) : null}
                                </div>
                            ) : null}
                        </div>

                        <div
                            className={
                                page
                                    ? "mt-5 lg:mt-0 lg:border-l lg:border-[#FFE5ED] lg:pl-8"
                                    : "mt-4 lg:mt-10"
                            }>
                            <KeepPhotosChoice
                                checked={keepPhotos}
                                onChange={setKeepPhotos}
                                compact={!page}
                            />
                            <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-[#7A6A70]">
                                <ShieldCheck
                                    className="mt-px h-3.5 w-3.5 shrink-0 text-[#B14063]"
                                    aria-hidden="true"
                                />
                                Ảnh chỉ gửi tới máy chủ LuxBerry, không chuyển
                                cho bên thứ ba.
                            </p>

                            {error ? (
                                <SkinMessage className="mt-4">{error}</SkinMessage>
                            ) : null}
                        </div>
                    </div>

                    <div className={ctaBarClass} data-skin-cta-bar>
                        <p
                            role="status"
                            className="mb-2 flex min-h-5 items-center justify-center gap-2 text-xs font-medium text-[#7A6A70] sm:mb-0 sm:justify-start">
                            {pending ? (
                                <>
                                    <SkinSpinner className="h-3.5 w-3.5 text-[#F999B7]" />
                                    Đang đọc ảnh…
                                </>
                            ) : (
                                statusText
                            )}
                        </p>
                        <button
                            type="button"
                            onClick={() => void submit()}
                            disabled={!canSubmit}
                            className={page
                                ? `${SKIN_BTN_PRIMARY} min-h-12 w-full text-base sm:w-auto sm:min-w-[14rem]`
                                : `${SKIN_COMPACT_PRIMARY} w-full sm:w-auto sm:min-w-40`}>
                            <ScanFace className="h-5 w-5" aria-hidden="true" />
                            Phân tích da
                        </button>
                    </div>
                </section>
            ) : null}

            {phase === "analyzing" ? (
                <section
                    className={`${sectionClass} text-center`}
                    role="status"
                    aria-live="polite">
                    {previewImage ? (
                        <div className="relative mx-auto aspect-[3/4] w-44 overflow-hidden rounded-[24px] border-2 border-[#FFD4E1] bg-[#FFF7FA] sm:w-56">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                                src={previewImage}
                                alt=""
                                className="h-full w-full object-cover"
                            />
                            {reduceMotion ? null : (
                                <motion.div
                                    aria-hidden="true"
                                    className="pointer-events-none absolute inset-x-0 h-1/4 bg-gradient-to-b from-transparent via-[#F999B7]/35 to-transparent"
                                    initial={{ top: "-25%" }}
                                    animate={{ top: ["-25%", "100%"] }}
                                    transition={{
                                        duration: 2.2,
                                        ease: "easeInOut",
                                        repeat: Infinity,
                                        repeatType: "reverse",
                                    }}>
                                    <span className="absolute inset-x-0 top-1/2 h-0.5 bg-[#F999B7] shadow-[0_0_12px_2px_rgba(249,153,183,0.9)]" />
                                </motion.div>
                            )}
                        </div>
                    ) : null}
                    <p className="mt-5 inline-flex items-center gap-2 text-lg font-bold text-[#2B1B24]">
                        <SkinSpinner className="h-5 w-5 text-[#F999B7]" />
                        Đang phân tích làn da…
                    </p>
                    <p className="mt-1 text-sm text-[#7A6A70]">
                        Thường mất 10–30 giây
                    </p>
                </section>
            ) : null}

            {phase === "questions" && analysis ? (
                <section className={sectionClass}>
                    <div
                        className={
                            page
                                ? "grid gap-5 md:grid-cols-[auto_minmax(0,1fr)] md:gap-6"
                                : "grid gap-4"
                        }>
                        <ul
                            aria-label="Ảnh đã phân tích"
                            className={`m-0 flex list-none gap-2 overflow-x-auto p-0 ${
                                page ? "md:flex-col md:overflow-visible" : ""
                            }`}>
                            {sentPhotos.map((image, index) => {
                                const label = photoLabel(
                                    (analysis.photos || [])[index] || "",
                                );
                                return (
                                    <li
                                        key={`${index}-${label}`}
                                        className="shrink-0 text-center">
                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                        <img
                                            src={image}
                                            alt={`Ảnh ${index + 1}${label ? `: ${label.toLowerCase()}` : ""}`}
                                            className={`h-20 w-16 rounded-xl object-cover ${
                                                page ? "md:h-28 md:w-20" : ""
                                            }`}
                                        />
                                        {label ? (
                                            <span className="mt-1 block text-[11px] text-[#7A6A70]">
                                                {label}
                                            </span>
                                        ) : null}
                                    </li>
                                );
                            })}
                        </ul>
                        <QuestionStep
                            key={analysis.analysis_id}
                            analysis={analysis}
                            keepPhotos={keepPhotos}
                            compact={!page}
                            onKeepPhotosChange={setKeepPhotos}
                            onDone={handleAnswered}
                        />
                    </div>
                    <div className="mt-4 border-t border-[#FFE5ED] pt-3">
                        <button
                            type="button"
                            onClick={cancelDraft}
                            className={SKIN_BTN_GHOST}>
                            Huỷ và chọn ảnh khác
                        </button>
                    </div>
                </section>
            ) : null}

            {phase === "result" && analysis ? (
                analysis.result ? (
                    <SkinReport
                        key={analysis.analysis_id}
                        analysis={analysis}
                        result={analysis.result}
                        localPhotos={sentPhotos}
                        compact={!page}
                        onChange={setAnalysis}
                        onDeleted={handleReportDeleted}
                        onRestart={reset}
                    />
                ) : (
                    <section className={sectionClass}>
                        <SkinMessage>
                            Chưa có kết quả cho lần này. Bạn phân tích lại nhé.
                        </SkinMessage>
                        <button
                            type="button"
                            onClick={reset}
                            className={`mt-4 ${SKIN_BTN_SECONDARY}`}>
                            <ScanFace className="h-4 w-4" aria-hidden="true" />
                            Phân tích lại
                        </button>
                    </section>
                )
            ) : null}

            {page ? (
                <SkinHistoryList
                    reloadKey={historyKey}
                    onDeleted={handleHistoryDeleted}
                />
            ) : null}

            {cameraOpen && phase === "pick" ? (
                <CameraCapture
                    remaining={Math.max(MAX_SKIN_PHOTOS - items.length, 0)}
                    items={items}
                    nextKind={nextKind}
                    checking={pending}
                    onCapture={handleCapture}
                    onPickFile={() => {
                        setCameraOpen(false);
                        fileInputRef.current?.click();
                    }}
                    onClose={closeCamera}
                />
            ) : null}
        </div>
    );
}
