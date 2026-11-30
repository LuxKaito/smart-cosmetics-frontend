"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Camera, ScanFace, Stethoscope, Trash2 } from "lucide-react";
import {
    capitalize,
    DOCTOR_ACNE_LEVELS,
    formatSkinDate,
    photoLabel,
} from "../../lib/skin/labels";
import { deleteSkinAnalysis, SkinApiError } from "../../services/skinService";
import { useAuthStore } from "../../stores/authStore";
import LoginPromptButton from "../auth/LoginPromptButton";
import type { SkinAnalysis, SkinResult } from "../../types/skin";
import ResultMetrics from "./ResultMetrics";
import RoutineBoard from "./RoutineBoard";
import RoutineBuilder from "./RoutineBuilder";
import {
    CareNotice,
    PhotoNotes,
    SKIN_BTN_GHOST,
    SKIN_BTN_SECONDARY,
    SKIN_CARD,
    SKIN_COMPACT_CARD,
} from "./SkinUi";
import StoredPhoto from "./StoredPhoto";

/** Kết quả một lần phân tích đã hoàn tất: tóm tắt -> chỉ số -> routine (khách bấm mới dựng) -> cách tính và giới hạn.
 *  Dùng chung cho luồng chính ở /skin (có `localPhotos`: ảnh còn trong trình duyệt) và trang xem lại. */
