"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
    ArrowLeft,
    Bot,
    Brain,
    CalendarCheck2,
    Droplet,
    HeartHandshake,
    History,
    ImagePlus,
    Maximize2,
    MessageSquarePlus,
    PackageCheck,
    PanelLeft,
    ScanFace,
    Send,
    ShieldCheck,
    Sparkles,
    Trash2,
    Workflow,
    X,
} from "lucide-react";
import type { ChatMessage } from "../../hooks/useChatbot";
import { useAuthStore } from "../../stores/authStore";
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
import type { SkinAnalysis } from "../../types/skin";
import ChatMarkdown from "../../app/chatbot/ChatMarkdown";
import SkinStudio from "../skin/SkinStudio";
import {
    AssistantAvatar,
    ConfirmCard,
    ProductRail,
    formatThreadDate,
    formatTime,
} from "./ChatParts";
import { useSharedChat } from "./ChatProvider";
import IdentityBar, { useChatIdentity } from "./IdentityBar";
import { OPEN_CHAT_EVENT, type OpenChatDetail } from "../../lib/chatEvents";
import { getVariantErrorMessage } from "../../lib/variants";
import MemoryDialog from "./MemoryDialog";
import { useRequireLogin } from "../auth/LoginPromptProvider";
import ToolSteps from "./ToolSteps";
import TracePanel from "./TracePanel";

/** Khung nổi: closed = chỉ còn nút tròn · compact = khung nhỏ góc phải. Bản đầy đủ là trang /chatbot. */
export type ChatMode = "closed" | "compact";

/** Cột giữa của trang trợ lý: trò chuyện, hoặc phân tích da ngay trong trang. */
type CenterView = "chat" | "skin";

const CHAT_PAGE = "/chatbot";
const SKIN_IN_CHAT = `${CHAT_PAGE}?view=skin`;

const quickSuggestions = [
    { label: "Tư vấn sản phẩm phù hợp", icon: Sparkles, compactOnly: true },
    { label: "Da dầu mụn nên dùng gì?", icon: Droplet },
    { label: "Đơn hàng gần nhất của tôi", icon: PackageCheck, requiresLogin: true },
    { label: "Tư vấn serum dưỡng ẩm có đánh giá cao nhất", pageLabel: "Gợi ý serum dưỡng ẩm", icon: HeartHandshake },
];

const iconButton =
    "grid h-9 w-9 place-items-center rounded-full text-white/90 transition hover:bg-white/20 focus:outline-none focus:ring-2 focus:ring-white/60";

const chipClass =
    "inline-flex min-h-12 items-center gap-2 rounded-full border border-[#FFD4E1] bg-white px-3 py-2 text-left text-xs font-medium leading-snug text-[#2B1B24] transition hover:bg-[#fff0f5] hover:text-[#B14063] focus:outline-none focus:ring-2 focus:ring-[#FFD4E1] disabled:cursor-not-allowed disabled:opacity-60";

const starterClass =
    "inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#F8EEF3] px-3 py-2 text-left text-sm font-medium leading-snug text-[#5A3C4B] transition-colors hover:bg-[#F2DFE9] hover:text-[#912947] focus-visible:outline-[#A73458] disabled:opacity-60";

/** Câu gửi trợ lý sau khi phân tích da: mang theo kết quả nên khách vãng lai (trợ lý không đọc được hồ sơ) vẫn được tư vấn đúng. */
function skinQuestion(analysis: SkinAnalysis): string {
    const result = analysis.result;
    if (!result) return "Mình vừa phân tích da xong, tư vấn giúp mình sản phẩm phù hợp nhé.";
    const concerns = result.concerns
        .slice(0, 5)
        .map((concern) => `${concern.label.toLowerCase()} (${concern.level})`)
        .join(", ");
    return [
        `Mình vừa phân tích da: ${result.display_type.toLowerCase()}`,
        concerns ? `, cần lưu ý ${concerns}` : "",
        ". Gợi ý giúp mình sản phẩm và các bước chăm da phù hợp nhé.",
    ]
        .join("")
        .slice(0, 2000);
}

