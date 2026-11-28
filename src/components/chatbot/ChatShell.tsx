"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
    Bot,
    Brain,
    CalendarCheck2,
    Droplet,
    HeartHandshake,
    History,
    ImagePlus,
    LogIn,
    Maximize2,
    MessageSquarePlus,
    Minimize2,
    PackageCheck,
    PanelLeft,
    ScanFace,
    Send,
    ShieldCheck,
    Sparkles,
    Trash2,
    X,
} from "lucide-react";
import { useChatbot, type ChatMessage } from "../../hooks/useChatbot";
import { useCartStore } from "../../stores/cartStore";
import type {
    ChatThreadSummary,
    ChatbotProduct,
} from "../../services/chatbotService";
import {
    detectPhotoKind,
    photoToDataUrl,
    searchProductsByPhoto,
} from "../../services/visionService";
import ChatMarkdown from "../../app/chatbot/ChatMarkdown";
import {
    AssistantAvatar,
    ConfirmCard,
    ProductRail,
    formatThreadDate,
    formatTime,
} from "./ChatParts";
import IdentityBar, { useChatIdentity } from "./IdentityBar";
import { OPEN_CHAT_EVENT, type OpenChatDetail } from "../../lib/chatEvents";
import MemoryDialog from "./MemoryDialog";

/** closed: chỉ còn nút tròn · compact: khung nhỏ góc phải · full: toàn màn hình. */
export type ChatMode = "closed" | "compact" | "full";

const quickSuggestions = [
    { label: "Tư vấn sản phẩm phù hợp", icon: Sparkles },
    { label: "Da dầu mụn nên dùng gì?", icon: Droplet },
    { label: "Đơn hàng gần nhất của tôi", icon: PackageCheck },
    { label: "Tư vấn serum dưỡng ẩm có đánh giá cao nhất", icon: HeartHandshake },
];

const iconButton =
    "grid h-9 w-9 place-items-center rounded-full text-white/90 transition hover:bg-white/20 focus:outline-none focus:ring-2 focus:ring-white/60";

function ThreadList({
    threads,
    activeId,
    loading,
    error,
    onOpen,
    onRemove,
}: {
    threads: ChatThreadSummary[];
    activeId: string | null;
    loading: boolean;
    error: string;
    onOpen: (id: string) => void;
    onRemove: (id: string) => void;
}) {
    return (
        <>
            {error ? (
                <div className="mt-3 rounded-2xl border border-red-100 bg-red-50 px-3 py-2 text-xs text-red-600">
                    {error}
                </div>
            ) : null}
            {loading ? (
                <p className="mt-3 text-xs text-[#7A6A70]">Đang tải danh sách...</p>
            ) : null}
            {!loading && !error && !threads.length ? (
                <p className="mt-3 text-xs text-[#7A6A70]">
                    Bạn chưa có cuộc trò chuyện nào được lưu.
                </p>
            ) : null}
            <ul className="mt-3 space-y-2">
                {threads.map((thread) => (
                    <li
                        key={thread.thread_id}
                        className={`flex items-center gap-2 rounded-2xl border bg-white px-3 py-2 ${
                            thread.thread_id === activeId ? "border-[#F999B7]" : "border-[#FFD4E1]"
                        }`}>
                        <button
                            type="button"
                            onClick={() => onOpen(thread.thread_id)}
                            className="min-w-0 flex-1 text-left">
                            <span className="block truncate text-sm font-semibold text-[#2B1B24]">
                                {thread.title}
                            </span>
                            <span className="block text-[11px] text-[#7A6A70]">
                                {formatThreadDate(thread.updated_at)}
                            </span>
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                if (
                                    window.confirm(
                                        "Xoá cuộc trò chuyện này? Nội dung sẽ không khôi phục được.",
                                    )
                                ) {
                                    onRemove(thread.thread_id);
                                }
                            }}
                            className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-[#7A6A70] transition hover:bg-[#FFF0F5] hover:text-[#B14063]"
                            aria-label={`Xoá cuộc trò chuyện: ${thread.title}`}>
                            <Trash2 className="h-4 w-4" />
                        </button>
                    </li>
                ))}
            </ul>
        </>
    );
}

