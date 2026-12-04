import type { ReactNode } from "react";

import { toBlocks } from "../../lib/chatbot/markdownBlocks";

// Câu trả lời của chatbot và mô tả trong thẻ xác nhận là Markdown đơn giản (đoạn văn, danh sách,
// chữ đậm, liên kết). Dựng thành phần tử React, không chèn HTML thô, và không cần thêm thư viện.

const INLINE =
    /(\*\*([^*]+)\*\*|__([^_]+)__|`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\))/g;

// Chỉ nhận liên kết http(s) hoặc đường dẫn nội bộ; các dạng khác (javascript:, data:) hiện như chữ thường.
const isSafeHref = (href: string) =>
    /^https?:\/\//i.test(href) || (href.startsWith("/") && !href.startsWith("//"));

function renderInline(text: string, keyPrefix: string): ReactNode[] {
    const nodes: ReactNode[] = [];
    let lastIndex = 0;
    let index = 0;
    INLINE.lastIndex = 0;
    let match = INLINE.exec(text);

    while (match) {
        if (match.index > lastIndex) nodes.push(text.slice(lastIndex, match.index));
        const key = `${keyPrefix}-${index++}`;
        const bold = match[2] || match[3];
        if (bold) {
            nodes.push(
                <strong key={key} className="font-semibold">
                    {bold}
                </strong>,
            );
        } else if (match[4]) {
            nodes.push(
                <code key={key} className="rounded bg-[#FFF0F5] px-1 py-0.5 text-[0.9em]">
                    {match[4]}
                </code>,
            );
        } else if (match[5] && match[6] && isSafeHref(match[6])) {
            const internal = match[6].startsWith("/");
            nodes.push(
                <a
                    key={key}
                    href={match[6]}
                    {...(internal ? {} : { target: "_blank", rel: "noopener noreferrer" })}
                    className="font-medium text-[#B14063] underline underline-offset-2">
                    {match[5]}
                </a>,
            );
        } else {
            nodes.push(match[0]);
        }
        lastIndex = match.index + match[0].length;
        match = INLINE.exec(text);
    }

    if (lastIndex < text.length) nodes.push(text.slice(lastIndex));
    return nodes;
}

export default function ChatMarkdown({ children }: { children: string }) {
    const blocks = toBlocks(children || "");

    return (
        <div className="space-y-2 break-words">
            {blocks.map((block, blockIndex) => {
                const key = `b${blockIndex}`;
                if (block.type === "heading") {
                    return (
                        <p key={key} className="font-bold">
                            {renderInline(block.text, key)}
                        </p>
                    );
                }
                if (block.type === "list") {
                    const ListTag = block.ordered ? "ol" : "ul";
                    return (
                        <ListTag
                            key={key}
                            start={block.ordered && block.start !== 1 ? block.start : undefined}
                            className={`space-y-1 pl-5 marker:text-[#F999B7] ${
                                block.ordered ? "list-decimal" : "list-disc"
                            }`}>
                            {block.items.map((item, itemIndex) => (
                                <li key={`${key}-${itemIndex}`}>
                                    {renderInline(item, `${key}-${itemIndex}`)}
                                </li>
                            ))}
                        </ListTag>
                    );
                }
                return (
                    <p key={key}>
                        {block.lines.map((line, lineIndex) => (
                            <span key={`${key}-${lineIndex}`}>
                                {lineIndex > 0 ? <br /> : null}
                                {renderInline(line, `${key}-${lineIndex}`)}
                            </span>
                        ))}
                    </p>
                );
            })}
        </div>
    );
}
