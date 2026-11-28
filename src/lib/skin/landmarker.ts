// MediaPipe Face Landmarker chạy ngay trên trình duyệt: ở bước này ảnh KHÔNG rời máy của khách.
// Runtime wasm và model do chính web này phát (public/mediapipe, public/models).
// Chỉ gọi từ trình duyệt (trong effect / hàm xử lý sự kiện), không gọi khi render phía máy chủ.
import type { FaceLandmarker } from "@mediapipe/tasks-vision";

const WASM_BASE = "/mediapipe";
const MODEL_PATH = "/models/face_landmarker.task";
const LOAD_TIMEOUT_MS = 45_000; // wasm ~10 MB + model ~4 MB qua mạng di động

let cached: Promise<FaceLandmarker> | null = null;

function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
    return new Promise<T>((resolve, reject) => {
        const timer = setTimeout(
            () => reject(new Error("LANDMARKER_LOAD_TIMEOUT")),
            ms,
        );
        work.then(
            (value) => {
                clearTimeout(timer);
                resolve(value);
            },
            (error) => {
                clearTimeout(timer);
                reject(error);
            },
        );
    });
}

async function create(): Promise<FaceLandmarker> {
    const { FaceLandmarker, FilesetResolver } = await import(
        "@mediapipe/tasks-vision"
    );
    const fileset = await FilesetResolver.forVisionTasks(WASM_BASE);
    // Ảnh tĩnh luôn chạy CPU: một ảnh chỉ mất vài trăm mili giây, còn GPU (WebGL) trên một số máy
    // khởi tạo xong rồi treo ở lần nhận diện đầu tiên mà không báo lỗi.
    return FaceLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: MODEL_PATH, delegate: "CPU" },
        runningMode: "IMAGE",
        numFaces: 2, // để nhận ra "có hơn một khuôn mặt"
    });
}

/** Bộ nhận diện dùng chung cho cả trang; tải lỗi thì lần gọi sau thử lại từ đầu. */
export function getFaceLandmarker(): Promise<FaceLandmarker> {
    if (!cached) {
        const pending: Promise<FaceLandmarker> = withTimeout(
            create(),
            LOAD_TIMEOUT_MS,
        ).catch((error: unknown) => {
            if (cached === pending) cached = null;
            throw error;
        });
        cached = pending;
    }
    return cached;
}
