// Chuẩn bị một ảnh trước khi gửi: mã hoá lại JPEG, tìm khuôn mặt bằng MediaPipe, xếp loại góc chụp.
// Luật xếp góc giống máy chủ (máy chủ vẫn kiểm tra lại): thẳng khi |yaw| <= 18, nghiêng tới 130;
// mặt bị khung hình cắt hoặc cúi / ngửa quá mức thì gửi như ảnh cận da (không kèm điểm mốc).
import { loadImageFile, toJpeg } from "./image";
import { getFaceLandmarker } from "./landmarker";

export type PhotoKind =
    | "front"
    | "left"
    | "right"
    | "closeup"
    | "many_faces"
    | "unreadable";

export interface PreparedPhoto {
    kind: PhotoKind;
    /** JPEG dạng data URL; rỗng khi không đọc được ảnh. */
    image: string;
    /** Đúng 478 điểm mốc [x, y, z] khi ảnh có một khuôn mặt dùng được; null với ảnh cận da. */
    landmarks: number[][] | null;
    /** MediaPipe không tải / không chạy được: ảnh vẫn gửi được nhưng không kèm điểm mốc. */
    landmarkerFailed: boolean;
}

type FacePoint = { x: number; y: number; z: number };

const LANDMARK_COUNT = 478;
const FRONT_MAX_YAW = 18;
const FRONT_MAX_PITCH = 20;
const SIDE_MAX_YAW = 130;
const SIDE_MAX_PITCH = 25;

const USABLE_KINDS: ReadonlySet<PhotoKind> = new Set<PhotoKind>([
    "front",
    "left",
    "right",
    "closeup",
]);

export const isUsablePhoto = (kind: PhotoKind) => USABLE_KINDS.has(kind);

/** Góc quay ngang / dọc ước lượng (cùng công thức với máy chủ). yaw > 0: quay sang TRÁI của chính người trong ảnh. */
function headPose(points: FacePoint[]): { yaw: number; pitch: number } {
    const width = Math.max(points[454].x - points[234].x, 1e-6);
    const yaw = ((points[1].x - points[234].x) / width - 0.5) * 180;
    const pitch =
        ((points[1].y - points[168].y) /
            Math.max(points[152].y - points[168].y, 1e-6) -
            0.38) *
        180;
    return { yaw, pitch };
}

function kindOfFace(yaw: number, pitch: number): PhotoKind {
    const turn = Math.abs(yaw);
    if (turn <= FRONT_MAX_YAW) {
        return Math.abs(pitch) <= FRONT_MAX_PITCH ? "front" : "closeup";
    }
    if (turn > SIDE_MAX_YAW || Math.abs(pitch) > SIDE_MAX_PITCH) {
        return "closeup";
    }
    return yaw > 0 ? "left" : "right";
}

/** Khuôn mặt nằm trọn trong ảnh (cho lệch 5 % ở mép). */
const faceInFrame = (points: FacePoint[]) =>
    points.every(
        (point) =>
            point.x >= -0.05 &&
            point.x <= 1.05 &&
            point.y >= -0.05 &&
            point.y <= 1.05,
    );

/** `source`: tệp khách chọn hoặc canvas vừa chụp từ camera (chưa lật gương). Không bao giờ ném lỗi. */
export async function preparePhoto(
    source: File | HTMLCanvasElement,
): Promise<PreparedPhoto> {
    let canvas: HTMLCanvasElement;
    let image: string;
    try {
        canvas =
            source instanceof HTMLCanvasElement
                ? source
                : await loadImageFile(source);
        image = toJpeg(canvas);
    } catch {
        return {
            kind: "unreadable",
            image: "",
            landmarks: null,
            landmarkerFailed: false,
        };
    }

    let faces: FacePoint[][];
    try {
        const landmarker = await getFaceLandmarker();
        faces = landmarker.detect(canvas).faceLandmarks;
    } catch {
        // Không có điểm mốc: máy chủ phân tích ảnh như ảnh cận da.
        return {
            kind: "closeup",
            image,
            landmarks: null,
            landmarkerFailed: true,
        };
    }

    if (faces.length > 1) {
        return {
            kind: "many_faces",
            image,
            landmarks: null,
            landmarkerFailed: false,
        };
    }
    const face = faces[0];
    if (face && face.length === LANDMARK_COUNT && faceInFrame(face)) {
        const { yaw, pitch } = headPose(face);
        const kind = kindOfFace(yaw, pitch);
        if (kind !== "closeup") {
            return {
                kind,
                image,
                landmarks: face.map((point) => [point.x, point.y, point.z]),
                landmarkerFailed: false,
            };
        }
    }
    return {
        kind: "closeup",
        image,
        landmarks: null,
        landmarkerFailed: false,
    };
}
