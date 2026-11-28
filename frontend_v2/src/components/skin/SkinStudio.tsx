"use client";

import { useCallback, useRef, useState } from "react";
import { Droplets, Glasses, ScanFace, SunMedium } from "lucide-react";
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
import CameraCapture from "./CameraCapture";
import PhotoPicker, { type TrayItem } from "./PhotoPicker";
import QuestionStep from "./QuestionStep";
import SkinHistoryList from "./SkinHistoryList";
import SkinReport from "./SkinReport";
import {
    KeepPhotosChoice,
    SKIN_BTN_GHOST,
    SKIN_BTN_PRIMARY,
    SKIN_BTN_SECONDARY,
    SKIN_CARD,
    SkinMessage,
    SkinSpinner,
} from "./SkinUi";

type Phase = "pick" | "analyzing" | "questions" | "result";

const STEPS: { label: string; phases: Phase[] }[] = [
    { label: "Ảnh", phases: ["pick", "analyzing"] },
    { label: "Câu hỏi", phases: ["questions"] },
    { label: "Kết quả", phases: ["result"] },
];

// Ảnh càng rõ (gần, đủ sáng, không kính che má) thì mô hình càng thấy được nốt mụn nhỏ.
const TIPS = [
    { icon: Droplets, text: "Để mặt mộc, không rửa mặt 2–3 giờ trước đó." },
    {
        icon: SunMedium,
        text: "Đứng gần cửa sổ, tránh đèn vàng và đèn chiếu thẳng.",
    },
    {
        icon: Glasses,
        text: "Bỏ kính, vén tóc, đưa máy lại gần cho mặt lấp đầy khung.",
    },
];

const FACE_KINDS: PhotoKind[] = ["front", "left", "right"];

/** Vì sao trình duyệt không nhận một ảnh (trước khi gửi). */
const kindProblem = (kind: PhotoKind) => {
    if (kind === "many_faces") {
        return "có nhiều khuôn mặt nên chưa biết nên xem da của ai";
    }
    if (kind === "unreadable") return "không mở được";
    return "";
};

/** Câu báo lỗi khi gửi ảnh thất bại mà máy chủ không chỉ ra ảnh nào. */
function analyzeErrorText(error: unknown): string {
    if (!(error instanceof SkinApiError)) {
        return "Chưa phân tích được ảnh. Bạn thử lại nhé.";
    }
    if (error.status === 413) {
        return "Ảnh quá nặng nên máy chủ chưa nhận được. Bạn thử gửi ít ảnh hơn hoặc chọn ảnh nhẹ hơn nhé.";
    }
    // Câu của VALIDATION_ERROR ghép từ tên trường trong dữ liệu gửi đi, khách đọc không hiểu.
    if (error.code === "VALIDATION_ERROR") {
        return "Ảnh gửi lên chưa hợp lệ. Bạn bỏ ảnh vừa chọn, chọn ảnh khác rồi thử lại nhé.";
    }
    return error.message;
}

const toTop = () => window.scrollTo({ top: 0, behavior: "smooth" });

/** Luồng chính của trang "Phân tích da": chọn / chụp 1–3 ảnh và hỏi ý lưu ảnh -> gửi phân tích -> câu hỏi
 *  -> kết quả (routine dựng khi khách bấm). Cuối trang là lịch sử phân tích của khách đã đăng nhập. */
