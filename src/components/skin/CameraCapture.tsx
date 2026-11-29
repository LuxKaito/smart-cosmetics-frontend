"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, CameraOff, ImagePlus, X } from "lucide-react";
import { toCanvas } from "../../lib/skin/image";
import type { TrayItem } from "./PhotoPicker";
import { SkinSpinner } from "./SkinUi";

type Phase = "starting" | "live" | "denied" | "unsupported" | "failed";

/** Góc khuôn mặt nên chụp tiếp theo. */
export type CameraNextKind = "front" | "left" | "right";

const PROBLEM_TEXT: Record<Exclude<Phase, "starting" | "live">, string> = {
    denied: "Chưa mở được camera. Bạn cho phép dùng camera hoặc chọn ảnh có sẵn nhé.",
    unsupported: "Trình duyệt này không mở được camera. Bạn chọn ảnh có sẵn nhé.",
    failed: "Chưa chụp được bằng camera. Bạn chọn ảnh có sẵn nhé.",
};

// Lời dẫn trái / phải, đã đối chiếu với cách máy xếp góc (src/lib/skin/photo.ts, headPose + kindOfFace):
// "left" khi yaw > 0, tức mũi lệch về phía điểm 454 = mép má TRÁI của chính người trong ảnh. Ảnh chụp ra
// không lật (toCanvas), nên khách quay mặt sang trái CỦA MÌNH thì ảnh được xếp "left" (KIND_LABEL "Nghiêng trái").
// Hình xem trước lật như gương: khách quay sang trái của mình thì mặt trong khung cũng quay về phía trái màn hình.
// Vì vậy "sang trái" + mũi tên trái khớp cả cảm nhận của khách lẫn nhãn máy đặt, không cần đảo trái / phải.
const GUIDE: Record<CameraNextKind, ReactNode> = {
    front: "Nhìn thẳng vào camera",
    left: (
        <>
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            Quay nhẹ mặt sang trái
        </>
    ),
    right: (
        <>
            Quay nhẹ mặt sang phải
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        </>
    ),
};

const FOCUSABLE =
    'button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Camera gần toàn màn hình: khung oval canh mặt, lời dẫn theo góc còn thiếu, nút chụp tròn lớn, dải ảnh đã có.
 *  Hình xem trước lật gương cho dễ canh; ảnh chụp ra KHÔNG lật. Không có quyền / không có camera thì báo và mời
 *  chọn tệp. Camera tắt khi đóng hoặc gỡ thành phần. */
