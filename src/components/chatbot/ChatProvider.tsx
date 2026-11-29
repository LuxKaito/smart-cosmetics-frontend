"use client";

import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useState,
    type ReactNode,
} from "react";
import { useChatbot } from "../../hooks/useChatbot";

type SharedChat = ReturnType<typeof useChatbot> & {
    /** Bật khôi phục cuộc trò chuyện cũ (chỉ khi khung chat được mở lần đầu, để không gọi API ở mọi trang). */
    activate: () => void;
    /** Chữ khách đang gõ dở: giữ nguyên khi chuyển từ khung nhỏ sang trang trợ lý. */
    draft: string;
    setDraft: (value: string) => void;
};

const ChatContext = createContext<SharedChat | null>(null);

/**
 * Một cuộc trò chuyện duy nhất cho cả cửa hàng: khung chat nổi và trang /chatbot dùng chung trạng thái này, nên chuyển
 * qua lại giữa hai nơi (kể cả khi trợ lý đang trả lời dở) không mất chữ, không mất các bước của luồng xử lý.
 */
export function ChatProvider({ children }: { children: ReactNode }) {
    const [active, setActive] = useState(false);
    const [draft, setDraft] = useState("");
    const chat = useChatbot(active);
    const activate = useCallback(() => setActive(true), []);
    return (
        <ChatContext.Provider value={{ ...chat, activate, draft, setDraft }}>
            {children}
        </ChatContext.Provider>
    );
}

/** Dùng cuộc trò chuyện chung; `open` = nơi gọi đang hiển thị khung chat. */
export function useSharedChat(open: boolean): SharedChat {
    const chat = useContext(ChatContext);
    if (!chat) throw new Error("useSharedChat phải nằm trong ChatProvider");
    const { activate } = chat;
    useEffect(() => {
        if (open) activate();
    }, [open, activate]);
    return chat;
}