function MessageBubble({
    message,
    wide,
    onProductAction,
}: {
    message: ChatMessage;
    wide: boolean;
    onProductAction: (product: ChatbotProduct) => void;
}) {
    if (message.role === "user") {
        return (
            <div className="flex justify-end">
                <div className={`flex flex-col items-end ${wide ? "max-w-[70%]" : "max-w-[78%]"}`}>
                    {message.image ? (
                        // eslint-disable-next-line @next/next/no-img-element -- ảnh data URL tại chỗ, không qua next/image
                        <img
                            src={message.image}
                            alt="Ảnh bạn gửi"
                            className="mb-1 max-h-48 rounded-2xl border border-[#FFD4E1] object-contain"
                        />
                    ) : null}
                    <div className="rounded-[22px] rounded-br-md bg-[#FFD4E1] px-4 py-3 text-sm leading-relaxed text-[#2B1B24] shadow-sm">
                        <p className="whitespace-pre-line">{message.text}</p>
                    </div>
                    <span suppressHydrationWarning className="mt-1 px-1 text-[11px] text-[#7A6A70]">
                        {formatTime(message.createdAt)}
                    </span>
                </div>
            </div>
        );
    }

    // Lượt đang chờ chưa có chữ: chỉ hiện chấm chờ ở cuối, không hiện bong bóng rỗng.
    if (!message.text && !message.products?.length) return null;

    return (
        <div className="space-y-2">
            <div className="flex items-start gap-2">
                <AssistantAvatar small />
                <div className="min-w-0 flex-1">
                    {message.text ? (
                        <div
                            className={`${wide ? "max-w-[85%]" : "max-w-[82%]"} rounded-[22px] rounded-bl-md bg-white px-4 py-3 text-sm leading-relaxed text-[#2B1B24] shadow-sm ring-1 ring-[#FFD4E1]/55`}>
                            <ChatMarkdown>{message.text}</ChatMarkdown>
                        </div>
                    ) : null}
                    <span suppressHydrationWarning className="mt-1 block px-1 text-[11px] text-[#7A6A70]">
                        {formatTime(message.createdAt)}
                    </span>
                </div>
            </div>
            {message.products?.length ? (
                <ProductRail
                    products={message.products}
                    onProductAction={onProductAction}
                    layout={wide ? "grid" : "rail"}
                />
            ) : null}
        </div>
    );
}

/**
 * Trợ lý LuxBerry trong cửa hàng. Một instance `useChatbot` cho cả ba trạng thái: phóng to / thu nhỏ không làm mất
 * lượt đang trả lời. `floating`: nút tròn góc phải mọi trang khách (trừ /admin, /staff, /chatbot).
 * `page`: trang /chatbot, luôn ở bố cục rộng, nằm trong trang.
 */
