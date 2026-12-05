// Dựng câu trả lời Markdown đơn giản của chatbot thành các khối (đoạn văn, tiêu đề, danh sách) để ChatMarkdown vẽ.

export type Block =
    | { type: "paragraph"; lines: string[] }
    | { type: "heading"; text: string }
    | { type: "list"; ordered: boolean; start: number; items: string[] };

const BULLET = /^\s*[-*•]\s+(.*)$/;
const NUMBERED = /^\s*(\d+)[.)]\s+(.*)$/;
const HEADING = /^\s*#{1,6}\s+(.*)$/;

export function toBlocks(source: string): Block[] {
    const blocks: Block[] = [];
    let paragraph: string[] = [];
    let list: { ordered: boolean; start: number; items: string[] } | null = null;

    const flushParagraph = () => {
        if (paragraph.length) blocks.push({ type: "paragraph", lines: paragraph });
        paragraph = [];
    };
    const flushList = () => {
        if (list) blocks.push({ type: "list", ...list });
        list = null;
    };

    for (const rawLine of source.replace(/\r\n?/g, "\n").split("\n")) {
        const line = rawLine.trimEnd();
        if (!line.trim()) {
            flushParagraph();
            flushList();
            continue;
        }

        const heading = HEADING.exec(line);
        if (heading) {
            flushParagraph();
            flushList();
            blocks.push({ type: "heading", text: heading[1] });
            continue;
        }

        const bullet = BULLET.exec(line);
        const numbered = bullet ? null : NUMBERED.exec(line);
        if (bullet || numbered) {
            flushParagraph();
            const ordered = Boolean(numbered);
            if (!list || list.ordered !== ordered) {
                flushList();
                // Danh sách số bị ngắt (đoạn chữ, thẻ sản phẩm xen giữa) đếm tiếp từ số khách thấy, không đếm lại từ 1.
                list = { ordered, start: numbered ? Number(numbered[1]) : 1, items: [] };
            }
            list.items.push((bullet ? bullet[1] : numbered?.[2]) || "");
            continue;
        }

        // Dòng thụt vào ngay sau một mục danh sách là phần nối của mục đó.
        if (list && /^\s{2,}\S/.test(rawLine) && list.items.length) {
            list.items[list.items.length - 1] += ` ${line.trim()}`;
            continue;
        }

        flushList();
        paragraph.push(line);
    }
    flushParagraph();
    flushList();
    return blocks;
}

// Dòng nút hành động: đoạn văn chỉ gồm các liên kết "[Nhãn](href) [Nhãn](href)" (chatbot đặt cuối câu trả lời địa chỉ / liên hệ)
// được vẽ thành hàng nút thay cho chữ gạch chân.
export type ActionLink = { label: string; href: string };

const LINK = /\[([^\]\n]+)\]\(([^)\s]+)\)/g;

export function actionLinks(lines: string[]): ActionLink[] | null {
    const text = lines.join(" ").trim();
    if (!text || text.replace(LINK, "").trim()) return null;
    return Array.from(text.matchAll(LINK), (m) => ({ label: m[1], href: m[2] }));
}

// Liên kết chatbot được phép mở: http(s), đường dẫn nội bộ, gọi điện (tel:), gửi thư (mailto:). Dạng khác (javascript:, data:)
// hiện như chữ thường.
export function isSafeHref(href: string): boolean {
    return (
        /^https?:\/\//i.test(href) ||
        (href.startsWith("/") && !href.startsWith("//")) ||
        /^tel:\+?\d{3,15}$/i.test(href) ||
        /^mailto:[^\s@/?#]+@[^\s@/?#]+\.[^\s@/?#]+$/i.test(href)
    );
}

export type ActionKind = "tel" | "mail" | "map" | "booking" | "internal" | "external";

export function actionKind(href: string): ActionKind {
    if (/^tel:/i.test(href)) return "tel";
    if (/^mailto:/i.test(href)) return "mail";
    if (/^https?:\/\/(www\.)?(google\.[a-z.]+\/maps|maps\.google\.|maps\.app\.goo\.gl|goo\.gl\/maps)/i.test(href)) return "map";
    if (href.startsWith("/appointments")) return "booking";
    return href.startsWith("/") ? "internal" : "external";
}

// URL trần trong câu trả lời: chỉ hiện tên miền ("google.com ↗") thay cho cả chuỗi dài.
export function shortUrlLabel(url: string): string {
    try {
        return `${new URL(url).hostname.replace(/^www\./, "")} ↗`;
    } catch {
        return url;
    }
}
