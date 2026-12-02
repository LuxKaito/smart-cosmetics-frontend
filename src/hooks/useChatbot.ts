import { useCallback, useEffect, useRef, useState } from "react";
import {
    ChatApiError,
    deleteChatThread,
    fetchChatThread,
    fetchChatThreads,
    streamChatDecision,
    streamChatMessage,
    type ChatEvent,
    type ChatFinalData,
    type ChatPendingAction,
    type ChatThreadSummary,
    type ChatbotProduct,
} from "../services/chatbotService";
import { applyStage, type ChatStage } from "../lib/chatbot/traceStages";
import { useAuthStore } from "../stores/authStore";

// thread_id được giữ theo từng danh tính: máy chủ gắn cuộc trò chuyện với người gửi,
// nên mã của khách vãng lai không mở được bằng tài khoản và ngược lại.
const THREAD_KEY_PREFIX = "lb:chat-thread:";
const LEGACY_SESSION_KEY = "chatbotSession";
const GUEST_IDENTITY = "guest";
const THREAD_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

const INTRO_TEXT =
    "Xin chào, LuxBerry có thể giúp bạn chọn sản phẩm chăm sóc da phù hợp hôm nay.";
const CONNECTION_ERROR =
    "Mất kết nối với máy chủ tư vấn. Bạn thử gửi lại nhé.";

/** Một lần trợ lý tra cứu (gọi công cụ) trong lượt trả lời. */
export interface ChatToolRun {
    id: string;
    name: string;
    args: Record<string, unknown>;
    status: "running" | "ok" | "failed";
    ms?: number;
}

/** Đường đi của lượt gần nhất qua hệ thống, dựng từ các sự kiện chatbot gửi về (cho cột "Luồng xử lý"). */
export interface ChatTurn {
    /** Lượt dừng ở tầng chặn (1) hoặc câu trả lời soạn sẵn (2), không gọi AI. */
    guard: { tier: number; group: string } | null;
    tools: ChatToolRun[];
    evaluators: { kind: string; verdict: string }[];
    /** Giai đoạn máy chủ đang / đã chạy (gọi mô hình, chấm, viết lại); máy chủ cũ không gửi thì rỗng. */
    stages: ChatStage[];
    /** Chữ trả lời đã bắt đầu về. */
    writing: boolean;
    /** Lượt dừng chờ khách xác nhận. */
    interrupted: boolean;
    failed: boolean;
    final: ChatFinalData | null;
}

export interface ChatMessage {
    id: string;
    role: "user" | "bot";
    text: string;
    createdAt: string;
    products?: ChatbotProduct[];
    /** Ảnh khách gửi (data URL), chỉ hiển thị tại chỗ, không lưu vào hội thoại của chatbot. */
    image?: string;
    /** working: chưa có chữ · streaming: chữ đang về · done */
    phase?: "working" | "streaming" | "done";
    /** Các lần tra cứu trước khi trả lời (chỉ có với lượt vừa chạy, lịch sử tải lại không có). */
    steps?: ChatToolRun[];
    /** Thời gian cả lượt, mili giây. */
    totalMs?: number;
}

const newTurn = (): ChatTurn => ({
    guard: null,
    tools: [],
    evaluators: [],
    stages: [],
    writing: false,
    interrupted: false,
    failed: false,
    final: null,
});

/** Áp sự kiện tool_start / tool_end vào danh sách lần tra cứu. */
function applyTool(
    tools: ChatToolRun[],
    event: Extract<ChatEvent, { event: "tool_start" | "tool_end" }>,
): ChatToolRun[] {
    const id = event.data.id || `${event.data.name || "tool"}-${tools.length}`;
    if (event.event === "tool_start") {
        if (tools.some((tool) => tool.id === id)) return tools;
        return [
            ...tools,
            {
                id,
                name: event.data.name || "",
                args: event.data.args || {},
                status: "running",
            },
        ];
    }
    const done = {
        status: event.data.ok === false ? ("failed" as const) : ("ok" as const),
        ms: event.data.ms,
    };
    return tools.some((tool) => tool.id === id)
        ? tools.map((tool) => (tool.id === id ? { ...tool, ...done } : tool))
        : [...tools, { id, name: event.data.name || "", args: {}, ...done }];
}

let messageCounter = 0;
const nextId = (prefix: string) =>
    `${prefix}-${Date.now().toString(36)}-${messageCounter++}`;

const introMessage = (): ChatMessage => ({
    id: "intro",
    role: "bot",
    text: INTRO_TEXT,
    createdAt: new Date().toISOString(),
    phase: "done",
});

const safeStorage = <T,>(action: (storage: Storage) => T, fallback: T): T => {
    try {
        if (typeof window === "undefined") return fallback;
        return action(window.localStorage);
    } catch {
        return fallback;
    }
};

