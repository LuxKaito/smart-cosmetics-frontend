// Chatbot tư vấn đi qua BFF: ${API}/ai/<đường dẫn của chatbot>. Cookie phiên đi kèm mọi lời gọi
// (BFF tự gắn token cho chatbot), không có header Authorization; khách chưa đăng nhập vẫn chat được.
// Phản hồi KHÔNG bọc khuôn {success, message, data}; lỗi trước khi luồng bắt đầu có dạng {code, message}.
import { fetchWithSessionRefresh } from "../lib/apiClient";
import { AI_API_PREFIX } from "../lib/config";
import { shopProductHref } from "../lib/catalogLinks";
import type { ChatbotProduct, ChatbotVariant } from "../lib/chatbot/chatProduct";

export type { ChatbotProduct } from "../lib/chatbot/chatProduct";

const CHAT_API = `${AI_API_PREFIX}/chat`;

/** Thẻ xác nhận cho thao tác ghi (đặt, đổi, huỷ lịch tư vấn); description là Markdown. */
export interface ChatPendingAction {
    name: string;
    args: Record<string, unknown>;
    description: string;
}

export interface ChatThreadSummary {
    thread_id: string;
    title: string;
    updated_at?: string | null;
}

export interface ChatThreadMessage {
    role: "user" | "assistant";
    text: string;
    products: ChatbotProduct[];
}

export interface ChatThreadView {
    thread_id: string;
    messages: ChatThreadMessage[];
    pending: ChatPendingAction[] | null;
}

/** Các sự kiện SSE của POST /chat/stream và POST /chat/threads/:id/decision (theo docs/api.md của chatbot). */
/** Số token của một mô hình trong một lượt. */
export interface ChatModelUsage {
    input_tokens: number;
    output_tokens: number;
    cached_tokens: number;
}

/**
 * Sự kiện kết thúc lượt. `usage`, `cost_usd`, `run_id` là số liệu nội bộ: BFF chỉ gửi cho quản trị viên, nhân viên.
 */
export interface ChatFinalData {
    thread_id?: string;
    answer: string;
    interrupted: boolean;
    ms?: number;
    usage?: Record<string, ChatModelUsage>;
    cost_usd?: number | null;
    run_id?: string | null;
}

export type ChatEvent =
    | { event: "meta"; data: { thread_id: string } }
    | { event: "guard"; data: { tier?: number; group?: string } }
    | {
          event: "tool_start";
          data: { id?: string; name?: string; args?: Record<string, unknown> };
      }
    | {
          event: "tool_end";
          data: { id?: string; name?: string; ok?: boolean; ms?: number };
      }
    | { event: "evaluator"; data: { kind?: string; verdict?: string } }
    | { event: "stage"; data: { name?: string; status?: string; ms?: number } }
    | { event: "interrupt"; data: { actions: ChatPendingAction[] } }
    | { event: "token"; data: { text: string } }
    | { event: "products"; data: { items: ChatbotProduct[] } }
    | {
          event: "final";
          data: ChatFinalData;
      }
    | { event: "error"; data: { code: string; message: string } };

export class ChatApiError extends Error {
    code: string;
    status: number;

    constructor(code: string, message: string, status: number) {
        super(message);
        this.name = "ChatApiError";
        this.code = code;
        this.status = status;
    }
}

export type RawRecord = Record<string, unknown>;

export const isRecord = (value: unknown): value is RawRecord =>
    Boolean(value) && typeof value === "object" && !Array.isArray(value);

export const readText = (value: unknown): string | null =>
    typeof value === "string" && value.trim() ? value : null;

export const readNumber = (value: unknown): number | null =>
    typeof value === "number" && Number.isFinite(value) ? value : null;

// Thẻ sản phẩm của chatbot: {product_id, name, brand, volume, price, original_price, rating,
// sold_count, in_stock, image_url, product_url, variants}. ai-bridge ghi product_url = `${FRONTEND_URL}/products/{slug}`:
// dùng phần đường dẫn của nó khi đúng là trang của cửa hàng, không thì dựng từ mã SP (trang tự chuyển hướng sang slug).
const normalizeVariants = (items: unknown): ChatbotVariant[] =>
    Array.isArray(items)
        ? items.filter(isRecord).map((item) => ({
              title: readText(item.title),
              price: readNumber(item.price),
              original_price: readNumber(item.original_price),
              available: item.available !== false,
          }))
        : [];

