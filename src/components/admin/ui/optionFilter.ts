// Phần thuần của `SearchableSelect` (có test `node --test`): lọc danh sách gợi ý không phân biệt hoa thường / dấu tiếng
// Việt, và so tên "đã có chưa" theo đúng luật của form sản phẩm. Không import tương đối để Node chạy thẳng file .ts.

/** Bỏ dấu tiếng Việt (cả đ/Đ: NFD không tách được), về chữ thường, gộp khoảng trắng: "Dưỡng  Ẩm" → "duong am". */
export function foldText(value: string): string {
    return value
        .replace(/[đĐ]/g, "d")
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .toLowerCase()
        .replace(/\s+/g, " ")
        .trim();
}

/**
 * Lọc `options` theo chữ đang gõ: mọi từ trong `query` đều phải có trong nhãn (không dấu, không phân biệt hoa thường),
 * nên "duong am" khớp "Dưỡng ẩm", "am duong" cũng khớp. Nhãn bắt đầu bằng chữ gõ lên trước, còn lại giữ thứ tự gốc.
 * `query` rỗng thì trả nguyên danh sách.
 */
export function filterOptions<T>(options: readonly T[], query: string, textOf: (option: T) => string): T[] {
    const folded = foldText(query);
    if (!folded) return [...options];
    const words = folded.split(" ");
    const starts: T[] = [];
    const contains: T[] = [];
    options.forEach((option) => {
        const text = foldText(textOf(option));
        if (!words.every((word) => text.includes(word))) return;
        (text.startsWith(folded) ? starts : contains).push(option);
    });
    return [...starts, ...contains];
}

/**
 * Hai tên có là một không (bỏ khoảng trắng hai đầu, không phân biệt hoa thường, VẪN phân biệt dấu): cùng luật `sameName`
 * của form sản phẩm, vì backend coi "Duong am" và "Dưỡng ẩm" là hai danh mục khác nhau.
 */
export function sameOptionText(left: string, right: string): boolean {
    return left.trim().toLocaleLowerCase("vi") === right.trim().toLocaleLowerCase("vi");
}