const readStoredThread = (identity: string) => {
    const value = safeStorage(
        (storage) => storage.getItem(`${THREAD_KEY_PREFIX}${identity}`),
        null,
    );
    return value && THREAD_ID_PATTERN.test(value) ? value : null;
};

const storeThread = (identity: string, threadId: string | null) =>
    safeStorage((storage) => {
        const key = `${THREAD_KEY_PREFIX}${identity}`;
        if (threadId) storage.setItem(key, threadId);
        else storage.removeItem(key);
    }, undefined);

type StreamFactory = (signal: AbortSignal) => AsyncGenerator<ChatEvent>;

/**
 * Trạng thái và luồng trò chuyện với chatbot qua BFF (SSE).
 * `active` = khung chat đang mở; chỉ khi đó mới khôi phục cuộc trò chuyện cũ để không gọi API ở mọi trang.
 */
export function useChatbot(active = true) {
    const user = useAuthStore((state) => state.user);
    // Chưa biết phiên đăng nhập thì chưa khôi phục hội thoại: nếu không, khung chat mở hội thoại vãng lai
    // rồi mới đổi sang hội thoại của tài khoản khi /auth/me trả về.
    const sessionChecked = useAuthStore((state) => state.sessionChecked);
    // Đọc theo store vì widget mount trước khi /auth/me trả về.
    const identity = user?._id || user?.email || GUEST_IDENTITY;

    const [messages, setMessages] = useState<ChatMessage[]>(() => [
        introMessage(),
    ]);
    const [pending, setPending] = useState<ChatPendingAction[] | null>(null);
    const [threadId, setThreadId] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [isRestoring, setIsRestoring] = useState(false);
    const [activity, setActivity] = useState("");
    const [turn, setTurn] = useState<ChatTurn | null>(null);
    const [error, setError] = useState("");
    const [threads, setThreads] = useState<ChatThreadSummary[]>([]);
    const [threadsLoading, setThreadsLoading] = useState(false);
    const [threadsError, setThreadsError] = useState("");
    const endRef = useRef<HTMLDivElement | null>(null);

    const abortRef = useRef<AbortController | null>(null);
    const threadRef = useRef<string | null>(null);
    const identityRef = useRef(identity);
    const restoredForRef = useRef<string | null>(null);
    const restoringRef = useRef(false);

    const adoptThread = useCallback((id: string | null) => {
        threadRef.current = id;
        setThreadId(id);
        storeThread(identityRef.current, id);
    }, []);

    const clearConversation = useCallback(() => {
        abortRef.current?.abort();
        abortRef.current = null;
        threadRef.current = null;
        setThreadId(null);
        setMessages([introMessage()]);
        setPending(null);
        setActivity("");
        setTurn(null);
        setError("");
        setIsLoading(false);
        restoringRef.current = false;
        setIsRestoring(false);
    }, []);

    useEffect(() => {
        // Xoá khoá phiên chatbot không còn dùng khỏi trình duyệt.
        safeStorage(
            (storage) => storage.removeItem(LEGACY_SESSION_KEY),
            undefined,
        );
        return () => abortRef.current?.abort();
    }, []);

    // Đổi danh tính (đăng nhập, đăng xuất): bỏ cuộc trò chuyện đang hiện vì nó thuộc về danh tính trước.
    useEffect(() => {
        const previous = identityRef.current;
        if (previous === identity) return;
        if (previous !== GUEST_IDENTITY) storeThread(previous, null);
        identityRef.current = identity;
        restoredForRef.current = null;
        setThreads([]);
        clearConversation();
    }, [identity, clearConversation]);

    const openThread = useCallback(async (id: string) => {
        if (!THREAD_ID_PATTERN.test(id)) return;
        abortRef.current?.abort();
        abortRef.current = null;
        const owner = identityRef.current;
        setIsLoading(false);
        setIsRestoring(true);
        restoringRef.current = true;
        setError("");
        setActivity("");
        setTurn(null);
        try {
            const view = await fetchChatThread(id);
            if (identityRef.current !== owner) return;
            threadRef.current = view.thread_id;
            setThreadId(view.thread_id);
            storeThread(owner, view.thread_id);
            setMessages([
                introMessage(),
                ...view.messages.map((message) => ({
                    id: nextId("history"),
                    role:
                        message.role === "user"
                            ? ("user" as const)
                            : ("bot" as const),
                    text: message.text,
                    // API không trả thời điểm của từng tin nhắn cũ.
                    createdAt: "",
                    products: message.products,
                    phase: "done" as const,
                })),
            ]);
            setPending(view.pending);
        } catch (requestError) {
            if (identityRef.current !== owner) return;
            // Không tìm thấy (hoặc thuộc về người khác): bắt đầu cuộc trò chuyện mới.
            threadRef.current = null;
            setThreadId(null);
            storeThread(owner, null);
            setMessages([introMessage()]);
            setPending(null);
            if (
                !(requestError instanceof ChatApiError) ||
                requestError.status !== 404
            ) {
                setError(
                    "Không tải lại được cuộc trò chuyện trước. Bạn có thể bắt đầu cuộc trò chuyện mới.",
                );
            }
        } finally {
            if (identityRef.current === owner) {
                restoringRef.current = false;
                setIsRestoring(false);
            }
        }
    }, []);

    // Khôi phục cuộc trò chuyện gần nhất của danh tính hiện tại khi khung chat được mở.
    useEffect(() => {
        if (!active || !sessionChecked || restoredForRef.current === identity) return;
        restoredForRef.current = identity;
        const stored = readStoredThread(identity);
        if (stored && !threadRef.current) void openThread(stored);
    }, [active, sessionChecked, identity, openThread]);

    // Chỉ cuộn khung tin nhắn (phần tử có data-chat-scroll), không dùng scrollIntoView: nó cuộn cả trang phía sau,
    // làm trang /chatbot nhảy xuống đáy và che header.
    useEffect(() => {
        const box = endRef.current?.closest<HTMLElement>("[data-chat-scroll]");
        if (box) box.scrollTo({ top: box.scrollHeight, behavior: "smooth" });
    }, [messages, isLoading, pending]);

    const runTurn = useCallback(
        async (createStream: StreamFactory, userText?: string) => {
            abortRef.current?.abort();
            const controller = new AbortController();
            abortRef.current = controller;

            const botId = nextId("bot");
            const createdAt = new Date().toISOString();
            setIsLoading(true);
            setError("");
            setActivity("");
            setPending(null);
            setTurn(newTurn());
            setMessages((prev) => [
                ...prev,
                ...(userText
                    ? [
                          {
                              id: nextId("user"),
                              role: "user" as const,
                              text: userText,
                              createdAt,
                          },
                      ]
                    : []),
                {
                    id: botId,
                    role: "bot" as const,
                    text: "",
                    createdAt,
                    phase: "working" as const,
                },
            ]);

            const patchBot = (update: (message: ChatMessage) => ChatMessage) =>
                setMessages((prev) =>
                    prev.map((message) =>
                        message.id === botId ? update(message) : message,
                    ),
                );
            const patchTurn = (update: (current: ChatTurn) => ChatTurn) =>
                setTurn((current) => update(current ?? newTurn()));

            try {
                for await (const event of createStream(controller.signal)) {
                    switch (event.event) {
                        case "meta":
                            adoptThread(event.data.thread_id);
                            break;
                        case "guard": {
                            const guard = {
                                tier: Number(event.data.tier) || 2,
                                group: event.data.group || "",
                            };
                            patchTurn((current) => ({ ...current, guard }));
                            break;
                        }
                        case "evaluator": {
                            const evaluator = {
                                kind: event.data.kind || "",
                                verdict: String(event.data.verdict ?? ""),
                            };
                            patchTurn((current) => ({
                                ...current,
                                evaluators: [...current.evaluators, evaluator],
                            }));
                            break;
                        }
                        case "stage": {
                            const stageEvent = event.data;
                            patchTurn((current) => ({
                                ...current,
                                stages: applyStage(current.stages, stageEvent),
                            }));
                            break;
                        }
                        case "tool_start":
                        case "tool_end": {
                            const toolEvent = event;
                            if (toolEvent.event === "tool_start") {
                                setActivity("Đang tra cứu thông tin...");
                            }
                            patchTurn((current) => ({
                                ...current,
                                tools: applyTool(current.tools, toolEvent),
                            }));
                            patchBot((message) => ({
                                ...message,
                                steps: applyTool(message.steps || [], toolEvent),
                            }));
                            break;
                        }
                        case "interrupt":
                            setPending(event.data.actions);
                            patchTurn((current) => ({ ...current, interrupted: true }));
                            break;
                        case "token":
                            setActivity("");
                            patchTurn((current) =>
                                current.writing ? current : { ...current, writing: true },
                            );
                            patchBot((message) => ({
                                ...message,
                                text: message.text + event.data.text,
                                phase: "streaming",
                            }));
                            break;
                        case "products":
                            patchBot((message) => ({
                                ...message,
                                products: event.data.items,
                            }));
                            break;
                        case "final": {
                            const final = event.data;
                            // Lượt dừng ở thẻ xác nhận: nội dung nằm trong thẻ, không lặp lại thành tin nhắn.
                            patchBot((message) => ({
                                ...message,
                                text: final.interrupted
                                    ? message.text
                                    : final.answer || message.text,
                                totalMs: final.ms,
                            }));
                            patchTurn((current) => ({
                                ...current,
                                final,
                                interrupted: current.interrupted || final.interrupted,
                            }));
                            break;
                        }
                        case "error":
                            setError(event.data.message);
                            patchTurn((current) => ({ ...current, failed: true }));
                            break;
                        default:
                            break;
                    }
                }
            } catch (requestError) {
                if (controller.signal.aborted) return;
                patchTurn((current) => ({ ...current, failed: true }));
                setError(
                    requestError instanceof ChatApiError
                        ? requestError.message
                        : CONNECTION_ERROR,
                );
            } finally {
                // Lượt không tạo ra chữ (thẻ xác nhận, lỗi) thì không để lại bong bóng rỗng.
                setMessages((prev) =>
                    prev.flatMap((message) => {
                        if (message.id !== botId) return [message];
                        if (!message.text && !message.products?.length) {
                            return [];
                        }
                        // Luồng đứt giữa chừng: lần tra cứu chưa báo xong coi như không lấy được.
                        return [
                            {
                                ...message,
                                phase: "done" as const,
                                steps: message.steps?.map((step) =>
                                    step.status === "running"
                                        ? { ...step, status: "failed" as const }
                                        : step,
                                ),
                            },
                        ];
                    }),
                );
                if (abortRef.current === controller) {
                    abortRef.current = null;
                    setIsLoading(false);
                    setActivity("");
                }
            }
        },
        [adoptThread],
    );

    const sendMessage = useCallback(
        async (text: string) => {
            const message = text.trim().slice(0, 2000);
            if (!message || abortRef.current || restoringRef.current) return;
            await runTurn(
                (signal) =>
                    streamChatMessage(
                        { message, thread_id: threadRef.current },
                        signal,
                    ),
                message,
            );
        },
        [runTurn],
    );

    const decide = useCallback(
        async (decision: "approve" | "reject", note?: string) => {
            const id = threadRef.current;
            if (!id || abortRef.current || restoringRef.current) return;
            const message = note?.trim() || null;
            await runTurn(
                (signal) =>
                    streamChatDecision(id, { decision, message }, signal),
                decision === "reject" && message ? message : undefined,
            );
        },
        [runTurn],
    );

    /**
     * Thêm một lượt chỉ hiển thị trên giao diện (không gửi cho chatbot, không lưu vào hội thoại), ví dụ kết quả
     * tìm sản phẩm bằng ảnh: ảnh không đi qua trợ lý nên trợ lý không cần biết.
     */
    const appendLocalTurn = useCallback(
        (turn: {
            userText: string;
            botText: string;
            products?: ChatbotProduct[];
            image?: string;
        }) => {
            const createdAt = new Date().toISOString();
            setMessages((prev) => [
                ...prev,
                {
                    id: nextId("user"),
                    role: "user",
                    text: turn.userText,
                    createdAt,
                    image: turn.image,
                },
                {
                    id: nextId("bot"),
                    role: "bot",
                    text: turn.botText,
                    createdAt,
                    products: turn.products,
                    phase: "done",
                },
            ]);
        },
        [],
    );

    const startNewConversation = useCallback(() => {
        clearConversation();
        storeThread(identityRef.current, null);
    }, [clearConversation]);

    const loadThreads = useCallback(async () => {
        const owner = identityRef.current;
        setThreadsLoading(true);
        setThreadsError("");
        try {
            const items = await fetchChatThreads();
            if (identityRef.current === owner) setThreads(items);
        } catch (requestError) {
            if (identityRef.current !== owner) return;
            setThreadsError(
                requestError instanceof ChatApiError
                    ? requestError.message
                    : "Không tải được danh sách cuộc trò chuyện.",
            );
        } finally {
            if (identityRef.current === owner) setThreadsLoading(false);
        }
    }, []);

    const removeThread = useCallback(
        async (id: string) => {
            try {
                await deleteChatThread(id);
                setThreads((prev) =>
                    prev.filter((thread) => thread.thread_id !== id),
                );
                if (threadRef.current === id) startNewConversation();
            } catch (requestError) {
                setThreadsError(
                    requestError instanceof ChatApiError
                        ? requestError.message
                        : "Không xoá được cuộc trò chuyện.",
                );
            }
        },
        [startNewConversation],
    );

    return {
        messages,
        pending,
        turn,
        threadId,
        isLoading,
        isRestoring,
        activity,
        error,
        sendMessage,
        decide,
        appendLocalTurn,
        startNewConversation,
        threads,
        threadsLoading,
        threadsError,
        loadThreads,
        openThread,
        removeThread,
        endRef,
    };
}
