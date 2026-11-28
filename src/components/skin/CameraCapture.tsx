"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, ImagePlus, X } from "lucide-react";
import { toCanvas } from "../../lib/skin/image";
import { SkinSpinner } from "./SkinUi";

type Phase = "starting" | "live" | "denied" | "unsupported" | "failed";

const PROBLEM_TEXT: Record<Exclude<Phase, "starting" | "live">, string> = {
    denied: "Trang chưa được phép dùng camera, hoặc máy không có camera. Bạn cho phép dùng camera rồi thử lại, hoặc chọn ảnh có sẵn trong máy.",
    unsupported:
        "Trình duyệt này không mở được camera. Bạn chọn ảnh có sẵn trong máy nhé.",
    failed: "Chưa chụp được bằng camera trên máy này. Bạn chọn ảnh có sẵn trong máy nhé.",
};

/** Chụp ảnh bằng camera của thiết bị. Hình xem trước lật gương cho dễ canh; ảnh chụp ra KHÔNG lật.
 *  Không có quyền / không có camera thì báo và mời chọn tệp. Camera tắt khi đóng hoặc gỡ thành phần. */
export default function CameraCapture({
    remaining,
    onCapture,
    onPickFile,
    onClose,
}: {
    /** Số ảnh còn chụp thêm được. */
    remaining: number;
    onCapture: (canvas: HTMLCanvasElement) => void;
    onPickFile: () => void;
    onClose: () => void;
}) {
    const videoRef = useRef<HTMLVideoElement>(null);
    const [phase, setPhase] = useState<Phase>("starting");

    useEffect(() => {
        let stream: MediaStream | null = null;
        let stopped = false;
        const stop = () => {
            stream?.getTracks().forEach((track) => track.stop());
            stream = null;
        };

        const start = async () => {
            if (!navigator.mediaDevices?.getUserMedia) {
                setPhase("unsupported");
                return;
            }
            try {
                stream = await navigator.mediaDevices.getUserMedia({
                    // Xin độ phân giải cao: nhiều điểm ảnh trên da hơn thì thấy được nốt nhỏ hơn.
                    video: {
                        facingMode: "user",
                        width: { ideal: 1920 },
                        height: { ideal: 1080 },
                    },
                    audio: false,
                });
            } catch {
                if (!stopped) setPhase("denied");
                return;
            }
            const video = videoRef.current;
            if (stopped || !video) {
                stop();
                return;
            }
            video.srcObject = stream;
            try {
                await video.play();
                if (!stopped) setPhase("live");
            } catch {
                if (!stopped) {
                    stop();
                    setPhase("failed");
                }
            }
        };

        void start();
        return () => {
            stopped = true;
            stop();
        };
    }, []);

    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (event.key === "Escape") onClose();
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [onClose]);

    const capture = () => {
        const video = videoRef.current;
        if (!video || !video.videoWidth || !video.videoHeight) return;
        try {
            onCapture(toCanvas(video, video.videoWidth, video.videoHeight));
        } catch {
            setPhase("failed");
        }
    };

    const blocked = phase !== "starting" && phase !== "live";

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-label="Chụp ảnh khuôn mặt"
            className="fixed inset-0 z-[1000] flex items-center justify-center bg-[#2B1B24]/80 p-4">
            <div className="flex max-h-full w-full max-w-lg flex-col overflow-hidden rounded-[24px] bg-white shadow-[0_28px_80px_rgba(43,27,36,0.3)]">
                <div className="flex items-center justify-between gap-3 px-5 py-4">
                    <p className="text-base font-bold text-[#2B1B24]">
                        Chụp ảnh khuôn mặt
                    </p>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Đóng camera"
                        className="flex h-9 w-9 items-center justify-center rounded-full border border-[#FFD4E1] text-[#7A6A70] transition hover:bg-[#FFF7FA]">
                        <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                </div>

                {blocked ? (
                    <div className="px-5 pb-6">
                        <div
                            role="alert"
                            className="rounded-2xl border border-[#f0a3b6] bg-[#fff3f7] px-4 py-3 text-sm leading-relaxed text-[#b14063]">
                            {PROBLEM_TEXT[phase]}
                        </div>
                        <div className="mt-4 flex flex-wrap gap-3">
                            <button
                                type="button"
                                onClick={onPickFile}
                                className="inline-flex items-center gap-2 rounded-2xl bg-[#F999B7] px-5 py-3 text-sm font-semibold text-white">
                                <ImagePlus
                                    className="h-4 w-4"
                                    aria-hidden="true"
                                />
                                Chọn ảnh từ máy
                            </button>
                            <button
                                type="button"
                                onClick={onClose}
                                className="rounded-2xl border border-[#FFD4E1] px-5 py-3 text-sm font-semibold text-[#2B1B24]">
                                Đóng
                            </button>
                        </div>
                    </div>
                ) : (
                    <>
                        <div className="relative min-h-0 flex-1 bg-[#2B1B24]">
                            <video
                                ref={videoRef}
                                playsInline
                                muted
                                className="max-h-[60vh] w-full -scale-x-100 object-contain"
                            />
                            {phase === "starting" ? (
                                <div className="absolute inset-0 flex min-h-[200px] flex-col items-center justify-center gap-2 text-sm text-white">
                                    <SkinSpinner className="h-7 w-7" />
                                    Đang mở camera… Bạn cho phép dùng camera khi
                                    được hỏi nhé.
                                </div>
                            ) : null}
                        </div>
                        <div className="px-5 py-4">
                            <p className="text-sm leading-relaxed text-[#7A6A70]">
                                Đưa mặt lại gần cho lấp đầy khung, đứng chỗ đủ
                                sáng. Chụp thẳng trước, sau đó có thể chụp thêm
                                nghiêng trái, nghiêng phải. Còn chụp được{" "}
                                {remaining} ảnh.
                            </p>
                            <div className="mt-3 flex flex-wrap gap-3">
                                <button
                                    type="button"
                                    onClick={capture}
                                    disabled={phase !== "live" || remaining < 1}
                                    className="inline-flex items-center gap-2 rounded-2xl bg-[#F999B7] px-5 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60">
                                    <Camera
                                        className="h-4 w-4"
                                        aria-hidden="true"
                                    />
                                    Chụp
                                </button>
                                <button
                                    type="button"
                                    onClick={onClose}
                                    className="rounded-2xl border border-[#FFD4E1] px-5 py-3 text-sm font-semibold text-[#2B1B24]">
                                    Xong
                                </button>
                            </div>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
