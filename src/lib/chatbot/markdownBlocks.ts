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