function normalizeProduct(raw: unknown): ChatbotProduct | null {
    if (!isRecord(raw)) return null;
    const name = readText(raw.name);
    if (!name) return null;
    const productId = readText(raw.product_id);

    return {
        product_id: productId,
        name: name.trim(),
        brand: readText(raw.brand),
        volume: readText(raw.volume),
        price: readNumber(raw.price),
        original_price: readNumber(raw.original_price),
        rating: readNumber(raw.rating),
        sold_count: readNumber(raw.sold_count),
        in_stock: raw.in_stock !== false,
        image_url: readText(raw.image_url),
        product_url: productId ? shopProductHref(readText(raw.product_url), productId) : null,
        variants: normalizeVariants(raw.variants),
    };
}

export const normalizeProducts = (items: unknown): ChatbotProduct[] =>
    Array.isArray(items)
        ? items
              .map(normalizeProduct)
              .filter((item): item is ChatbotProduct => Boolean(item))
        : [];

const normalizeActions = (items: unknown): ChatPendingAction[] =>
    Array.isArray(items)
        ? items.filter(isRecord).map((item) => ({
              name: readText(item.name) || "",
              args: isRecord(item.args) ? item.args : {},
              description: readText(item.description) || "",
          }))
        : [];

const tokenCount = (value: unknown) =>
    typeof value === "number" && Number.isFinite(value) ? value : 0;

function normalizeUsage(value: unknown): Record<string, ChatModelUsage> | undefined {
    if (!isRecord(value)) return undefined;
    const entries = Object.entries(value).flatMap(([model, usage]) =>
        isRecord(usage)
            ? [
                  [
                      model,
                      {
                          input_tokens: tokenCount(usage.input_tokens),
                          output_tokens: tokenCount(usage.output_tokens),
                          cached_tokens: tokenCount(usage.cached_tokens),
                      },
                  ] as const,
              ]
            : [],
    );
    return entries.length ? Object.fromEntries(entries) : undefined;
}

function toChatEvent(name: string, data: unknown): ChatEvent | null {
    if (!isRecord(data)) return null;
    switch (name) {
        case "meta": {
            const threadId = readText(data.thread_id);
            return threadId
                ? { event: "meta", data: { thread_id: threadId } }
                : null;
        }
        case "guard":
        case "tool_start":
        case "tool_end":
        case "evaluator":
        case "stage":
            return { event: name, data } as ChatEvent;
        case "interrupt":
            return {
                event: "interrupt",
                data: { actions: normalizeActions(data.actions) },
            };
        // "delta" không có trong api.md hiện tại; nhận thêm để không vỡ nếu chatbot đổi tên sự kiện.
        case "token":
        case "delta": {
            const text =
                typeof data.text === "string"
                    ? data.text
                    : typeof data.delta === "string"
                      ? data.delta
                      : "";
            return text ? { event: "token", data: { text } } : null;
        }
        case "products":
            return {
                event: "products",
                data: { items: normalizeProducts(data.items) },
            };
        case "final":
            return {
                event: "final",
                data: {
                    thread_id: readText(data.thread_id) || undefined,
                    answer: typeof data.answer === "string" ? data.answer : "",
                    interrupted: data.interrupted === true,
                    ms: typeof data.ms === "number" ? data.ms : undefined,
                    usage: normalizeUsage(data.usage),
                    cost_usd:
                        typeof data.cost_usd === "number" ? data.cost_usd : undefined,
                    run_id: readText(data.run_id) || undefined,
                },
            };
        case "error":
            return {
                event: "error",
                data: {
                    code: readText(data.code) || "ERROR",
                    message:
                        readText(data.message) ||
                        "Có lỗi xảy ra, bạn thử lại nhé.",
                },
            };
        default:
            return null;
    }
}

// Một khung SSE gồm các dòng "event: tên" và "data: json", kết thúc bằng dòng trống.
// Dòng bắt đầu bằng ":" là ping giữ kết nối.
function parseFrame(frame: string): ChatEvent | null {
    let name = "message";
    const dataLines: string[] = [];
    for (const line of frame.split("\n")) {
        if (!line || line.startsWith(":")) continue;
        const separator = line.indexOf(":");
        const field = separator === -1 ? line : line.slice(0, separator);
        let value = separator === -1 ? "" : line.slice(separator + 1);
        if (value.startsWith(" ")) value = value.slice(1);
        if (field === "event") name = value.trim();
        else if (field === "data") dataLines.push(value);
    }
    if (!dataLines.length) return null;
    try {
        return toChatEvent(name, JSON.parse(dataLines.join("\n")));
    } catch {
        // Bỏ qua một khung hỏng thay vì huỷ cả lượt trả lời.
        return null;
    }
}

