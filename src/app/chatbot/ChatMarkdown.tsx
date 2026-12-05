import type { ReactNode } from "react";
import { ArrowRight, CalendarDays, ExternalLink, Mail, MapPin, Phone } from "lucide-react";

import {
    actionKind,
    actionLinks,
    isSafeHref,
    shortUrlLabel,
    toBlocks,
    type ActionKind,
    type ActionLink,
} from "../../lib/chatbot/markdownBlocks";

// Câu trả lời của chatbot và mô tả trong thẻ xác nhận là Markdown đơn giản (đoạn văn, danh sách,
// chữ đậm, liên kết). Dựng thành phần tử React, không chèn HTML thô, và không cần thêm thư viện.
// Đoạn chỉ gồm liên kết (Chỉ đường / Gọi / Đặt lịch…) vẽ thành hàng nút; URL trần chỉ hiện tên miền.

const INLINE =
    /(\*\*([^*]+)\*\*|__([^_]+)__|`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\)|(https?:\/\/[^\s<>()]*[^\s<>().,!?;:'"]))/g;

const ACTION_ICON: Record<ActionKind, typeof Phone> = {
    tel: Phone,
    mail: Mail,
    map: MapPin,
    booking: CalendarDays,
    internal: ArrowRight,
    external: ExternalLink,
};

// tel:/mailto:/nội bộ mở ngay trong tab; trang ngoài (bản đồ…) mở tab mới.
const opensInPlace = (href: string) => href.startsWith("/") || /^(tel|mailto):/i.test(href);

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
        const href = match[6] || match[7];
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
        } else if (href && isSafeHref(href)) {
            nodes.push(
                <a
                    key={key}
                    href={href}
                    title={match[7] ? href : undefined}
                    {...(opensInPlace(href) ? {} : { target: "_blank", rel: "noopener noreferrer" })}
                    className="font-medium text-[#B14063] underline underline-offset-2">
                    {match[5] || shortUrlLabel(href)}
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

function ActionButtons({ links }: { links: ActionLink[] }) {
    return (
        <div className="flex flex-wrap gap-2 pt-1">
            {links.map(({ label, href }) => {
                const Icon = ACTION_ICON[actionKind(href)];
                return (
                    <a
                        key={href}
                        href={href}
                        {...(opensInPlace(href) ? {} : { target: "_blank", rel: "noopener noreferrer" })}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#F7C6D6] bg-white px-3 py-1.5 text-[13px] font-semibold text-[#B14063] shadow-sm transition hover:border-[#D84478] hover:bg-[#FFF0F5] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D84478]">
                        <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
                        {label}
                    </a>
                );
            })}
        </div>
    );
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
                const actions = actionLinks(block.lines);
                if (actions && actions.every((link) => isSafeHref(link.href))) {
                    return <ActionButtons key={key} links={actions} />;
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
