"use client";

import { useEffect, useState } from "react";
import { ImageOff } from "lucide-react";
import { fetchSkinPhoto } from "../../services/skinService";

type PhotoState =
    | { status: "loading" }
    | { status: "missing" }
    | { status: "ready"; url: string };

/** Ảnh đã lưu của một lần phân tích. Ảnh cần cookie nên được tải bằng fetch rồi hiện qua object URL
 *  (thu hồi khi đổi ảnh hoặc gỡ thành phần). Không tải được thì hiện ô trống. */
export default function StoredPhoto({
    analysisId,
    pose,
    alt,
    className = "",
}: {
    analysisId: string;
    pose: string;
    alt: string;
    className?: string;
}) {
    const [state, setState] = useState<PhotoState>({ status: "loading" });

    useEffect(() => {
        const controller = new AbortController();
        let objectUrl = "";
        setState({ status: "loading" });
        fetchSkinPhoto(analysisId, pose, controller.signal)
            .then((blob) => {
                if (controller.signal.aborted) return;
                objectUrl = URL.createObjectURL(blob);
                setState({ status: "ready", url: objectUrl });
            })
            .catch(() => {
                if (!controller.signal.aborted) setState({ status: "missing" });
            });
        return () => {
            controller.abort();
            if (objectUrl) URL.revokeObjectURL(objectUrl);
        };
    }, [analysisId, pose]);

    if (state.status !== "ready") {
        const loading = state.status === "loading";
        return (
            <div
                role="img"
                aria-label={loading ? "Đang tải ảnh" : "Không tải được ảnh"}
                className={`flex items-center justify-center bg-[#FFF7FA] text-[#F999B7] ${className} ${
                    loading ? "animate-pulse" : ""
                }`}>
                {loading ? null : (
                    <ImageOff className="h-5 w-5" aria-hidden="true" />
                )}
            </div>
        );
    }

    return (
        // eslint-disable-next-line @next/next/no-img-element
        <img
            src={state.url}
            alt={alt}
            className={`object-cover ${className}`}
        />
    );
}
