"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { answerSkinQuestions, SkinApiError } from "../../services/skinService";
import type { SkinAnalysis, SkinAnswers } from "../../types/skin";
import {
    KeepPhotosChoice,
    SKIN_BTN_GHOST,
    SKIN_BTN_PRIMARY,
    SKIN_COMPACT_PRIMARY,
    SkinMessage,
    SkinSpinner,
} from "./SkinUi";

/** Hỏi từng câu một (tối đa 3 câu ảnh không trả lời được), kèm ô lưu ảnh gọn; câu cuối là "Xem kết quả".
 *  Máy chủ không hỏi câu nào thì chỉ còn nút "Xem kết quả". */
export default function QuestionStep({
    analysis,
    keepPhotos,
    compact = false,
    onKeepPhotosChange,
    onDone,
}: {
    analysis: SkinAnalysis;
    keepPhotos: boolean;
    compact?: boolean;
    onKeepPhotosChange: (value: boolean) => void;
    onDone: (final: SkinAnalysis) => void;
}) {
    const questions = analysis.question_items || [];
    const [step, setStep] = useState(0);
    const [answers, setAnswers] = useState<SkinAnswers>({});
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    const question = questions[step];
    const isLast = step >= questions.length - 1;
    const chosen = question ? answers[question.id] : undefined;

    const submit = async () => {
        setBusy(true);
        setError("");
        try {
            onDone(
                await answerSkinQuestions(
                    analysis.analysis_id,
                    answers,
                    keepPhotos,
                ),
            );
        } catch (caught) {
            setError(
                caught instanceof SkinApiError
                    ? caught.message
                    : "Chưa lưu được câu trả lời. Bạn thử lại nhé.",
            );
            setBusy(false);
        }
    };

    return (
        <div className="space-y-4">
            <div>
                <h2 className="m-0 text-xl font-bold text-[#2B1B24]">
                    Trả lời nhanh
                </h2>
                <p className="mt-1 text-sm text-[#7A6A70]">
                    Vài câu ảnh không trả lời được.
                </p>
            </div>

            {question ? (
                <>
                    <div className="flex items-center gap-3">
                        <p className="shrink-0 text-sm font-semibold text-[#B14063]">
                            Câu {step + 1}/{questions.length}
                        </p>
                        <div
                            className="flex flex-1 gap-1.5"
                            role="progressbar"
                            aria-label="Tiến độ câu hỏi"
                            aria-valuemin={1}
                            aria-valuemax={questions.length}
                            aria-valuenow={step + 1}>
                            {questions.map((item, index) => (
                                <span
                                    key={item.id}
                                    className={`h-1.5 flex-1 rounded-full transition-colors motion-reduce:transition-none ${
                                        index <= step
                                            ? "bg-[#F999B7]"
                                            : "bg-[#FFE5ED]"
                                    }`}
                                />
                            ))}
                        </div>
                    </div>
                    <fieldset className="m-0 border-0 p-0">
                        <legend className="p-0 text-lg font-semibold leading-snug text-[#2B1B24]">
                            {question.text}
                        </legend>
                        <div
                            role="radiogroup"
                            aria-label={question.text}
                            className="mt-3 grid gap-2.5">
                            {question.options.map((option) => {
                                const selected = chosen === option.value;
                                return (
                                    <button
                                        key={option.value}
                                        type="button"
                                        role="radio"
                                        aria-checked={selected}
                                        disabled={busy}
                                        onClick={() =>
                                            setAnswers((current) => ({
                                                ...current,
                                                [question.id]: option.value,
                                            }))
                                        }
                                        className={`flex items-center gap-3 px-4 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B14063] disabled:cursor-not-allowed ${
                                            compact ? "min-h-11 rounded-xl border py-2 text-sm" : "min-h-[52px] rounded-2xl border-2 py-3 text-base"
                                        } ${
                                            selected
                                                ? "border-[#F999B7] bg-[#FFF7FA] font-semibold text-[#2B1B24]"
                                                : "border-[#FFD4E1] bg-white text-[#2B1B24] hover:border-[#F999B7]"
                                        }`}>
                                        <span
                                            aria-hidden="true"
                                            className={`h-[18px] w-[18px] shrink-0 rounded-full ${
                                                selected
                                                    ? "border-[5px] border-[#F999B7]"
                                                    : "border-2 border-[#FFD4E1]"
                                            }`}
                                        />
                                        {option.label}
                                    </button>
                                );
                            })}
                        </div>
                    </fieldset>
                </>
            ) : (
                <p className="text-sm text-[#7A6A70]">
                    Ảnh đã đủ thông tin, không cần hỏi thêm.
                </p>
            )}

            <KeepPhotosChoice
                checked={keepPhotos}
                onChange={onKeepPhotosChange}
                disabled={busy}
                compact={compact}
            />

            {error ? <SkinMessage>{error}</SkinMessage> : null}

            <div className="flex items-center justify-between gap-3">
                {step > 0 ? (
                    <button
                        type="button"
                        onClick={() => setStep((current) => current - 1)}
                        disabled={busy}
                        className={SKIN_BTN_GHOST}>
                        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                        Quay lại
                    </button>
                ) : (
                    <span />
                )}
                <button
                    type="button"
                    disabled={busy || (Boolean(question) && !chosen)}
                    onClick={() =>
                        isLast
                            ? void submit()
                            : setStep((current) => current + 1)
                    }
                    className={compact ? `${SKIN_COMPACT_PRIMARY} min-w-36` : `${SKIN_BTN_PRIMARY} min-h-12 min-w-[9rem] text-base`}>
                    {busy ? <SkinSpinner /> : null}
                    {isLast ? "Xem kết quả" : "Tiếp"}
                    {!busy && !isLast ? (
                        <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    ) : null}
                </button>
            </div>
        </div>
    );
}