/** Tin nhắn tóm tắt kết quả phân tích da, thêm vào cuộc trò chuyện ngay khi có kết quả. */
function skinSummary(analysis: SkinAnalysis): string {
    const result = analysis.result;
    const report = `[Xem báo cáo đầy đủ](/skin/report/${encodeURIComponent(analysis.analysis_id)})`;
    if (!result) return `Đã phân tích xong. ${report}`;
    const concerns = result.concerns
        .slice(0, 4)
        .map((concern) => `- ${concern.label}: ${concern.level}`)
        .join("\n");
    return [
        `**Kết quả phân tích da:** ${result.display_type}`,
        concerns,
        report,
        "Bạn muốn mình gợi ý sản phẩm theo kết quả này không?",
    ]
        .filter(Boolean)
        .join("\n\n");
}

function ThreadList({
    threads,
    activeId,
    loading,
    error,
    onOpen,
    onRemove,
    page = false,
}: {
    threads: ChatThreadSummary[];
    activeId: string | null;
    loading: boolean;
    error: string;
    onOpen: (id: string) => void;
    onRemove: (id: string) => void;
    page?: boolean;
}) {
    return (
        <>
            {error ? (
                <div className="mt-3 rounded-2xl border border-red-100 bg-red-50 px-3 py-2 text-xs text-red-600">
                    {error}
                </div>
            ) : null}
            {loading ? (
                <p className="mt-3 text-sm text-[#7A6A70]">Đang tải lịch sử…</p>
            ) : null}
            {!loading && !error && !threads.length ? (
                <p className="mt-3 text-sm text-[#7A6A70]">
                    Chưa có cuộc trò chuyện.
                </p>
            ) : null}
            <ul className="mt-3 space-y-2">
                {threads.map((thread) => (
                    <li
                        key={thread.thread_id}
                        className={`flex items-center gap-2 px-3 py-2 ${
                            page
                                ? `rounded-xl ${thread.thread_id === activeId ? "bg-[#F8EAF0]" : "hover:bg-[#F5EFF3]"}`
                                : `rounded-2xl border bg-white ${thread.thread_id === activeId ? "border-[#F999B7]" : "border-[#FFD4E1]"}`
                        }`}>
                        <button
                            type="button"
                            onClick={() => onOpen(thread.thread_id)}
                            aria-current={thread.thread_id === activeId ? "true" : undefined}
                            className="min-w-0 flex-1 rounded-md text-left focus-visible:outline-[#A73458]">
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
                    <div className={wide
                        ? "max-w-full break-words rounded-2xl rounded-br-md bg-[#F9E7EF] px-4 py-2.5 text-base leading-relaxed text-[#35252E]"
                        : "rounded-[22px] rounded-br-md bg-[#FFD4E1] px-4 py-3 text-sm leading-relaxed text-[#2B1B24] shadow-sm"}>
                        <p className="whitespace-pre-line">{message.text}</p>
                    </div>
                    <span suppressHydrationWarning className="mt-1 px-1 text-[11px] text-[#7A6A70]">
                        {formatTime(message.createdAt)}
                    </span>
                </div>
            </div>
        );
    }

    const steps = message.steps ?? [];
    // Lượt đang chờ chưa có chữ và chưa tra cứu gì: chỉ hiện chấm chờ ở cuối, không hiện bong bóng rỗng.
    if (!message.text && !message.products?.length && !steps.length) return null;

    return (
        <div className="space-y-2">
            <div className="flex items-start gap-2">
                <AssistantAvatar small />
                <div className="min-w-0 flex-1">
                    <ToolSteps
                        steps={steps}
                        working={message.phase === "working"}
                        totalMs={message.totalMs}
                    />
                    {message.text ? (
                        <div
                            className={wide
                                ? "w-fit max-w-full break-words rounded-2xl rounded-bl-md border border-[#EEE8EC] bg-[#FCFAFB] px-4 py-2.5 text-base leading-relaxed text-[#35252E] sm:max-w-[90%]"
                                : "max-w-[82%] rounded-[22px] rounded-bl-md bg-white px-4 py-3 text-sm leading-relaxed text-[#2B1B24] shadow-sm ring-1 ring-[#FFD4E1]/55"}>
                            <ChatMarkdown>{message.text}</ChatMarkdown>
                        </div>
                    ) : null}
                    {message.text || message.phase === "done" ? (
                        <span suppressHydrationWarning className="mt-1 block px-1 text-[11px] text-[#7A6A70]">
                            {formatTime(message.createdAt)}
                        </span>
                    ) : null}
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
 * Trợ lý LuxBerry trong cửa hàng. Cuộc trò chuyện nằm ở ChatProvider (layout gốc) nên khung nổi và trang /chatbot
 * dùng chung: phóng to = sang trang /chatbot, cuộc trò chuyện (kể cả lượt đang trả lời) vẫn tiếp tục.
 * `floating`: nút tròn góc phải mọi trang khách (trừ /admin, /staff, /chatbot).
 * `page`: trang /chatbot, ba cột Lịch sử | Trò chuyện (hoặc Phân tích da) | Luồng xử lý.
 */
export default function ChatShell({ variant = "floating" }: { variant?: "floating" | "page" }) {
    const pathname = usePathname();
    const router = useRouter();
    const isPage = variant === "page";
    const [mode, setMode] = useState<ChatMode>("closed");
    const wide = isPage;

    const [notice, setNotice] = useState("");
    const [showHistory, setShowHistory] = useState(false);
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [traceOpen, setTraceOpen] = useState(false);
    const [view, setView] = useState<CenterView>("chat");
    const [skinResult, setSkinResult] = useState<SkinAnalysis | null>(null);
    const [skinKey, setSkinKey] = useState(0);
    const [showMemory, setShowMemory] = useState(false);
    const [photoBusy, setPhotoBusy] = useState(false);
    const fileRef = useRef<HTMLInputElement | null>(null);
    const addCartItem = useCartStore((state) => state.addItem);
    const role = useAuthStore((state) => state.user?.role);
    const requireLogin = useRequireLogin();
    const technical = role === "admin" || role === "staff";
    const identityState = useChatIdentity();
    const isCustomer = identityState.status === "ready" && !identityState.identity.isGuest;

    const chat = useSharedChat(isPage || mode !== "closed");
    const {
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
        draft: input,
        setDraft: setInput,
    } = chat;

    const lastMessage = messages[messages.length - 1];
    const lastHasSteps = lastMessage?.role === "bot" && Boolean(lastMessage.steps?.length);
    const isWaitingForText =
        isLoading && !(lastMessage?.role === "bot" && Boolean(lastMessage.text)) && !lastHasSteps;
    const hasUserMessage = messages.some((message) => message.role === "user");
    const busy = isLoading || isRestoring || photoBusy;
    const visibleMessages = isPage ? messages.filter((message) => message.id !== "intro") : messages;
    const showWelcome = isPage && !busy && !threadId && visibleMessages.length === 0;

    // ?view=skin từ khung nhỏ mở ngay phần phân tích da.
    useEffect(() => {
        if (!isPage) return;
        if (new URLSearchParams(window.location.search).get("view") === "skin") setView("skin");
    }, [isPage]);

    // Ngăn kéo (thanh bên, luồng xử lý trên màn hình hẹp): Esc để đóng.
    useEffect(() => {
        if (!isPage || (!sidebarOpen && !traceOpen)) return;
        const onKey = (event: KeyboardEvent) => {
            if (event.key !== "Escape") return;
            setSidebarOpen(false);
            setTraceOpen(false);
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [isPage, sidebarOpen, traceOpen]);

    const goToChatPage = useCallback(
        (href: string = CHAT_PAGE) => {
            setShowHistory(false);
            setMode("closed");
            router.push(href);
        },
        [router],
    );

    // Trang khác (ví dụ Lịch hẹn) mở trợ lý kèm câu soạn sẵn: chỉ điền vào ô nhập, khách tự gửi.
    useEffect(() => {
        if (isPage) return;
        const onOpen = (event: Event) => {
            const detail = (event as CustomEvent<OpenChatDetail>).detail || {};
            if (detail.draft) setInput(detail.draft);
            if (detail.mode === "full") {
                goToChatPage();
                return;
            }
            setShowHistory(false);
            setMode("compact");
        };
        window.addEventListener(OPEN_CHAT_EVENT, onOpen);
        return () => window.removeEventListener(OPEN_CHAT_EVENT, onOpen);
    }, [isPage, setInput, goToChatPage]);

    // Bấm thẻ sản phẩm / liên kết thì trang đổi: đóng thanh bên.
    const lastPathRef = useRef(pathname);
    useEffect(() => {
        if (lastPathRef.current === pathname) return;
        lastPathRef.current = pathname;
        setSidebarOpen(false);
    }, [pathname]);

    // Bố cục rộng luôn có danh sách hội thoại ở thanh bên: tải khi mở, khi đổi tài khoản, khi có hội thoại mới.
    const identityKey =
        identityState.status === "ready" ? identityState.identity.customerId ?? "guest" : null;
    useEffect(() => {
        if (isPage && identityKey !== null) void loadThreads();
    }, [isPage, identityKey, threadId, loadThreads]);

    const handleNewConversation = useCallback(() => {
        setShowHistory(false);
        setSidebarOpen(false);
        setNotice("");
        setView("chat");
        startNewConversation();
    }, [startNewConversation]);

    const handleOpenThread = useCallback(
        (id: string) => {
            setShowHistory(false);
            setSidebarOpen(false);
            setView("chat");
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
        [busy, sendMessage, setInput],
    );

    const openSkin = useCallback(() => {
        setSidebarOpen(false);
        if (!isPage) {
            goToChatPage(SKIN_IN_CHAT);
            return;
        }
        // Lần trước đã có kết quả: bắt đầu một lần phân tích mới.
        if (skinResult) {
            setSkinResult(null);
            setSkinKey((key) => key + 1);
        }
        setView("skin");
    }, [isPage, goToChatPage, skinResult]);

    const handleSkinResult = useCallback(
        (analysis: SkinAnalysis) => {
            setSkinResult(analysis);
            appendLocalTurn({
                userText: "Mình vừa phân tích da bằng ảnh",
                botText: skinSummary(analysis),
            });
        },
        [appendLocalTurn],
    );

    const askAboutSkin = useCallback(() => {
        if (!skinResult) return;
        setView("chat");
        void send(skinQuestion(skinResult));
    }, [skinResult, send]);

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
                } catch (error) {
                    // Sản phẩm nhiều phân loại (VARIANT_REQUIRED), hết hàng…: nói rõ lý do, vẫn tư vấn tiếp trong chat.
                    setNotice(
                        getVariantErrorMessage(error, () => ({ name: product.name })) ??
                            "Chưa thêm được vào giỏ, mình sẽ tư vấn thêm trong chat.",
                    );
                }
            }
            await sendMessage(`Tư vấn thêm cho tôi về ${product.name}`);
        },
        [addCartItem, sendMessage],
    );

    // Ảnh sản phẩm: tìm sản phẩm giống trong cửa hàng. Ảnh da / khuôn mặt: mời phân tích da ngay trong trang trợ lý.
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
                        botText: isPage
                            ? "Ảnh này có vẻ là ảnh da hoặc khuôn mặt. Mình mở phần **Phân tích da** để bạn nhận kết quả và các bước chăm sóc phù hợp nhé."
                            : `Ảnh này có vẻ là ảnh da hoặc khuôn mặt. Bạn dùng [Phân tích da](${SKIN_IN_CHAT}) để nhận kết quả và các bước chăm sóc phù hợp nhé.`,
                    });
                    if (isPage) setView("skin");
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
        [appendLocalTurn, isPage],
    );

    if (pathname?.startsWith("/admin") || pathname?.startsWith("/staff")) return null;
    if (!isPage && pathname?.startsWith(CHAT_PAGE)) return null;

    const navItem =
        "flex min-h-10 w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm text-[#4D3E46] hover:bg-[#F7EDF2] focus-visible:outline-[#A73458]";

    const sidebar = (
        <aside
            id="chat-sidebar"
            className={`flex w-[min(16rem,88vw)] shrink-0 flex-col border-r border-[#EEE8EC] bg-[#FCFAFB] lg:w-56 ${
                sidebarOpen
                    ? "absolute inset-y-0 left-0 z-30 shadow-[12px_0_40px_rgba(43,27,36,0.15)] lg:static lg:shadow-none"
                    : "hidden lg:flex"
            }`}
            aria-label="Cuộc trò chuyện và tiện ích">
            <div className="flex h-[3.75rem] shrink-0 items-center justify-between border-b border-[#EEE8EC] px-4">
                <Link href="/" aria-label="Trang chủ LuxBerry" className="inline-flex rounded-md focus-visible:outline-[#A73458]">
                    <Image src="/Logo_LuxBerry.png" alt="" width={128} height={38} className="h-auto w-28" />
                </Link>
                {sidebarOpen ? (
                    <button
                        type="button"
                        onClick={() => setSidebarOpen(false)}
                        className="grid h-10 w-10 place-items-center rounded-lg text-[#70606A] hover:bg-[#F7EDF2] focus-visible:outline-[#A73458] lg:hidden"
                        aria-label="Đóng thanh bên">
                        <X className="h-4 w-4" />
                    </button>
                ) : null}
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-4">
                <button
                    type="button"
                    onClick={handleNewConversation}
                    className="flex min-h-11 w-full items-center gap-2.5 rounded-xl bg-[#F8E7EF] px-3 py-2.5 text-sm font-semibold text-[#942B4E] transition-colors hover:bg-[#F3D9E5] focus-visible:outline-[#A73458]">
                    <MessageSquarePlus className="h-4 w-4" />
                    Cuộc trò chuyện mới
                </button>

                <nav className="mt-3 space-y-0.5" aria-label="Tiện ích">
                    <button
                        type="button"
                        onClick={openSkin}
                        aria-current={view === "skin" ? "page" : undefined}
                        className={`${navItem} ${view === "skin" ? "bg-[#FFF0F5] font-semibold text-[#B14063]" : ""}`}>
                        <ScanFace className="h-4 w-4 text-[#A73458]" />
                        Phân tích da
                    </button>
                    {isCustomer ? (
                        <>
                            <Link href="/account/orders" className={navItem}>
                                <PackageCheck className="h-4 w-4 text-[#A73458]" />
                                Đơn hàng của tôi
                            </Link>
                            <Link href="/account/appointments" className={navItem}>
                                <CalendarCheck2 className="h-4 w-4 text-[#A73458]" />
                                Lịch hẹn tư vấn
                            </Link>
                            <button type="button" onClick={() => setShowMemory(true)} className={navItem}>
                                <Brain className="h-4 w-4 text-[#A73458]" />
                                Trợ lý nhớ gì về bạn
                            </button>
                        </>
                    ) : null}
                </nav>

                <h2 className="mt-4 border-t border-[#EEE8EC] pt-4 text-sm font-semibold text-[#4D3E46]">
                    Lịch sử trò chuyện
                </h2>
                <ThreadList
                    threads={threads}
                    activeId={threadId}
                    loading={threadsLoading}
                    error={threadsError}
                    onOpen={handleOpenThread}
                    onRemove={(id) => void removeThread(id)}
                    page
                />
            </div>
        </aside>
    );

    const starters = (
        <div className={isPage ? "mx-auto grid w-fit grid-cols-2 gap-2 text-left sm:flex sm:flex-wrap sm:justify-center" : "grid grid-cols-1 gap-2 sm:grid-cols-2"}>
            <button
                type="button"
                onClick={openSkin}
                className={isPage ? starterClass : `${chipClass} sm:col-span-2`}>
                <ScanFace className={`h-4 w-4 shrink-0 ${isPage ? "text-[#A73458]" : "text-[#F999B7]"}`} aria-hidden="true" />
                <span>Phân tích da bằng ảnh</span>
            </button>
            {quickSuggestions.filter((suggestion) => !isPage || !suggestion.compactOnly).map((suggestion) => {
                const Icon = suggestion.icon;
                return (
                    <button
                        key={suggestion.label}
                        type="button"
                        onClick={() => {
                            if (!suggestion.requiresLogin || requireLogin("orders", { redirectTo: CHAT_PAGE })) {
                                void send(suggestion.label);
                            }
                        }}
                        disabled={busy}
                        className={isPage ? starterClass : chipClass}>
                        <Icon className={`h-4 w-4 shrink-0 ${isPage ? "text-[#A73458]" : "text-[#F999B7]"}`} aria-hidden="true" />
                        <span>{isPage ? suggestion.pageLabel ?? suggestion.label : suggestion.label}</span>
                    </button>
                );
            })}
        </div>
    );

    const messageArea = (
        <div
            className={`min-h-0 overflow-y-auto px-4 py-4 ${isPage ? "focus-visible:outline-[#A73458] focus-visible:-outline-offset-2 sm:px-7 sm:py-6" : "bg-[#FFF7FA]"} ${showWelcome ? "flex-1 lg:flex-initial lg:pb-4" : "flex-1"}`}
            tabIndex={isPage ? 0 : undefined}
            role={isPage ? "region" : undefined}
            aria-label={isPage ? "Nội dung cuộc trò chuyện" : undefined}
            data-chat-scroll>
            <div className={`space-y-4 ${isPage ? "mx-auto w-full max-w-5xl" : ""} ${showWelcome ? "flex min-h-full flex-col justify-center" : ""}`}>
                {isRestoring ? (
                    <p className="text-center text-xs text-[#7A6A70]">
                        Đang tải lại cuộc trò chuyện trước...
                    </p>
                ) : null}
                {visibleMessages.map((message) => (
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

                {showWelcome ? (
                    <div className="py-2 text-center">
                        <div className="mx-auto grid h-[4.5rem] w-[4.5rem] place-items-center rounded-[1.75rem] bg-white shadow-[0_4px_18px_rgba(128,47,79,0.08)] ring-1 ring-[#F3E1EB] sm:h-[5.25rem] sm:w-[5.25rem]">
                            <Image
                                src="/mascots/flash-sale-cat.png"
                                alt=""
                                width={1312}
                                height={1199}
                                sizes="(min-width: 640px) 68px, 60px"
                                className="h-auto w-[60px] sm:w-[68px]"
                            />
                        </div>
                        <h2 className="mt-5 text-2xl font-semibold leading-tight tracking-[-0.035em] text-[#30232B] sm:text-[2rem]">
                            Bạn muốn chăm da thế nào?
                        </h2>
                        <p className="mx-auto mb-5 mt-2 max-w-[25rem] text-base leading-relaxed text-[#6F6069]">
                            Hỏi về mỹ phẩm, cách chăm da hoặc phân tích da bằng ảnh.
                        </p>
                        {starters}
                    </div>
                ) : null}
                {!isPage && !hasUserMessage && !isRestoring ? starters : null}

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

    const skinArea = (
        <section
            className="min-h-0 flex-1 overflow-y-auto bg-[radial-gradient(ellipse_at_top,#FDF2F7_0%,white_64%)] px-4 pb-4 pt-3 focus-visible:outline-[#A73458] focus-visible:-outline-offset-2 sm:px-7 sm:pb-8 sm:pt-5"
            tabIndex={0}
            aria-labelledby="chat-skin-title"
            data-skin-scroll>
            <div className="mx-auto w-full max-w-4xl">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                        type="button"
                        onClick={() => setView("chat")}
                        className="inline-flex min-h-10 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-[#62515C] transition-colors hover:bg-[#F8EAF0] hover:text-[#A73458] focus-visible:outline-[#A73458]">
                        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                        Quay lại trò chuyện
                    </button>
                    {skinResult ? (
                        <button
                            type="button"
                            onClick={askAboutSkin}
                            disabled={busy}
                            className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#A73458] px-3 text-sm font-semibold text-white transition-colors hover:bg-[#952A4B] focus-visible:outline-[#A73458] focus-visible:outline-offset-2 disabled:opacity-60">
                            <Sparkles className="h-4 w-4" aria-hidden="true" />
                            Tư vấn theo kết quả này
                        </button>
                    ) : null}
                </div>
                <h2 id="chat-skin-title" className="mb-4 mt-3 text-center text-2xl font-semibold leading-tight tracking-[-0.035em] text-[#30232B] sm:mb-5 sm:mt-5 sm:text-[2rem]">
                    Phân tích da bằng ảnh
                </h2>
                <SkinStudio key={skinKey} variant="embedded" onResult={handleSkinResult} />
            </div>
        </section>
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
        <footer className={isPage
            ? "shrink-0 px-3 pt-2 pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:px-7 sm:pb-4"
            : "shrink-0 border-t border-[#FFD4E1]/70 bg-white px-4 py-3"}>
            <div
                className={`flex items-center gap-2 border p-1.5 ${isPage
                    ? `mx-auto w-full rounded-2xl border-[#E5DCE2] bg-white focus-within:border-[#B95274] ${showWelcome ? "max-w-[52rem] shadow-[0_5px_22px_rgba(116,50,75,0.06)]" : "max-w-5xl"}`
                    : "rounded-full border-[#FFD4E1] bg-[#FFF7FA] px-2 py-2 shadow-inner"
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
                    className={`grid shrink-0 place-items-center transition-colors disabled:opacity-50 ${isPage
                        ? "h-10 w-10 rounded-xl text-[#67545F] hover:bg-[#F8EDF3] focus-visible:outline-[#A73458]"
                        : "h-9 w-9 rounded-full text-[#7A6A70] hover:bg-white hover:text-[#F999B7]"
                    }`}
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
                    className={`min-w-0 flex-1 bg-transparent text-[#2B1B24] outline-none placeholder:text-[#7A6A70] ${isPage ? "text-base" : "text-sm"}`}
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
                    className={`grid h-10 w-10 shrink-0 place-items-center text-white transition-colors disabled:cursor-not-allowed ${isPage
                        ? "rounded-xl bg-[#A73458] hover:bg-[#952A4B] focus-visible:outline-[#A73458] focus-visible:outline-offset-2 disabled:bg-[#F2E8ED] disabled:text-[#806A77]"
                        : "rounded-full bg-[#F999B7] shadow-[0_12px_22px_rgba(249,153,183,0.35)] hover:bg-[#f27fa4] focus:outline-none focus:ring-2 focus:ring-[#FFD4E1] disabled:opacity-55"
                    }`}
                    aria-label="Gửi tin nhắn">
                    <Send className="h-4 w-4" />
                </button>
            </div>
            <div className={`mt-2 flex items-center justify-center gap-1.5 text-center text-[#7A6A70] ${isPage ? "text-xs" : "text-[11px]"}`}>
                {isPage ? null : <ShieldCheck className="h-3.5 w-3.5 text-[#F999B7]" />}
                <span>Thông tin từ AI có thể sai. Hãy kiểm tra lại khi cần.</span>
            </div>
        </footer>
    );

    // Trang trợ lý: đây là tiêu đề chính của trang. Khung nổi nằm trên mọi trang nên không dùng h1.
    const Title = isPage ? "h1" : "h2";
    const header = (
        <header className={`flex shrink-0 items-center justify-between gap-2 px-3 py-2.5 sm:gap-3 sm:px-5 ${isPage
            ? "min-h-[3.75rem] border-b border-[#EEE8EC] bg-white text-[#30232B]"
            : "min-h-[4rem] bg-gradient-to-r from-[#F999B7] to-[#FFD4E1] text-white"
        }`}>
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
                {isPage ? (
                    <button
                        type="button"
                        onClick={() => setSidebarOpen(true)}
                        className="grid h-10 w-10 shrink-0 place-items-center rounded-lg text-[#5D4B56] hover:bg-[#F8EDF3] focus-visible:outline-[#A73458] lg:hidden"
                        aria-label="Mở thanh bên"
                        aria-expanded={sidebarOpen}
                        aria-controls="chat-sidebar">
                        <PanelLeft className="h-5 w-5" aria-hidden="true" />
                    </button>
                ) : null}
                {!isPage ? <AssistantAvatar /> : null}
                <div className="min-w-0">
                    <Title className="truncate text-base font-bold leading-tight">{isPage ? "Trợ lý LuxBerry" : "LuxBerry Assistant"}</Title>
                    {isPage ? <IdentityBar state={identityState} inline /> : (
                        <div className="mt-1 flex items-center gap-1.5 text-xs font-medium text-white/95">
                            <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_0_3px_rgba(52,211,153,0.2)]" />
                            Đang hoạt động
                        </div>
                    )}
                </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
                {isPage ? (
                    <button
                        type="button"
                        onClick={() => setTraceOpen((open) => !open)}
                        aria-label="Luồng xử lý"
                        aria-expanded={traceOpen}
                        aria-controls="chat-trace-panel"
                        className={`inline-flex h-10 min-w-10 items-center justify-center gap-2 rounded-lg border border-[#EEE4EA] px-2.5 text-sm font-medium transition-colors focus-visible:outline-[#A73458] ${
                            traceOpen ? "bg-[#F8EAF0] text-[#A73458]" : "text-[#62515C] hover:bg-[#FAF1F6]"
                        }`}>
                        <Workflow className="h-4 w-4" aria-hidden="true" />
                        <span className="hidden sm:inline">Luồng xử lý</span>
                    </button>
                ) : (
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
                            onClick={() => goToChatPage()}
                            className={iconButton}
                            aria-label="Mở trang trợ lý"
                            title="Mở trang trợ lý (rộng hơn, có luồng xử lý)">
                            <Maximize2 className="h-5 w-5" />
                        </button>
                        <button
                            type="button"
                            onClick={() => setMode("closed")}
                            className={iconButton}
                            aria-label="Đóng trợ lý">
                            <X className="h-5 w-5" />
                        </button>
                    </>
                )}
            </div>
        </header>
    );

    const tracePanel = isPage && traceOpen ? (
        <>
            <button
                type="button"
                aria-hidden="true"
                tabIndex={-1}
                className="absolute inset-0 z-40 bg-[#2B1B24]/20 xl:hidden"
                onClick={() => setTraceOpen(false)}
            />
            <aside
                id="chat-trace-panel"
                aria-label="Luồng xử lý"
                className="absolute inset-y-0 right-0 z-50 flex w-[min(22rem,92vw)] flex-col bg-white shadow-[-12px_0_40px_rgba(43,27,36,0.15)] xl:static xl:z-auto xl:w-[19rem] xl:shrink-0 xl:border-l xl:border-[#EEE8EC] xl:shadow-none">
                <div className="flex h-16 shrink-0 items-center justify-between border-b border-[#EEE8EC] px-4">
                    <h2 className="flex items-center gap-2 text-sm font-bold text-[#2B1B24]">
                        <Workflow className="h-4 w-4 text-[#F999B7]" aria-hidden="true" />
                        Luồng xử lý
                    </h2>
                    <button
                        type="button"
                        aria-label="Đóng luồng xử lý"
                        onClick={() => setTraceOpen(false)}
                        className="grid h-8 w-8 place-items-center rounded-full text-[#7A6A70] hover:bg-[#FFF0F5] hover:text-[#B14063] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F999B7]">
                        <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
                    <TracePanel turn={turn} busy={isLoading} technical={technical} />
                </div>
            </aside>
        </>
    ) : null;

    const center = isPage && view === "skin" ? skinArea : !wide && showHistory ? historyArea : messageArea;

    const mainColumn = (
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            {header}
            {isPage ? null : <IdentityBar state={identityState} />}
            <div className={`flex min-h-0 flex-1 flex-col ${isPage && view === "chat" && showWelcome ? "bg-[radial-gradient(ellipse_at_center,#FDF2F7_0%,white_68%)] lg:justify-center" : ""}`}>
                {center}
                {isPage && view === "skin" ? null : composer}
            </div>
        </div>
    );

    if (isPage) {
        return (
            <section
                className="relative isolate flex min-h-0 w-full flex-1 overflow-hidden bg-white"
                role="region"
                aria-label="Trợ lý LuxBerry"
                data-chat-mode="page">
                {sidebarOpen ? (
                    <button
                        type="button"
                        aria-hidden="true"
                        tabIndex={-1}
                        className="absolute inset-0 z-20 bg-[#2B1B24]/20 lg:hidden"
                        onClick={() => setSidebarOpen(false)}
                    />
                ) : null}
                {sidebar}
                {mainColumn}
                {tracePanel}
                {showMemory ? <MemoryDialog onClose={() => setShowMemory(false)} /> : null}
            </section>
        );
    }

    return (
        <div data-chat-launcher className="pointer-events-none fixed bottom-3 right-3 z-[1400] transition-[bottom] sm:bottom-6 sm:right-6">
            <div className="pointer-events-auto">
                {mode === "compact" ? (
                    <section
                        className="flex h-[580px] max-h-[calc(100svh_-_48px)] w-[430px] max-w-[calc(100vw_-_24px)] flex-col overflow-hidden rounded-[24px] border border-white/70 bg-white shadow-[0_28px_80px_rgba(43,27,36,0.18)] ring-1 ring-[#FFD4E1]/70 animate-in fade-in slide-in-from-bottom-4 zoom-in-95 duration-300"
                        role="region"
                        aria-label="LuxBerry Assistant"
                        data-chat-mode={mode}>
                        {mainColumn}
                    </section>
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
