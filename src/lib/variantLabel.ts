// Nhãn phân loại của sản phẩm ("Dung tích", "Màu sắc"…): chữ đứng trước tên biến thể ở trang sản phẩm, thẻ flash sale,
// giỏ, thanh toán, đơn ("Dung tích: 15ml", "Màu sắc: Brick Red"). Backend gửi `variant_label` (null = chưa chọn: hiện
// "Phân loại"). Hàm thuần, không import gì lúc chạy để `node --test` đọc được; `lib/variants` xuất lại các hàm này.

/** Nhãn khi sản phẩm chưa chọn nhãn (null) và ở đơn cũ. */
export const DEFAULT_VARIANT_LABEL = "Phân loại";

/** Các nhãn quản trị chọn được ở form sản phẩm; cùng danh sách `VARIANT_LABELS` của backend. */
export const VARIANT_LABEL_OPTIONS = ["Dung tích", "Khối lượng", "Màu sắc", "Mùi hương", "Kích thước", "Phân loại"] as const;

/** Nhãn ghép hay gặp của sản phẩm hai lựa chọn ("Đỏ / 50ml"); backend nhận mọi cặp hai nhãn khác nhau. */
const COMBINED_VARIANT_LABEL_OPTIONS = [
    "Màu sắc / Dung tích",
    "Màu sắc / Khối lượng",
    "Mùi hương / Dung tích",
    "Mùi hương / Khối lượng",
    "Phân loại / Dung tích",
    "Phân loại / Khối lượng",
] as const;

/**
 * Lựa chọn của ô "Tên phân loại" ở form sản phẩm (mặc định "Phân loại"): các nhãn đơn, các nhãn ghép hay gặp, và nhãn
 * đang lưu nếu nó không nằm trong hai nhóm trên (để ô chọn hiện đúng giá trị, không tụt về "Phân loại").
 */
export function variantLabelSelectOptions(current?: string | null): string[] {
    const options: string[] = [...VARIANT_LABEL_OPTIONS, ...COMBINED_VARIANT_LABEL_OPTIONS];
    const saved = current?.trim();
    return saved && !options.includes(saved) ? [...options, saved] : options;
}

/** Tên mà dữ liệu nguồn đặt cho biến thể duy nhất của sản phẩm: không đáng hiện "Phân loại: …". */
const PLACEHOLDER_TITLES = new Set(["mặc định", "default", "default title"]);

/** Nhãn phân loại của sản phẩm / dòng giỏ / dòng đơn: `variant_label` đã bỏ khoảng trắng, trống thì "Phân loại". */
export const variantLabelOf = (source: { variant_label?: string | null } | null | undefined): string =>
    source?.variant_label?.trim() || DEFAULT_VARIANT_LABEL;

/** Tên biến thể đáng hiện (không trống, không phải "Mặc định" / "Default Title"). */
export const isShownVariantTitle = (title: string | null | undefined): boolean => {
    const text = String(title ?? "").trim();
    return Boolean(text) && !PLACEHOLDER_TITLES.has(text.toLocaleLowerCase("vi"));
};

/**
 * "Dung tích: 50ml" cho giỏ, thanh toán, đơn, thẻ flash sale; nhãn trống thì "Phân loại: 50ml". null khi không có tên
 * hoặc tên là "Mặc định".
 */
export function variantLine(title: string | null | undefined, label?: string | null): string | null {
    if (!isShownVariantTitle(title)) return null;
    return `${variantLabelOf({ variant_label: label })}: ${String(title).trim()}`;
}

/**
 * Nhãn viết thường để ghép giữa câu: "Đang flash sale ở dung tích 15ml", "… ở màu Brick Red", "… ở mùi hương Santal".
 * Nhãn ghép hai lựa chọn ("Màu sắc / Dung tích") hoặc trống thì "phân loại".
 */
export function variantLabelInSentence(label: string | null | undefined): string {
    const text = String(label ?? "").trim();
    if (!text || text.includes("/")) return DEFAULT_VARIANT_LABEL.toLocaleLowerCase("vi");
    if (text === "Màu sắc") return "màu";
    return text.toLocaleLowerCase("vi");
}