export async function toError(response: Response): Promise<ChatApiError> {
    let body: unknown = null;
    try {
        body = await response.json();
    } catch {
        body = null;
    }
    const data = isRecord(body) ? body : {};
    // BFF có thể trả lỗi của chính nó theo khuôn {success, message, data: {code}}.
    const nested = isRecord(data.data) ? data.data : {};
    return new ChatApiError(
        readText(data.code) || readText(nested.code) || "ERROR",
        readText(data.message) || "Có lỗi xảy ra, bạn thử lại nhé.",
        response.status,
    );
}

/**
 * Gửi JSON và phát lần lượt các sự kiện SSE khi chúng về tới.
 * Dùng fetch + ReadableStream vì EventSource không gửi được POST.
 */
async function* streamEvents(
    url: string,
    body: unknown,
    signal?: AbortSignal,
): AsyncGenerator<ChatEvent> {
    const response = await fetchWithSessionRefresh(url, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Accept: "text/event-stream",
        },
        body: JSON.stringify(body),
        signal,
    });
    if (!response.ok || !response.body) {
        throw await toError(response);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    try {
        while (true) {
            const { done, value } = await reader.read();
            buffer += decoder.decode(value, { stream: !done });
            // Giữ lại ký tự \r cuối khối: nó có thể là nửa đầu của \r\n bị cắt giữa hai khối.
            const tail = !done && buffer.endsWith("\r") ? "\r" : "";
            buffer =
                buffer
                    .slice(0, buffer.length - tail.length)
                    .replace(/\r\n?/g, "\n") + tail;
            let boundary = buffer.indexOf("\n\n");
            while (boundary !== -1) {
                const event = parseFrame(buffer.slice(0, boundary));
                buffer = buffer.slice(boundary + 2);
                if (event) yield event;
                boundary = buffer.indexOf("\n\n");
            }
            if (done) break;
        }
        const last = buffer.trim() ? parseFrame(buffer) : null;
        if (last) yield last;
    } finally {
        reader.cancel().catch(() => undefined);
    }
}

export function streamChatMessage(
    payload: { message: string; thread_id?: string | null },
    signal?: AbortSignal,
): AsyncGenerator<ChatEvent> {
    return streamEvents(
        `${CHAT_API}/stream`,
        { message: payload.message, thread_id: payload.thread_id || null },
        signal,
    );
}

export function streamChatDecision(
    threadId: string,
    payload: { decision: "approve" | "reject"; message?: string | null },
    signal?: AbortSignal,
): AsyncGenerator<ChatEvent> {
    return streamEvents(
        `${CHAT_API}/threads/${encodeURIComponent(threadId)}/decision`,
        { decision: payload.decision, message: payload.message || null },
        signal,
    );
}

async function request(path: string, init?: RequestInit): Promise<Response> {
    const response = await fetchWithSessionRefresh(`${CHAT_API}${path}`, {
        ...init,
        cache: "no-store",
    });
    if (!response.ok) throw await toError(response);
    return response;
}

export async function fetchChatThreads(): Promise<ChatThreadSummary[]> {
    const response = await request("/threads");
    const body: unknown = await response.json();
    if (!Array.isArray(body)) return [];
    return body.filter(isRecord).flatMap((item) => {
        const threadId = readText(item.thread_id);
        if (!threadId) return [];
        return [
            {
                thread_id: threadId,
                title: readText(item.title) || "Cuộc trò chuyện",
                updated_at: readText(item.updated_at),
            },
        ];
    });
}

export async function fetchChatThread(
    threadId: string,
): Promise<ChatThreadView> {
    const response = await request(`/threads/${encodeURIComponent(threadId)}`);
    const body: unknown = await response.json();
    const data = isRecord(body) ? body : {};
    const messages = Array.isArray(data.messages) ? data.messages : [];
    const pending = isRecord(data.pending)
        ? normalizeActions(data.pending.actions)
        : [];
    return {
        thread_id: readText(data.thread_id) || threadId,
        messages: messages.filter(isRecord).map((message) => ({
            role: message.role === "user" ? "user" : "assistant",
            text: typeof message.text === "string" ? message.text : "",
            products: normalizeProducts(message.products),
        })),
        pending: pending.length ? pending : null,
    };
}

export async function deleteChatThread(threadId: string): Promise<void> {
    await request(`/threads/${encodeURIComponent(threadId)}`, {
        method: "DELETE",
    });
}
