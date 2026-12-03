// Kiểu dữ liệu của tính năng "Phân tích da" (BFF /api/v1/ai/skin -> chatbot /api/v1/skin).

export type RegionId =
    | "forehead"
    | "nose"
    | "right_cheek"
    | "left_cheek"
    | "chin";

export type QuestionId = "oil" | "tight" | "sensitive";

export type SkinAnswers = Partial<Record<QuestionId, string>>;

export type SkinSource = "upload" | "webcam" | "scan";

/** Một ảnh gửi đi: JPEG dạng data URL, kèm đúng 478 điểm mốc [x, y, z] hoặc null (ảnh cận da). */
export interface SkinPhotoPayload {
    image: string;
    landmarks: number[][] | null;
}

export interface SkinAnalyzePayload {
    photos: SkinPhotoPayload[];
    source: SkinSource;
}

export interface SkinZone {
    /** "dầu" | "thường" | "khô" | "chưa rõ" */
    label: string;
    confidence: string;
    /** "ảnh" | "câu trả lời" | "ảnh + câu trả lời" */
    basis: string;
    shine: number;
}

export interface SkinQuestionItem {
    id: QuestionId;
    text: string;
    options: { value: string; label: string }[];
}

export interface SkinConcern {
    id: string;
    label: string;
    level: string;
    basis?: string;
    /** Nơi thấy vấn đề, ví dụ "hai má", "mũi". */
    where?: string[];
    regions?: Partial<Record<RegionId, string>>;
}

export interface SkinLesionGroups {
    non_inflammatory: number;
    inflammatory: number;
    nodular: number;
    scars: number;
}

export interface SkinCapture {
    views: number;
    photos?: string[];
    detail: "ok" | "low";
    sharpness: number;
    notes: string[];
}

export interface SkinResult {
    skin_types: string[];
    display_type: string;
    zones: { T: SkinZone; U: SkinZone };
    concerns: SkinConcern[];
    acne_total: number;
    /** Mức mụn ước tính theo thang Bộ Y tế: nhẹ / vừa / nặng. */
    acne_level?: string;
    lesions?: SkinLesionGroups;
    see_doctor: boolean;
    scar_care?: boolean;
    summary: string;
    /** Lời giải thích viết từ số liệu; không có thì dùng `summary`. */
    explanation?: string;
    capture?: SkinCapture;
}

export interface SkinRoutineProduct {
    product_id: string;
    product: string;
    category: string;
    brand: string | null;
    sale_price: number;
    original_price: number | null;
    rating: number | null;
    volume: string | null;
    image_url?: string | null;
    product_url?: string | null;
    reasons: string[];
}

export interface SkinRoutineStep {
    step: string;
    title: string;
    primary: SkinRoutineProduct;
    alternative: SkinRoutineProduct | null;
}

export interface SkinRoutine {
    am: SkinRoutineStep[];
    pm: SkinRoutineStep[];
    weekly: SkinRoutineStep[];
    notes: string[];
    /** Thành phần khách từng báo dị ứng nên đã bị loại khỏi routine. */
    avoided?: string[];
}

/** Một tổn thương mô hình tìm thấy trên ảnh; `box` = [x1, y1, x2, y2] chuẩn hoá theo cả ảnh (0–1). */
export interface SkinDetection {
    box: [number, number, number, number];
    score: number;
    /** Vùng trên mặt (forehead…), "closeup" với ảnh cận da. */
    region: string;
    /** closed_comedo, open_comedo, papule, pustule, nodule, atrophic_scar, hypertrophic_scar */
    kind: string;
}

/** Vết thâm đỏ / đen đo bằng màu (thử nghiệm, chỉ để khách xem); `outline` = các điểm [x, y] chuẩn hoá theo ảnh. */
export interface SkinMark {
    kind: "red" | "dark";
    outline: number[][];
    area: number;
    strength: number;
}

/** Đường viền 5 vùng da (điểm [x, y] chuẩn hoá theo ảnh) dựng từ điểm mốc khuôn mặt. */
export type SkinRegionPolygons = Partial<Record<RegionId, number[][]>>;

/** Phần số liệu đo theo từng ảnh mà trang kết quả dùng để khoanh vùng. */
export interface SkinMeasures {
    marks?: Record<string, SkinMark[]>;
    /** Nếp nhăn trên ảnh thẳng: mật độ theo vùng và từng nếp mô hình tô (đường gấp khúc, toạ độ chuẩn hoá). */
    wrinkles?: { density?: Record<string, number>; lines?: number[][][] } | null;
    sides?: Record<string, { detections?: SkinDetection[]; regions?: SkinRegionPolygons }>;
    closeups?: { detections?: SkinDetection[] }[];
}

export interface SkinAnalysis {
    analysis_id: string;
    created_at: string;
    status: "draft" | "final";
    source: string;
    /** Máy chủ còn giữ ảnh (khách chọn lưu, hoặc đang ở bước câu hỏi). */
    has_photo: boolean;
    /** Tên các ảnh đã phân tích, đúng thứ tự gửi: front, left, right, close-1… */
    photos: string[];
    /** false = kết quả của khách vãng lai, chưa nằm trong tài khoản nào. */
    in_account: boolean;
    acne_by_region?: Partial<Record<RegionId, number>>;
    /** Tổn thương trên ảnh thẳng; ảnh nghiêng / cận da nằm trong `measures`. */
    detections?: SkinDetection[] | null;
    /** Đường viền vùng da trên ảnh thẳng. */
    regions?: SkinRegionPolygons | null;
    measures?: SkinMeasures | null;
    acne_overview?: {
        level: string;
        regions: Partial<Record<RegionId, string>>;
        closeups?: number[];
    };
    zones?: { T: SkinZone; U: SkinZone };
    questions?: QuestionId[];
    question_items?: SkinQuestionItem[];
    answers?: Record<string, string>;
    result: SkinResult | null;
    routine: SkinRoutine | null;
    max_price?: number | null;
}

/** Một dòng trong lịch sử (GET /skin/analyses). */
export interface SkinHistoryItem {
    analysis_id: string;
    created_at: string;
    source: string;
    has_photo: boolean;
    photos: string[];
    display_type: string | null;
    skin_types: string[];
    acne_total: number;
    acne_level: string | null;
    concerns: { id: string; label: string; level: string }[];
}

export interface SkinHistory {
    analyses: SkinHistoryItem[];
    /** Viền mặt của lần phân tích gần nhất còn giữ ảnh (điểm [x, y] chuẩn hoá); giao diện hiện chưa dùng. */
    last_outline?: number[][] | null;
}
