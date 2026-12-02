// Lời mô tả các bước trợ lý làm, theo cách khách hiểu (không dùng tên hàm của chatbot).

const TOOL_LABELS: Record<string, string> = {
    search_products_semantic: "Tìm sản phẩm theo nhu cầu",
    filter_products: "Lọc sản phẩm",
    get_product_details: "Xem chi tiết sản phẩm",
    resolve_product_entities: "Dò đúng tên sản phẩm",
    find_similar_products: "Tìm sản phẩm tương tự",
    suggest_complementary_products: "Tìm sản phẩm dùng kèm",
    recommend_for_me: "Chọn sản phẩm hợp với bạn",
    build_my_routine: "Xếp các bước chăm da",
    get_my_skin_profile: "Xem kết quả phân tích da",
    get_my_orders: "Xem đơn hàng của bạn",
    get_my_order_detail: "Xem chi tiết đơn hàng",
    get_my_purchases: "Xem sản phẩm bạn đã mua",
    get_my_profile: "Xem hồ sơ của bạn",
    recall_user_facts: "Nhớ lại điều bạn từng chia sẻ",
    get_shop_policies: "Xem chính sách cửa hàng",
    find_consultation_slots: "Tìm giờ tư vấn còn trống",
    list_my_consultations: "Xem lịch hẹn của bạn",
    book_consultation: "Đặt lịch tư vấn",
    reschedule_my_consultation: "Đổi giờ lịch hẹn",
    cancel_my_consultation: "Huỷ lịch hẹn",
};

/** Công cụ mới chưa có tên thân thiện thì gọi chung, không lộ tên hàm nội bộ cho khách. */
export const toolLabel = (name: string) => TOOL_LABELS[name] ?? "Tra cứu thông tin";

const PRICE = new Intl.NumberFormat("vi-VN");
const clip = (text: string, max = 46) =>
    text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;

/** Phần khách quan tâm của một lần tra cứu, ví dụ "serum, da dầu, dưới 300.000đ". */
export function toolDetail(args: Record<string, unknown> | undefined): string {
    if (!args) return "";
    const parts: string[] = [];
    const text = (key: string) => {
        const value = args[key];
        if (typeof value === "string" && value.trim()) parts.push(clip(value.trim()));
    };
    [
        "name",
        "query",
        "term",
        "category",
        "category_group",
        "brand",
        "skin_type",
        "benefit",
        "origin",
    ].forEach(text);
    if (Array.isArray(args.ingredients) && args.ingredients.length) {
        parts.push(clip(args.ingredients.filter((item) => typeof item === "string").join(", ")));
    }
    const min = Number(args.min_price) || 0;
    const max = Number(args.max_price) || 0;
    if (min && max) parts.push(`${PRICE.format(min)}–${PRICE.format(max)}đ`);
    else if (max) parts.push(`dưới ${PRICE.format(max)}đ`);
    else if (min) parts.push(`từ ${PRICE.format(min)}đ`);
    if (args.sort_by === "buyers") parts.push("bán chạy");
    if (args.sort_by === "price_asc") parts.push("giá thấp trước");
    return parts.join(", ");
}

const VERDICTS: Record<string, string> = {
    relevant: "phù hợp",
    irrelevant: "chưa phù hợp",
    unclear: "chưa rõ",
    yes: "đạt",
    no: "chưa đạt",
    true: "đạt",
    false: "chưa đạt",
};

export const evaluatorLabel = (kind: string, verdict: string) =>
    `${kind === "grade" ? "Chấm độ phù hợp của dữ liệu" : "Đối chiếu câu trả lời"}: ${
        VERDICTS[String(verdict).toLowerCase()] ?? verdict
    }`;

/** Bước kiểm tra / viết lại trong cột "Luồng xử lý": tiêu đề và ghi chú. */
export function checkLabel(
    kind: string,
    running: boolean,
    verdict?: string,
): { title: string; note: string } {
    if (kind === "regenerate" || kind === "guard_rewrite") {
        return {
            title: running ? "Đang viết lại câu trả lời" : "Viết lại câu trả lời",
            note: kind === "regenerate" ? "Bản nháp có ý chưa khớp dữ liệu" : "Kiểm tra tự động yêu cầu sửa",
        };
    }
    const note = "Một mô hình khác kiểm tra lại";
    if (verdict) return { title: evaluatorLabel(kind, verdict), note };
    const what = kind === "grade" ? "Chấm độ phù hợp của dữ liệu" : "Đối chiếu câu trả lời";
    return { title: running ? `Đang ${what.charAt(0).toLowerCase()}${what.slice(1)}` : `${what}: bỏ qua`, note };
}

/** Lý do trợ lý dừng ở tầng chặn / trả lời soạn sẵn, không gọi AI. */
export function guardNote(tier: number, group: string): string {
    if (tier === 1) return "Câu hỏi chạm tới dữ liệu riêng tư hoặc nội bộ nên không xử lý.";
    if (group === "booking_login") return "Cần đăng nhập để đặt lịch, trả lời hướng dẫn sẵn.";
    // Chủ đề chính sách là chữ tiếng Việt ("giao hàng", "đổi trả"…); nhóm câu xã giao là mã nội bộ thì không hiện.
    const topic = /\s|[à-ỹđ]/i.test(group) ? ` về “${group}”` : "";
    return `Có câu trả lời soạn sẵn${topic}, không cần gọi AI.`;
}

export const formatMs = (ms: number) =>
    ms < 1000 ? `${ms} ms` : `${(ms / 1000).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} giây`;