export default function CameraCapture({
    remaining,
    items,
    nextKind,
    checking,
    onCapture,
    onPickFile,
    onClose,
}: {
    /** Số ảnh còn chụp thêm được. */
    remaining: number;
    /** Ảnh đã có trong lần phân tích này (hiện ở dải dưới và trên nút "Xong"). */
    items: TrayItem[];
    /** Góc nên chụp tiếp, chọn theo góc còn thiếu trong các ảnh đã đọc xong; null: lời dẫn chung. */
    nextKind: CameraNextKind | null;
    /** Còn ảnh đang được đọc: chưa biết góc nào còn thiếu. */
    checking: boolean;
    onCapture: (canvas: HTMLCanvasElement) => void;
    onPickFile: () => void;
    onClose: () => void;
}) {
    const videoRef = useRef<HTMLVideoElement>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const panelRef = useRef<HTMLDivElement>(null);
    const shutterRef = useRef<HTMLButtonElement>(null);
    const closeRef = useRef<HTMLButtonElement>(null);
    const [phase, setPhase] = useState<Phase>("starting");
    const [flash, setFlash] = useState(0);
    const reduceMotion = useReducedMotion();

    useEffect(() => {
        let stopped = false;
        const stop = () => {
            streamRef.current?.getTracks().forEach((track) => track.stop());
            streamRef.current = null;
        };

        const start = async () => {
            if (!navigator.mediaDevices?.getUserMedia) {
                setPhase("unsupported");
                return;
            }
            let stream: MediaStream;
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
                // Đã đóng trong lúc chờ quyền: tắt đúng luồng này, không đụng tới luồng của lần mở sau.
                stream.getTracks().forEach((track) => track.stop());
                return;
            }
            streamRef.current = stream;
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

    // Khoá cuộn trang phía sau; trả lại tiêu điểm cho nút đã mở camera khi đóng.
    useEffect(() => {
        const opener =
            document.activeElement instanceof HTMLElement
                ? document.activeElement
                : null;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        closeRef.current?.focus();
        return () => {
            document.body.style.overflow = previousOverflow;
            if (opener?.isConnected) opener.focus();
        };
    }, []);

    useEffect(() => {
        if (phase === "live") shutterRef.current?.focus();
    }, [phase]);

    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                event.preventDefault();
                onClose();
                return;
            }
            // Giữ phím Tab trong hộp thoại.
            if (event.key !== "Tab" || !panelRef.current) return;
            const focusable = Array.from(
                panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE),
            );
            if (!focusable.length) return;
            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            const active = document.activeElement;
            if (event.shiftKey && (active === first || !panelRef.current.contains(active))) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && active === last) {
                event.preventDefault();
                first.focus();
            }
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [onClose]);

    const capture = () => {
        const video = videoRef.current;
        if (!video || !video.videoWidth || !video.videoHeight) return;
        try {
            // Chụp nguyên khung hình của camera (không cắt theo phần đang hiện, không lật gương).
            onCapture(toCanvas(video, video.videoWidth, video.videoHeight));
            setFlash((current) => current + 1);
        } catch {
            streamRef.current?.getTracks().forEach((track) => track.stop());
            streamRef.current = null;
            setPhase("failed");
        }
    };

    const blocked = phase !== "starting" && phase !== "live";
    const count = items.length;

    const guide: ReactNode = checking ? (
        <>
            <SkinSpinner className="h-4 w-4" />
            Đang xem ảnh vừa chụp…
        </>
    ) : nextKind ? (
        GUIDE[nextKind]
    ) : (
        "Đưa mặt vào giữa khung"
    );

    if (typeof document === "undefined") return null;

    return createPortal(
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="skin-camera-title"
            className="fixed inset-0 z-[1000] flex items-center justify-center bg-[#120A0E]/90 md:p-6">
            <div
                ref={panelRef}
                className="relative flex h-dvh w-full flex-col overflow-hidden bg-[#1A1015] text-white md:h-[min(calc(70vh+7rem),calc(100dvh-3rem))] md:max-w-[56rem] md:rounded-[28px] md:shadow-[0_28px_80px_rgba(0,0,0,0.45)]">
                <div className="relative min-h-0 flex-1 overflow-hidden bg-black">
                    {blocked ? (
                        <div className="flex h-full flex-col items-center justify-center gap-4 px-6 text-center">
                            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white/10">
                                <CameraOff
                                    className="h-7 w-7 text-[#FFD4E1]"
                                    aria-hidden="true"
                                />
                            </span>
                            <p
                                role="alert"
                                className="max-w-xs text-base font-semibold leading-relaxed">
                                {PROBLEM_TEXT[phase]}
                            </p>
                            <div className="flex flex-wrap justify-center gap-3">
                                <button
                                    type="button"
                                    onClick={onPickFile}
                                    className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[#F999B7] px-6 text-base font-semibold text-white transition hover:bg-[#f587aa] focus:outline-none focus-visible:ring-2 focus-visible:ring-white">
                                    <ImagePlus
                                        className="h-5 w-5"
                                        aria-hidden="true"
                                    />
                                    Chọn ảnh có sẵn
                                </button>
                                <button
                                    type="button"
                                    onClick={onClose}
                                    className="inline-flex min-h-12 items-center rounded-full bg-white/10 px-6 text-base font-semibold transition hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-white">
                                    Đóng
                                </button>
                            </div>
                        </div>
                    ) : (
                        <>
                            <video
                                ref={videoRef}
                                playsInline
                                muted
                                className="absolute inset-0 h-full w-full -scale-x-100 object-cover"
                            />

                            {phase === "live" ? (
                                // Khung oval canh mặt; phần ngoài khung tối đi nhờ bóng đổ rất rộng.
                                <div
                                    aria-hidden="true"
                                    className="pointer-events-none absolute left-1/2 top-[52%] aspect-[3/4] h-[62%] max-w-[82%] -translate-x-1/2 -translate-y-1/2 rounded-[50%] border-2 border-white/85 shadow-[0_0_0_200vmax_rgba(10,4,8,0.45)]"
                                />
                            ) : (
                                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-6 text-center">
                                    <SkinSpinner className="h-8 w-8 text-[#F999B7]" />
                                    <p className="text-base font-semibold">
                                        Đang mở camera…
                                    </p>
                                    <p className="text-sm text-white/75">
                                        Bấm &quot;Cho phép&quot; khi được hỏi.
                                    </p>
                                </div>
                            )}

                            {flash > 0 && !reduceMotion ? (
                                <motion.div
                                    key={flash}
                                    aria-hidden="true"
                                    initial={{ opacity: 0.9 }}
                                    animate={{ opacity: 0 }}
                                    transition={{ duration: 0.4, ease: "easeOut" }}
                                    className="pointer-events-none absolute inset-0 z-20 bg-white"
                                />
                            ) : null}

                            {phase === "live" ? (
                                <div className="pointer-events-none absolute inset-x-0 top-20 z-10 flex justify-center px-4">
                                    <p
                                        aria-live="polite"
                                        className="inline-flex items-center gap-2 rounded-full bg-black/60 px-4 py-2.5 text-base font-semibold shadow-lg backdrop-blur-sm">
                                        {guide}
                                    </p>
                                </div>
                            ) : null}
                        </>
                    )}

                    <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-3 bg-gradient-to-b from-black/65 to-transparent px-4 pb-6 pt-[max(0.75rem,env(safe-area-inset-top))]">
                        <div className="flex min-w-0 items-center gap-2">
                            <h2
                                id="skin-camera-title"
                                className="m-0 truncate text-base font-bold text-white">
                                Chụp ảnh khuôn mặt
                            </h2>
                            {remaining > 0 ? (
                                <span className="shrink-0 rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold">
                                    Còn {remaining} ảnh
                                </span>
                            ) : null}
                        </div>
                        <button
                            ref={closeRef}
                            type="button"
                            onClick={onClose}
                            aria-label="Đóng camera"
                            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-white">
                            <X className="h-5 w-5" aria-hidden="true" />
                        </button>
                    </div>
                </div>

                {blocked ? null : (
                    <div className="grid shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 md:px-6">
                        <ul
                            aria-label={`Ảnh đã có: ${count}`}
                            className="m-0 flex min-w-0 list-none items-center gap-1.5 p-0">
                            {items.map((item, index) => (
                                <li
                                    key={item.id}
                                    className="flex h-14 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border-2 border-white/70 bg-white/10">
                                    {item.photo?.image ? (
                                        // eslint-disable-next-line @next/next/no-img-element
                                        <img
                                            src={item.photo.image}
                                            alt={`Ảnh ${index + 1}`}
                                            className="h-full w-full object-cover"
                                        />
                                    ) : item.photo ? null : (
                                        <SkinSpinner className="h-4 w-4 text-white" />
                                    )}
                                </li>
                            ))}
                        </ul>

                        <button
                            ref={shutterRef}
                            type="button"
                            onClick={capture}
                            disabled={phase !== "live" || remaining < 1}
                            aria-label="Chụp ảnh"
                            className="group flex h-[76px] w-[76px] items-center justify-center rounded-full border-4 border-white p-1.5 transition focus:outline-none focus-visible:ring-4 focus-visible:ring-[#F999B7] focus-visible:ring-offset-2 focus-visible:ring-offset-[#1A1015] disabled:cursor-not-allowed disabled:opacity-40">
                            <span className="block h-full w-full rounded-full bg-white transition group-hover:bg-[#FFD4E1] group-active:scale-90 motion-reduce:transition-none" />
                        </button>

                        <div className="flex justify-end">
                            <button
                                type="button"
                                onClick={onClose}
                                aria-label={count ? `Xong, đã có ${count} ảnh` : "Xong"}
                                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white/15 px-5 text-base font-semibold text-white transition hover:bg-white/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-white">
                                Xong
                                {count ? (
                                    <span
                                        aria-hidden="true"
                                        className="flex h-6 min-w-6 items-center justify-center rounded-full bg-[#F999B7] px-1.5 text-xs font-bold">
                                        {count}
                                    </span>
                                ) : null}
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>,
        document.body,
    );
}