export default function SkinReport({
    analysis,
    result,
    localPhotos,
    compact = false,
    onChange,
    onDeleted,
    onRestart,
}: {
    analysis: SkinAnalysis;
    result: SkinResult;
    /** Ảnh khách vừa chọn, cùng thứ tự với `analysis.photos`. */
    localPhotos?: string[];
    compact?: boolean;
    onChange: (next: SkinAnalysis) => void;
    onDeleted: () => void;
    /** Có thì nút "Phân tích lại" gọi hàm này; không thì dẫn về /skin. */
    onRestart?: () => void;
}) {
    const user = useAuthStore((state) => state.user);
    const [rebuilding, setRebuilding] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const sectionClass = compact ? SKIN_COMPACT_CARD : SKIN_CARD;

    const capture = result.capture;
    const concerns = result.concerns || [];
    const lesions = result.lesions;
    const photoNames = analysis.photos || [];
    const shownPhotos = photoNames.filter(
        (_, index) => Boolean(localPhotos?.[index]) || analysis.has_photo,
    );
    const doctorReason =
        result.acne_level && DOCTOR_ACNE_LEVELS.includes(result.acne_level)
            ? `Mụn đang ở mức ${result.acne_level}.`
            : "Ảnh có tổn thương giống nang / cục.";

    const handleDelete = async () => {
        if (
            !window.confirm(
                "Xoá lần phân tích da này? Ảnh đã lưu cũng bị xoá.",
            )
        ) {
            return;
        }
        setDeleting(true);
        try {
            await deleteSkinAnalysis(analysis.analysis_id);
            toast.success("Đã xoá lần phân tích da.");
            onDeleted();
        } catch (caught) {
            toast.error(
                caught instanceof SkinApiError
                    ? caught.message
                    : "Chưa xoá được, bạn thử lại nhé.",
            );
            setDeleting(false);
        }
    };

    return (
        <div className="space-y-5">
            {!user && !analysis.in_account ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] border border-[#FFD4E1] bg-white px-5 py-4">
                    <p className="text-sm text-[#5F5056]">
                        Bạn đang dùng với tư cách khách nên kết quả này chỉ được
                        giữ tạm trong 24 giờ. Đăng nhập để các lần phân tích
                        được lưu vào tài khoản và xem lại trong lịch sử.
                    </p>
                    <LoginPromptButton
                        reason="skin"
                        className="rounded-2xl bg-[#F999B7] px-4 py-2.5 text-sm font-semibold text-white"
                    />
                </div>
            ) : null}

            <section className={sectionClass}>
                <p className="text-sm text-[#7A6A70]">
                    Kết quả phân tích da · {formatSkinDate(analysis.created_at)}{" "}
                    · Mã {analysis.analysis_id}
                </p>
                <h2 className="m-0 mt-2 text-3xl font-bold text-[#2B1B24]">
                    {result.display_type}
                </h2>

                <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
                    {photoNames.length > 0 ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF0F5] px-3 py-1 text-[#B14063]">
                            <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                            {photoNames.length} ảnh:{" "}
                            {photoNames
                                .map((name) => photoLabel(name).toLowerCase())
                                .join(", ")}
                        </span>
                    ) : null}
                    {capture && photoNames.includes("front") ? (
                        <span
                            className={`inline-flex items-center rounded-full px-3 py-1 ${
                                capture.detail === "ok"
                                    ? "bg-[#ecf9f0] text-[#1f7a48]"
                                    : "bg-[#fffaf0] text-[#7a5a1e]"
                            }`}>
                            {capture.detail === "ok"
                                ? "Ảnh đủ chi tiết"
                                : "Ảnh hơi ít chi tiết"}
                        </span>
                    ) : null}
                    {(result.skin_types || []).map((type) => (
                        <span
                            key={type}
                            className="inline-flex items-center rounded-full border border-[#FFD4E1] px-3 py-1 text-[#2B1B24]">
                            {capitalize(type)}
                        </span>
                    ))}
                </div>

                {shownPhotos.length > 0 ? (
                    <ul
                        aria-label="Ảnh đã phân tích"
                        className="mt-4 flex list-none flex-wrap gap-3 p-0">
                        {photoNames.map((name, index) => {
                            const local = localPhotos?.[index];
                            if (!local && !analysis.has_photo) return null;
                            const label = photoLabel(name);
                            return (
                                <li key={name} className="text-center">
                                    {local ? (
                                        // eslint-disable-next-line @next/next/no-img-element
                                        <img
                                            src={local}
                                            alt={`Ảnh ${label.toLowerCase()}`}
                                            className="h-36 w-28 rounded-2xl object-cover"
                                        />
                                    ) : (
                                        <StoredPhoto
                                            analysisId={analysis.analysis_id}
                                            pose={name}
                                            alt={`Ảnh ${label.toLowerCase()}`}
                                            className="h-36 w-28 rounded-2xl"
                                        />
                                    )}
                                    <span className="mt-1 block text-xs text-[#7A6A70]">
                                        {label}
                                    </span>
                                </li>
                            );
                        })}
                    </ul>
                ) : null}
                {!analysis.has_photo ? (
                    <p className="mt-3 text-xs text-[#7A6A70]">
                        Ảnh của lần phân tích này không được lưu trên máy chủ,
                        chỉ lưu số liệu.
                    </p>
                ) : null}

                <p className="mt-4 whitespace-pre-line text-base leading-relaxed text-[#2B1B24]">
                    {result.explanation || result.summary}
                </p>

                <PhotoNotes notes={capture?.notes || []} className="mt-4" />

                {result.see_doctor ? (
                    <div className="mt-4 flex gap-3 rounded-2xl border border-[#f0a3b6] bg-[#fff3f7] p-4 text-sm leading-relaxed text-[#8f2f4f]">
                        <Stethoscope
                            className="mt-0.5 h-5 w-5 shrink-0"
                            aria-hidden="true"
                        />
                        <p>
                            <strong>Nên đi khám da liễu.</strong> {doctorReason}{" "}
                            Bạn nên gặp bác sĩ da liễu; mỹ phẩm chỉ hỗ trợ chăm
                            sóc, không thay điều trị.
                        </p>
                    </div>
                ) : null}
                {result.scar_care ? (
                    <div className="mt-4 flex gap-3 rounded-2xl border border-[#f0a3b6] bg-[#fff3f7] p-4 text-sm leading-relaxed text-[#8f2f4f]">
                        <Stethoscope
                            className="mt-0.5 h-5 w-5 shrink-0"
                            aria-hidden="true"
                        />
                        <p>
                            Ảnh có nhiều vết giống sẹo mụn. Mỹ phẩm chỉ hỗ trợ
                            làm mờ thâm và sẹo nông; sẹo lõm hay sẹo lồi cần bác
                            sĩ da liễu khám và điều trị.
                        </p>
                    </div>
                ) : null}

                <CareNotice className="mt-4" />
            </section>

            <section className={sectionClass} aria-labelledby="skin-metrics">
                <h2
                    id="skin-metrics"
                    className="m-0 text-xl font-bold text-[#2B1B24]">
                    Da bạn hôm nay
                </h2>
                <div className="mt-4">
                    <ResultMetrics result={result} />
                </div>

                <dl className="mt-5 grid gap-3 text-sm md:grid-cols-2">
                    <div className="rounded-2xl border border-[#FFD4E1] p-4">
                        <dt className="font-semibold text-[#7A6A70]">
                            Mức độ mụn (ước tính)
                        </dt>
                        <dd className="m-0 mt-1 text-base font-bold text-[#2B1B24]">
                            {result.acne_level
                                ? capitalize(result.acne_level)
                                : "Không thấy rõ"}
                        </dd>
                        {lesions ? (
                            <dd className="m-0 mt-1 leading-relaxed text-[#7A6A70]">
                                {lesions.non_inflammatory} nhân mụn ·{" "}
                                {lesions.inflammatory} mụn viêm ·{" "}
                                {lesions.nodular} nang / cục
                                {lesions.scars
                                    ? ` · ${lesions.scars} vết sẹo`
                                    : ""}
                                . Mức ước tính theo thang của Bộ Y tế, AI có thể
                                bỏ sót nốt nhỏ.
                            </dd>
                        ) : null}
                    </div>
                    <div className="rounded-2xl border border-[#FFD4E1] p-4">
                        <dt className="font-semibold text-[#7A6A70]">
                            Các vấn đề cần lưu ý
                        </dt>
                        {concerns.length > 0 ? (
                            <dd className="m-0 mt-2">
                                <ul className="flex list-none flex-wrap gap-2 p-0">
                                    {concerns.map((concern) => (
                                        <li
                                            key={concern.id}
                                            className="rounded-full bg-[#FFF0F5] px-3 py-1 text-[#B14063]">
                                            {concern.label}
                                            {concern.level
                                                ? ` (${concern.level})`
                                                : ""}
                                        </li>
                                    ))}
                                </ul>
                            </dd>
                        ) : (
                            <dd className="m-0 mt-1 text-[#2B1B24]">
                                Chưa thấy vấn đề rõ rệt.
                            </dd>
                        )}
                    </div>
                </dl>
            </section>

            <section className={sectionClass} aria-label="Routine chăm sóc da">
                {analysis.routine && !rebuilding ? (
                    <>
                        <RoutineBoard routine={analysis.routine} />
                        <button
                            type="button"
                            onClick={() => setRebuilding(true)}
                            className={`mt-5 ${SKIN_BTN_SECONDARY}`}>
                            Đổi ngân sách và dựng lại routine
                        </button>
                    </>
                ) : (
                    <>
                        <h2 className="m-0 text-xl font-bold text-[#2B1B24]">
                            {rebuilding
                                ? "Dựng lại routine"
                                : "Bạn có muốn xây dựng routine theo kết quả này không?"}
                        </h2>
                        <p className="mt-1 text-sm leading-relaxed text-[#7A6A70]">
                            Các bước sáng, tối và hằng tuần với sản phẩm đang
                            còn hàng, chọn theo loại da và vấn đề da của bạn,
                            tránh thành phần bạn từng báo dị ứng với trợ lý.
                        </p>
                        <div className="mt-4">
                            <RoutineBuilder
                                analysisId={analysis.analysis_id}
                                initialBudget={analysis.max_price ?? null}
                                rebuild={rebuilding}
                                onBuilt={(next) => {
                                    setRebuilding(false);
                                    onChange(next);
                                }}
                            />
                        </div>
                        {rebuilding ? (
                            <button
                                type="button"
                                onClick={() => setRebuilding(false)}
                                className={`mt-3 ${SKIN_BTN_GHOST}`}>
                                Giữ routine hiện tại
                            </button>
                        ) : null}
                    </>
                )}
            </section>

            <section className={sectionClass}>
                <details>
                    <summary className="cursor-pointer text-sm font-bold text-[#2B1B24]">
                        Kết quả này được tính thế nào
                    </summary>
                    <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-[#7A6A70]">
                        <li>
                            Mụn: mô hình AI tìm từng nốt trên ảnh; kể cả trên
                            ảnh rõ nét, AI vẫn có thể bỏ sót nốt nhỏ.
                        </li>
                        <li>
                            Vùng da đỏ, nếp nhăn: so với các khuôn mặt mẫu; màu
                            da phụ thuộc ánh sáng nên chỉ để tham khảo.
                        </li>
                        <li>
                            Độ dầu, độ khô, độ nhạy cảm: chủ yếu từ câu trả lời
                            của bạn, vì ảnh không cho biết chắc những điều này.
                        </li>
                        <li>
                            Lời giải thích do AI viết lại từ các con số trên; AI
                            không xem ảnh của bạn.
                        </li>
                        <li>
                            Kết quả chỉ để tham khảo khi chọn mỹ phẩm, không
                            thay cho bác sĩ da liễu.
                        </li>
                    </ul>
                </details>
                <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-[#FFE5ED] pt-4">
                    {onRestart ? (
                        <button
                            type="button"
                            onClick={onRestart}
                            className={SKIN_BTN_SECONDARY}>
                            <ScanFace className="h-4 w-4" aria-hidden="true" />
                            Phân tích lại
                        </button>
                    ) : (
                        <Link href="/skin" className={SKIN_BTN_SECONDARY}>
                            <ScanFace className="h-4 w-4" aria-hidden="true" />
                            Phân tích lại
                        </Link>
                    )}
                    <button
                        type="button"
                        onClick={() => void handleDelete()}
                        disabled={deleting}
                        className={`ml-auto ${SKIN_BTN_GHOST}`}>
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                        Xoá lần phân tích này
                    </button>
                </div>
            </section>
        </div>
    );
}
