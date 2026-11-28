// Cho các trang khác mở trợ lý LuxBerry (gắn ở layout gốc) kèm một câu soạn sẵn. Câu chỉ được điền vào ô nhập:
// khách tự bấm gửi, và mọi thao tác ghi (đổi, huỷ lịch) vẫn qua thẻ xác nhận của trợ lý.
export const OPEN_CHAT_EVENT = "luxberry:open-chat";

export interface OpenChatDetail {
    draft?: string;
    mode?: "compact" | "full";
}

export const openChat = (detail: OpenChatDetail = {}) => {
    if (typeof window === "undefined") return;
    window.dispatchEvent(new CustomEvent<OpenChatDetail>(OPEN_CHAT_EVENT, { detail }));
};
