"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ChevronLeft, RefreshCw, ScanFace } from "lucide-react";
import Header from "../../../../components/layout/Header";
import Footer from "../../../../components/layout/Footer";
import QuestionStep from "../../../../components/skin/QuestionStep";
import SkinReport from "../../../../components/skin/SkinReport";
import {
    SKIN_BTN_PRIMARY,
    SKIN_BTN_SECONDARY,
    SKIN_CARD,
    SkinMessage,
    SkinSpinner,
} from "../../../../components/skin/SkinUi";
import {
    fetchSkinAnalysis,
    SkinApiError,
} from "../../../../services/skinService";
import type { SkinAnalysis } from "../../../../types/skin";

type ReportState =
    | { status: "loading" }
    | { status: "error"; message: string; missing: boolean }
    | { status: "ready"; analysis: SkinAnalysis };

/** Mã trong URL có thể còn ở dạng mã hoá phần trăm; giải mã không được thì dùng nguyên văn. */
function readId(value: string | string[] | undefined): string {
    const raw = Array.isArray(value) ? value[0] : value;
    if (!raw) return "";
    try {
        return decodeURIComponent(raw);
    } catch {
        return raw;
    }
}

// Xem lại một lần phân tích da đã lưu (GET /ai/skin/analyses/:id). Bản nháp bỏ dở thì hỏi tiếp câu hỏi;
// kết quả của người khác hoặc đã bị xoá thì máy chủ trả 404.
export default function SkinReportPage() {
    const router = useRouter();
    const params = useParams<{ id: string }>();
    const id = readId(params?.id);
    const [state, setState] = useState<ReportState>({ status: "loading" });
    const [keepPhotos, setKeepPhotos] = useState(false);
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        if (!id) return;
        let active = true;
        setState({ status: "loading" });
        fetchSkinAnalysis(id)
            .then((analysis) => {
                if (!active) return;
                if (!analysis?.analysis_id) {
                    setState({
                        status: "error",
                        message:
                            "Máy chủ trả về dữ liệu không đọc được. Bạn thử lại nhé.",
                        missing: false,
                    });
                    return;
                }
                setState({ status: "ready", analysis });
            })
            .catch((caught: unknown) => {
                if (!active) return;
                const known = caught instanceof SkinApiError;
                setState({
                    status: "error",
                    message: known
                        ? caught.message
                        : "Chưa tải được kết quả phân tích da. Bạn thử lại nhé.",
                    missing: known && caught.status === 404,
                });
            });
        return () => {
            active = false;
        };
    }, [id, attempt]);

    const setAnalysis = (analysis: SkinAnalysis) =>
        setState({ status: "ready", analysis });

    return (
        <div className="min-h-screen bg-[#FFF7FA] text-[#2B1B24]">
            <Header />
            <main className="mx-auto max-w-5xl px-4 py-8">
                <Link
                    href="/skin"
                    className="inline-flex items-center gap-1 text-sm font-semibold text-[#B14063] hover:underline">
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    Phân tích da
                </Link>
                <h1 className="mt-2 text-3xl font-bold text-[#2B1B24]">
                    Kết quả phân tích da
                </h1>

                <div className="mt-6">
                    {state.status === "loading" ? (
                        <section className={SKIN_CARD}>
                            <p
                                role="status"
                                className="flex items-center gap-2 text-sm text-[#7A6A70]">
                                <SkinSpinner />
                                Đang tải kết quả…
                            </p>
                        </section>
                    ) : null}

                    {state.status === "error" ? (
                        <section className={SKIN_CARD}>
                            <SkinMessage>{state.message}</SkinMessage>
                            {state.missing ? (
                                <p className="mt-3 text-sm leading-relaxed text-[#7A6A70]">
                                    Kết quả có thể đã bị xoá, đã hết hạn lưu tạm
                                    (24 giờ với khách chưa đăng nhập) hoặc thuộc
                                    về tài khoản khác.
                                </p>
                            ) : null}
                            <div className="mt-4 flex flex-wrap gap-3">
                                <button
                                    type="button"
                                    onClick={() =>
                                        setAttempt((current) => current + 1)
                                    }
                                    className={SKIN_BTN_SECONDARY}>
                                    <RefreshCw
                                        className="h-4 w-4"
                                        aria-hidden="true"
                                    />
                                    Thử lại
                                </button>
                                <Link href="/skin" className={SKIN_BTN_PRIMARY}>
                                    <ScanFace
                                        className="h-4 w-4"
                                        aria-hidden="true"
                                    />
                                    Phân tích da
                                </Link>
                            </div>
                        </section>
                    ) : null}

                    {state.status === "ready" ? (
                        state.analysis.result ? (
                            <SkinReport
                                key={state.analysis.analysis_id}
                                analysis={state.analysis}
                                result={state.analysis.result}
                                onChange={setAnalysis}
                                onDeleted={() => router.replace("/skin")}
                            />
                        ) : (
                            // Bản nháp: ảnh đã phân tích nhưng khách chưa trả lời câu hỏi nên chưa có kết quả.
                            <section className={SKIN_CARD}>
                                <QuestionStep
                                    key={state.analysis.analysis_id}
                                    analysis={state.analysis}
                                    keepPhotos={keepPhotos}
                                    onKeepPhotosChange={setKeepPhotos}
                                    onDone={setAnalysis}
                                />
                            </section>
                        )
                    ) : null}
                </div>
            </main>
            <Footer />
        </div>
    );
}