export default function SkinStudio() {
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
                `Ảnh ${index + 1} ${kindProblem(kind)}. Bạn bỏ ảnh này rồi chọn ảnh khác nhé.`,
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

    return (
        <div className="space-y-6">
            <ol
                aria-label="Các bước phân tích da"
                className="flex list-none flex-wrap items-center gap-2 p-0 text-sm">
                {STEPS.map((step, index) => {
                    const current = step.phases.includes(phase);
                    return (
                        <li
                            key={step.label}
                            aria-current={current ? "step" : undefined}
                            className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 font-semibold ${
                                current
                                    ? "bg-[#F999B7] text-white"
                                    : "bg-white text-[#7A6A70]"
                            }`}>
                            <span
                                className={`flex h-5 w-5 items-center justify-center rounded-full text-xs ${
                                    current
                                        ? "bg-white text-[#B14063]"
                                        : "bg-[#FFE5ED] text-[#B14063]"
                                }`}>
                                {index + 1}
                            </span>
                            {step.label}
                        </li>
                    );
                })}
            </ol>

            {phase === "pick" ? (
                <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
                    <section className={SKIN_CARD} aria-labelledby="skin-pick">
                        <h2
                            id="skin-pick"
                            className="m-0 text-xl font-bold text-[#2B1B24]">
                            Chọn hoặc chụp ảnh khuôn mặt
                        </h2>
                        <p className="mt-1 text-sm leading-relaxed text-[#7A6A70]">
                            Một ảnh nhìn thẳng là đủ; thêm ảnh nghiêng trái,
                            nghiêng phải hoặc ảnh chụp cận vùng da để kết quả
                            đầy đủ hơn.
                        </p>

                        <div className="mt-4">
                            <PhotoPicker
                                items={items}
                                onAddFiles={handleFiles}
                                onOpenCamera={() => setCameraOpen(true)}
                                onRemove={handleRemove}
                                fileInputRef={fileInputRef}
                            />
                        </div>

                        <div className="mt-4 space-y-3">
                            {overflow ? (
                                <SkinMessage tone="info">
                                    Mỗi lần chỉ phân tích tối đa{" "}
                                    {MAX_SKIN_PHOTOS} ảnh nên các ảnh chọn thừa
                                    đã được bỏ qua.
                                </SkinMessage>
                            ) : null}
                            {problems.map((problem) => (
                                <SkinMessage key={problem}>{problem}</SkinMessage>
                            ))}
                            {landmarkerFailed ? (
                                <SkinMessage tone="info">
                                    Trình duyệt chưa tải được bộ nhận diện khuôn
                                    mặt nên ảnh sẽ được gửi như ảnh chụp cận da:
                                    vẫn tìm được dấu hiệu mụn, nhưng không chia
                                    được theo vùng trán, mũi, má, cằm. Bạn có
                                    thể tải lại trang rồi chọn lại ảnh để thử
                                    lại.
                                </SkinMessage>
                            ) : null}
                            {repeatedKind ? (
                                <SkinMessage tone="info">
                                    Có hơn một ảnh{" "}
                                    {KIND_LABEL[repeatedKind].toLowerCase()}.
                                    Mỗi góc chỉ dùng một ảnh, ảnh còn lại được
                                    phân tích như ảnh chụp cận da.
                                </SkinMessage>
                            ) : null}
                            {missingFront ? (
                                <SkinMessage tone="info">
                                    Chưa có ảnh nhìn thẳng: vẫn phân tích được
                                    mụn, nhưng vùng da đỏ và nếp nhăn sẽ không
                                    được đo. Thêm một ảnh nhìn thẳng nếu bạn
                                    muốn kết quả đầy đủ hơn.
                                </SkinMessage>
                            ) : null}
                        </div>

                        <div className="mt-4">
                            <KeepPhotosChoice
                                checked={keepPhotos}
                                onChange={setKeepPhotos}
                            />
                            <p className="mt-2 text-xs leading-relaxed text-[#7A6A70]">
                                Ảnh được gửi tới máy chủ của LuxBerry để phân
                                tích và không chuyển cho dịch vụ AI bên ngoài.
                                Bạn vẫn đổi được lựa chọn lưu ảnh ở bước câu
                                hỏi.
                            </p>
                        </div>

                        {error ? (
                            <SkinMessage className="mt-4">{error}</SkinMessage>
                        ) : null}

                        <div className="mt-5 flex flex-wrap items-center gap-3">
                            <button
                                type="button"
                                onClick={() => void submit()}
                                disabled={!canSubmit}
                                className={SKIN_BTN_PRIMARY}>
                                <ScanFace
                                    className="h-4 w-4"
                                    aria-hidden="true"
                                />
                                Phân tích da
                            </button>
                            {pending ? (
                                <span
                                    role="status"
                                    className="inline-flex items-center gap-2 text-sm text-[#7A6A70]">
                                    <SkinSpinner />
                                    Đang đọc ảnh…
                                </span>
                            ) : null}
                        </div>
                    </section>

                    <aside
                        className={`h-fit ${SKIN_CARD}`}
                        aria-labelledby="skin-tips">
                        <h2
                            id="skin-tips"
                            className="m-0 text-base font-bold text-[#2B1B24]">
                            Trước khi bắt đầu
                        </h2>
                        <ul className="mt-3 list-none space-y-3 p-0">
                            {TIPS.map(({ icon: Icon, text }) => (
                                <li key={text} className="flex gap-3">
                                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FFF0F5] text-[#B14063]">
                                        <Icon
                                            className="h-4 w-4"
                                            aria-hidden="true"
                                        />
                                    </span>
                                    <span className="pt-1.5 text-sm leading-relaxed text-[#5F5056]">
                                        {text}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </aside>
                </div>
            ) : null}

            {phase === "analyzing" ? (
                <section
                    className={`${SKIN_CARD} text-center`}
                    role="status"
                    aria-live="polite">
                    {items[0]?.photo?.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                            src={items[0].photo.image}
                            alt=""
                            className="mx-auto h-56 w-44 animate-pulse rounded-[24px] object-cover"
                        />
                    ) : null}
                    <p className="mt-4 inline-flex items-center gap-2 text-base font-semibold text-[#2B1B24]">
                        <SkinSpinner className="h-5 w-5 text-[#F999B7]" />
                        Đang phân tích làn da…
                    </p>
                    <p className="mt-1 text-sm text-[#7A6A70]">
                        Việc này có thể mất vài chục giây, bạn đừng đóng trang
                        nhé.
                    </p>
                </section>
            ) : null}

            {phase === "questions" && analysis ? (
                <section className={SKIN_CARD}>
                    <div className="grid gap-6 md:grid-cols-[auto_minmax(0,1fr)]">
                        <ul
                            aria-label="Ảnh đã phân tích"
                            className="flex list-none flex-wrap content-start gap-3 p-0 md:max-w-[9rem] md:flex-col">
                            {sentPhotos.map((image, index) => {
                                const label = photoLabel(
                                    (analysis.photos || [])[index] || "",
                                );
                                return (
                                    <li
                                        key={`${index}-${label}`}
                                        className="text-center">
                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                        <img
                                            src={image}
                                            alt={`Ảnh ${index + 1}${label ? `: ${label.toLowerCase()}` : ""}`}
                                            className="h-28 w-24 rounded-2xl object-cover"
                                        />
                                        {label ? (
                                            <span className="mt-1 block text-xs text-[#7A6A70]">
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
                        onChange={setAnalysis}
                        onDeleted={handleReportDeleted}
                        onRestart={reset}
                    />
                ) : (
                    <section className={SKIN_CARD}>
                        <SkinMessage>
                            Máy chủ chưa trả về kết quả cho lần phân tích này.
                            Bạn thử phân tích lại nhé.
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

            <SkinHistoryList
                reloadKey={historyKey}
                onDeleted={handleHistoryDeleted}
            />

            {cameraOpen && phase === "pick" ? (
                <CameraCapture
                    remaining={Math.max(MAX_SKIN_PHOTOS - items.length, 0)}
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