export default function ChatShell({ variant = "floating" }: { variant?: "floating" | "page" }) {
    const pathname = usePathname();
    const isPage = variant === "page";
    const [mode, setMode] = useState<ChatMode>(isPage ? "full" : "closed");
    const wide = mode === "full";
    const overlay = !isPage && mode === "full";

    const [input, setInput] = useState("");
    const [notice, setNotice] = useState("");
    const [showHistory, setShowHistory] = useState(false);
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [showMemory, setShowMemory] = useState(false);
    const [photoBusy, setPhotoBusy] = useState(false);
    const fileRef = useRef<HTMLInputElement | null>(null);
    const addCartItem = useCartStore((state) => state.addItem);
    const identityState = useChatIdentity();
    const isCustomer = identityState.status === "ready" && !identityState.identity.isGuest;

    const chat = useChatbot(mode !== "closed");
    const {
        messages,
        pending,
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
    } = chat;

    const lastMessage = messages[messages.length - 1];
    const isWaitingForText =
        isLoading && !(lastMessage?.role === "bot" && Boolean(lastMessage.text));
    const hasUserMessage = messages.some((message) => message.role === "user");
    const busy = isLoading || isRestoring || photoBusy;

    // Chế độ toàn màn hình: khoá cuộn trang phía sau, Esc thu về khung nhỏ.
    useEffect(() => {
        if (!overlay) return;
        const previous = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        const onKey = (event: KeyboardEvent) => {
            if (event.key === "Escape") setMode("compact");
        };
        window.addEventListener("keydown", onKey);
        return () => {
            document.body.style.overflow = previous;
            window.removeEventListener("keydown", onKey);
        };
    }, [overlay]);

    // Trang khác (ví dụ Lịch hẹn) mở trợ lý kèm câu soạn sẵn: chỉ điền vào ô nhập, khách tự gửi.
    useEffect(() => {
        if (isPage) return;
        const onOpen = (event: Event) => {
            const detail = (event as CustomEvent<OpenChatDetail>).detail || {};
            setShowHistory(false);
            setMode(detail.mode || "compact");
            if (detail.draft) setInput(detail.draft);
        };
        window.addEventListener(OPEN_CHAT_EVENT, onOpen);
        return () => window.removeEventListener(OPEN_CHAT_EVENT, onOpen);
    }, [isPage]);

    // Bấm vào thẻ sản phẩm / liên kết thì trang đổi: thu về khung nhỏ để khách thấy trang mới.
    const lastPathRef = useRef(pathname);
    useEffect(() => {
        if (lastPathRef.current === pathname) return;
        lastPathRef.current = pathname;
        if (!isPage) setMode((current) => (current === "full" ? "compact" : current));
        setSidebarOpen(false);
    }, [pathname, isPage]);

    // Bố cục rộng luôn có danh sách hội thoại ở thanh bên: tải khi mở, khi đổi tài khoản, khi có hội thoại mới.
    const identityKey =
        identityState.status === "ready" ? identityState.identity.customerId ?? "guest" : null;
    useEffect(() => {
        if (mode === "full" && identityKey !== null) void loadThreads();
    }, [mode, identityKey, threadId, loadThreads]);

    const handleNewConversation = useCallback(() => {
        setShowHistory(false);
        setSidebarOpen(false);
        setNotice("");
        startNewConversation();
    }, [startNewConversation]);

    const handleOpenThread = useCallback(
        (id: string) => {
            setShowHistory(false);
            setSidebarOpen(false);
            void openThread(id);
        },
        [openThread],
    );

    const send = useCallback(
        async (text: string) => {
            const message = text.trim();
            if (!message || busy) return;
            setInput("");
            setNotice("");
            await sendMessage(message);
        },
        [busy, sendMessage],
    );

    const handleProductAction = useCallback(
        async (product: ChatbotProduct) => {
            setNotice("");
            if (product.product_id) {
                try {
                    await addCartItem({
                        productId: product.product_id,
                        name: product.name,
                        price: product.price || 0,
                        originalPrice: product.original_price,
                        image: product.image_url || "",
                        quantity: 1,
                    });
                    setNotice(`Đã thêm ${product.name} vào giỏ hàng.`);
                    return;
                } catch {
                    setNotice("Chưa thêm được vào giỏ, mình sẽ tư vấn thêm trong chat.");
                }
            }
            await sendMessage(`Tư vấn thêm cho tôi về ${product.name}`);
        },
        [addCartItem, sendMessage],
    );

    // Ảnh sản phẩm: tìm sản phẩm giống trong cửa hàng. Ảnh da / khuôn mặt: mời sang Phân tích da.
    const handlePhoto = useCallback(
        async (file: File) => {
            setPhotoBusy(true);
            setNotice("");
            try {
                const image = await photoToDataUrl(file);
                const kind = await detectPhotoKind(image);
                if (kind === "skin") {
                    appendLocalTurn({
                        userText: "Mình gửi một ảnh",
                        image,
                        botText:
                            "Ảnh này có vẻ là ảnh da hoặc khuôn mặt. Bạn dùng [Phân tích da](/skin) để nhận báo cáo tình trạng da và gợi ý quy trình chăm sóc nhé.",
                    });
                    return;
                }
                const result = await searchProductsByPhoto(image);
                appendLocalTurn({
                    userText: "Tìm sản phẩm giống ảnh này",
                    image,
                    botText: result.matches.length
                        ? "Đây là các sản phẩm trong cửa hàng giống ảnh của bạn nhất. Bạn xem có đúng sản phẩm bạn tìm không nhé."
                        : "Mình chưa tìm được sản phẩm nào giống ảnh này. Bạn thử ảnh rõ nhãn sản phẩm hơn, hoặc gõ tên sản phẩm nhé.",
                    products: result.matches,
                });
            } catch (photoError) {
                setNotice(
                    photoError instanceof Error && photoError.message
                        ? photoError.message
                        : "Chưa xử lý được ảnh này, bạn thử ảnh khác nhé.",
                );
            } finally {
                setPhotoBusy(false);
                if (fileRef.current) fileRef.current.value = "";
            }
        },
        [appendLocalTurn],
    );

    if (pathname?.startsWith("/admin") || pathname?.startsWith("/staff")) return null;
    if (!isPage && pathname?.startsWith("/chatbot")) return null;

    const sidebar = (
        <aside
            className={`flex w-[280px] shrink-0 flex-col border-r border-[#FFD4E1]/70 bg-white ${
                sidebarOpen
                    ? "absolute inset-y-0 left-0 z-20 shadow-[12px_0_40px_rgba(43,27,36,0.15)]"
                    : "hidden lg:flex"
            }`}
            aria-label="Cuộc trò chuyện và tiện ích">
            <div className="flex items-center gap-2 border-b border-[#FFD4E1]/70 px-4 py-4">
                <AssistantAvatar small />
                <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[#2B1B24]">LuxBerry Assistant</p>
                    <p className="text-[11px] text-[#7A6A70]">Tư vấn mỹ phẩm 24/7</p>
                </div>
                {sidebarOpen ? (
                    <button
                        type="button"
                        onClick={() => setSidebarOpen(false)}
                        className="ml-auto grid h-8 w-8 place-items-center rounded-full text-[#7A6A70] hover:bg-[#FFF0F5]"
                        aria-label="Đóng thanh bên">
                        <X className="h-4 w-4" />
                    </button>
                ) : null}
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
                <button
                    type="button"
                    onClick={handleNewConversation}
                    className="flex w-full items-center justify-center gap-2 rounded-full bg-[#F999B7] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_10px_18px_rgba(249,153,183,0.35)] transition hover:bg-[#f27fa4]">
                    <MessageSquarePlus className="h-4 w-4" />
                    Cuộc trò chuyện mới
                </button>

                <nav className="mt-4 space-y-1 text-sm" aria-label="Tiện ích">
                    <Link
                        href="/skin"
                        className="flex items-center gap-2 rounded-xl px-3 py-2 text-[#2B1B24] hover:bg-[#FFF0F5]">
                        <ScanFace className="h-4 w-4 text-[#F999B7]" />
                        Phân tích da bằng ảnh
                    </Link>
                    {isCustomer ? (
                        <>
                            <Link
                                href="/account/orders"
                                className="flex items-center gap-2 rounded-xl px-3 py-2 text-[#2B1B24] hover:bg-[#FFF0F5]">
                                <PackageCheck className="h-4 w-4 text-[#F999B7]" />
                                Đơn hàng của tôi
                            </Link>
                            <Link
                                href="/account/appointments"
                                className="flex items-center gap-2 rounded-xl px-3 py-2 text-[#2B1B24] hover:bg-[#FFF0F5]">
                                <CalendarCheck2 className="h-4 w-4 text-[#F999B7]" />
                                Lịch hẹn tư vấn
                            </Link>
                            <button
                                type="button"
                                onClick={() => setShowMemory(true)}
                                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-[#2B1B24] hover:bg-[#FFF0F5]">
                                <Brain className="h-4 w-4 text-[#F999B7]" />
                                Trợ lý nhớ gì về bạn
                            </button>
                        </>
                    ) : null}
                </nav>

                {identityState.status === "ready" && identityState.identity.isGuest ? (
                    <div className="mt-4 rounded-2xl border border-[#FFD4E1] bg-[#FFF7FA] p-3 text-xs leading-5 text-[#7A6A70]">
                        Đăng nhập để trợ lý xem đơn hàng, đặt lịch tư vấn và nhớ loại da của bạn.
                        <Link
                            href={`/login?redirect=${encodeURIComponent(pathname || "/")}`}
                            className="mt-2 flex items-center gap-1 font-semibold text-[#B14063] hover:underline">
                            <LogIn className="h-3.5 w-3.5" />
                            Đăng nhập
                        </Link>
                    </div>
                ) : null}

                <h4 className="mt-5 text-xs font-bold uppercase tracking-[0.08em] text-[#7A6A70]">
                    Các cuộc trò chuyện
                </h4>
                <ThreadList
                    threads={threads}
                    activeId={threadId}
                    loading={threadsLoading}
                    error={threadsError}
                    onOpen={handleOpenThread}
                    onRemove={(id) => void removeThread(id)}
                />
            </div>
        </aside>
    );

    const messageArea = (
        <div className="min-h-0 flex-1 overflow-y-auto bg-[#FFF7FA] px-4 py-4" data-chat-scroll>
            <div className={`space-y-4 ${wide ? "mx-auto w-full max-w-3xl" : ""}`}>
                {isRestoring ? (
                    <p className="text-center text-xs text-[#7A6A70]">
                        Đang tải lại cuộc trò chuyện trước...
                    </p>
                ) : null}
                {messages.map((message) => (
                    <MessageBubble
                        key={message.id}
                        message={message}
                        wide={wide}
                        onProductAction={(product) => void handleProductAction(product)}
                    />
                ))}

                {pending?.length ? (
                    <ConfirmCard
                        key={`${threadId || "new"}-${messages.length}`}
                        actions={pending}
                        busy={isLoading}
                        onDecide={(decision, note) => void decide(decision, note)}
                    />
                ) : null}

                {!hasUserMessage && !isRestoring ? (
                    <div className={`grid grid-cols-1 gap-2 ${wide ? "sm:grid-cols-2" : "sm:grid-cols-2"}`}>
                        <Link
                            href="/skin"
                            className="inline-flex min-h-12 items-center gap-2 rounded-full border border-[#FFD4E1] bg-white px-3 py-2 text-left text-xs font-medium leading-snug text-[#2B1B24] transition hover:bg-[#fff0f5] hover:text-[#F999B7] focus:outline-none focus:ring-2 focus:ring-[#FFD4E1] sm:col-span-2">
                            <ScanFace className="h-4 w-4 shrink-0 text-[#F999B7]" />
                            <span>Phân tích da bằng ảnh</span>
                        </Link>
                        {quickSuggestions.map((suggestion) => {
                            const Icon = suggestion.icon;
                            return (
                                <button
                                    key={suggestion.label}
                                    type="button"
                                    onClick={() => void send(suggestion.label)}
                                    disabled={busy}
                                    className="inline-flex min-h-12 items-center gap-2 rounded-full border border-[#FFD4E1] bg-white px-3 py-2 text-left text-xs font-medium leading-snug text-[#2B1B24] transition hover:bg-[#fff0f5] hover:text-[#F999B7] focus:outline-none focus:ring-2 focus:ring-[#FFD4E1] disabled:cursor-not-allowed disabled:opacity-60">
                                    <Icon className="h-4 w-4 shrink-0 text-[#F999B7]" />
                                    <span>{suggestion.label}</span>
                                </button>
                            );
                        })}
                    </div>
                ) : null}

                {isWaitingForText || photoBusy ? (
                    <div className="flex items-center gap-2" role="status">
                        <AssistantAvatar small />
                        <div className="flex items-center gap-1 rounded-full bg-white px-4 py-3 ring-1 ring-[#FFD4E1]/55">
                            <span className="h-2 w-2 animate-bounce rounded-full bg-[#F999B7]" />
                            <span className="h-2 w-2 animate-bounce rounded-full bg-[#F999B7] [animation-delay:120ms]" />
                            <span className="h-2 w-2 animate-bounce rounded-full bg-[#F999B7] [animation-delay:240ms]" />
                        </div>
                        <span className="text-[11px] text-[#7A6A70]">
                            {photoBusy
                                ? "Đang xem ảnh của bạn..."
                                : activity || "Đang soạn câu trả lời..."}
                        </span>
                    </div>
                ) : null}
                {error ? (
                    <div className="rounded-2xl border border-red-100 bg-red-50 px-3 py-2 text-xs text-red-600">
                        {error}
                    </div>
                ) : null}
                {notice ? (
                    <div className="rounded-2xl border border-[#FFD4E1] bg-white px-3 py-2 text-xs text-[#7A6A70]">
                        {notice}
                    </div>
                ) : null}
                <div ref={endRef} />
            </div>
        </div>
    );

    const historyArea = (
        <div className="min-h-0 flex-1 overflow-y-auto bg-[#FFF7FA] px-4 py-4">
            <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-[#2B1B24]">Các cuộc trò chuyện</h4>
                <button
                    type="button"
                    onClick={() => setShowHistory(false)}
                    className="text-xs font-semibold text-[#B14063]">
                    Quay lại trò chuyện
                </button>
            </div>
            <ThreadList
                threads={threads}
                activeId={threadId}
                loading={threadsLoading}
                error={threadsError}
                onOpen={handleOpenThread}
                onRemove={(id) => void removeThread(id)}
            />
        </div>
    );

    const composer = (
        <footer className="shrink-0 border-t border-[#FFD4E1]/70 bg-white px-4 py-3">
            <div
                className={`flex items-center gap-2 rounded-full border border-[#FFD4E1] bg-[#FFF7FA] px-2 py-2 shadow-inner ${
                    wide ? "mx-auto w-full max-w-3xl" : ""
                }`}>
                <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (file) void handlePhoto(file);
                    }}
                />
                <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    disabled={busy}
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-[#7A6A70] transition hover:bg-white hover:text-[#F999B7] disabled:opacity-50"
                    aria-label="Gửi ảnh sản phẩm để tìm sản phẩm giống"
                    title="Tìm sản phẩm bằng ảnh">
                    <ImagePlus className="h-5 w-5" />
                </button>
                <input
                    value={input}
                    onChange={(event) => setInput(event.target.value)}
                    maxLength={2000}
                    placeholder="Nhập tin nhắn của bạn..."
                    aria-label="Tin nhắn cho trợ lý"
                    className="min-w-0 flex-1 bg-transparent text-sm text-[#2B1B24] outline-none placeholder:text-[#7A6A70]"
                    onKeyDown={(event) => {
                        if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                            event.preventDefault();
                            void send(input);
                        }
                    }}
                />
                <button
                    type="button"
                    onClick={() => void send(input)}
                    disabled={busy || !input.trim()}
                    className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#F999B7] text-white shadow-[0_12px_22px_rgba(249,153,183,0.35)] transition hover:scale-105 hover:bg-[#f27fa4] focus:outline-none focus:ring-2 focus:ring-[#FFD4E1] disabled:cursor-not-allowed disabled:opacity-55"
                    aria-label="Gửi tin nhắn">
                    <Send className="h-4 w-4" />
                </button>
            </div>
            <div className="mt-2 flex items-center justify-center gap-1.5 text-[11px] text-[#7A6A70]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#F999B7]" />
                <span>Trợ lý AI có thể nhầm, hãy kiểm tra lại thông tin quan trọng</span>
            </div>
        </footer>
    );

    const header = (
        <header className="flex shrink-0 items-center justify-between gap-3 bg-gradient-to-r from-[#F999B7] to-[#FFD4E1] px-4 py-3 text-white">
            <div className="flex min-w-0 items-center gap-3">
                {wide ? (
                    <button
                        type="button"
                        onClick={() => setSidebarOpen(true)}
                        className={`${iconButton} lg:hidden`}
                        aria-label="Mở thanh bên">
                        <PanelLeft className="h-5 w-5" />
                    </button>
                ) : null}
                <AssistantAvatar small={wide} />
                <div className="min-w-0">
                    <h3 className="truncate text-base font-bold leading-tight">LuxBerry Assistant</h3>
                    <div className="mt-1 flex items-center gap-1.5 text-xs font-medium text-white/95">
                        <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_0_3px_rgba(52,211,153,0.2)]" />
                        Đang hoạt động
                    </div>
                </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
                {!wide ? (
                    <>
                        <button
                            type="button"
                            onClick={handleNewConversation}
                            className={iconButton}
                            aria-label="Cuộc trò chuyện mới"
                            title="Cuộc trò chuyện mới">
                            <MessageSquarePlus className="h-5 w-5" />
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                if (!showHistory) void loadThreads();
                                setShowHistory(!showHistory);
                            }}
                            aria-pressed={showHistory}
                            className={`${iconButton} ${showHistory ? "bg-white/25" : ""}`}
                            aria-label="Các cuộc trò chuyện"
                            title="Các cuộc trò chuyện">
                            <History className="h-5 w-5" />
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setShowHistory(false);
                                setMode("full");
                            }}
                            className={iconButton}
                            aria-label="Phóng to toàn màn hình"
                            title="Phóng to toàn màn hình">
                            <Maximize2 className="h-5 w-5" />
                        </button>
                    </>
                ) : !isPage ? (
                    <button
                        type="button"
                        onClick={() => setMode("compact")}
                        className={iconButton}
                        aria-label="Thu nhỏ"
                        title="Thu nhỏ (Esc)">
                        <Minimize2 className="h-5 w-5" />
                    </button>
                ) : null}
                {!isPage ? (
                    <button
                        type="button"
                        onClick={() => setMode("closed")}
                        className={iconButton}
                        aria-label="Đóng trợ lý">
                        <X className="h-5 w-5" />
                    </button>
                ) : null}
            </div>
        </header>
    );

    const mainColumn = (
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            {header}
            <IdentityBar state={identityState} />
            {!wide && showHistory ? historyArea : messageArea}
            {composer}
        </div>
    );

    const panel = (
        <section
            className={
                wide
                    ? `relative flex h-full w-full overflow-hidden bg-white ${
                          isPage
                              ? "rounded-[24px] border border-[#FFD4E1] shadow-[0_20px_60px_rgba(43,27,36,0.1)]"
                              : "sm:rounded-[24px] shadow-[0_28px_80px_rgba(43,27,36,0.25)]"
                      }`
                    : "flex h-[580px] max-h-[calc(100svh_-_48px)] w-[430px] max-w-[calc(100vw_-_24px)] flex-col overflow-hidden rounded-[24px] border border-white/70 bg-white shadow-[0_28px_80px_rgba(43,27,36,0.18)] ring-1 ring-[#FFD4E1]/70 animate-in fade-in slide-in-from-bottom-4 zoom-in-95 duration-300"
            }
            role={overlay ? "dialog" : "region"}
            aria-modal={overlay ? true : undefined}
            aria-label="LuxBerry Assistant"
            data-chat-mode={mode}>
            {wide ? (
                <>
                    {sidebarOpen ? (
                        <button
                            type="button"
                            aria-label="Đóng thanh bên"
                            className="absolute inset-0 z-10 bg-[#2B1B24]/20 lg:hidden"
                            onClick={() => setSidebarOpen(false)}
                        />
                    ) : null}
                    {sidebar}
                    {mainColumn}
                </>
            ) : (
                mainColumn
            )}
            {showMemory ? <MemoryDialog onClose={() => setShowMemory(false)} /> : null}
        </section>
    );

    if (isPage) {
        return <div className="h-[calc(100svh_-_220px)] min-h-[600px] w-full">{panel}</div>;
    }

    if (overlay) {
        return (
            <div className="fixed inset-0 z-[1500] bg-[#2B1B24]/30 sm:p-4" data-testid="chat-overlay">
                {panel}
            </div>
        );
    }

    return (
        <div data-chat-launcher className="pointer-events-none fixed bottom-3 right-3 z-[1400] transition-[bottom] sm:bottom-6 sm:right-6">
            <div className="pointer-events-auto">
                {mode === "compact" ? (
                    panel
                ) : (
                    <button
                        type="button"
                        onClick={() => setMode("compact")}
                        className="group relative grid h-16 w-16 place-items-center rounded-full bg-gradient-to-br from-[#F999B7] to-[#ff7fa6] text-white shadow-[0_20px_45px_rgba(249,153,183,0.38)] transition hover:scale-105 focus:outline-none focus:ring-4 focus:ring-[#FFD4E1]"
                        aria-label="Mở LuxBerry Assistant">
                        <span className="absolute inset-[-8px] rounded-full border border-[#FFD4E1] opacity-80 transition group-hover:scale-110" />
                        <Bot className="h-7 w-7" />
                    </button>
                )}
            </div>
        </div>
    );
}
