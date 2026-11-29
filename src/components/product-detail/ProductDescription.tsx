import Image from "next/image";
import { Fragment, type ReactNode } from "react";

/** Một khối của phần mô tả: tiêu đề mục, đoạn văn hoặc danh sách gạch đầu dòng. */
type Block =
    | { kind: "heading"; text: string }
    | { kind: "paragraph"; text: string }
    | { kind: "list"; items: string[] };

const BULLET = /^\s*[-•+*–]\s+/;
/** Dòng ngắn kết thúc bằng ":" (ví dụ "Thông tin sản phẩm:", "Công dụng của …:") là tiêu đề mục. */
const isHeading = (line: string) => line.length <= 140 && /:\s*$/.test(line) && !BULLET.test(line);

/** Mô tả của dữ liệu nguồn là chữ thường, xuống dòng giữa các ý: tách thành tiêu đề, đoạn văn và danh sách. */
export function parseDescription(text: string): Block[] {
    const blocks: Block[] = [];
    for (const raw of text.split(/\r?\n/)) {
        const line = raw.trim();
        if (!line) continue;
        if (BULLET.test(line)) {
            const item = line.replace(BULLET, "");
            const last = blocks[blocks.length - 1];
            if (last?.kind === "list") last.items.push(item);
            else blocks.push({ kind: "list", items: [item] });
        } else if (isHeading(line)) {
            blocks.push({ kind: "heading", text: line.replace(/:\s*$/, "") });
        } else {
            blocks.push({ kind: "paragraph", text: line });
        }
    }
    return blocks;
}

/** In đậm tên sản phẩm mỗi lần xuất hiện trong đoạn văn, như trang mô tả của các cửa hàng mỹ phẩm. */
function emphasizeName(text: string, name: string): ReactNode {
    if (!name || !text.includes(name)) return text;
    const parts = text.split(name);
    return parts.map((part, index) => (
        <Fragment key={index}>
            {part}
            {index < parts.length - 1 ? <strong className="font-bold text-[#2B1B24]">{name}</strong> : null}
        </Fragment>
    ));
}

/**
 * Phần "Thông tin sản phẩm": tiêu đề mục in đậm, đoạn văn, danh sách, và ảnh minh hoạ của chính sản phẩm chèn sau mỗi
 * mục (ảnh lấy từ bộ ảnh sản phẩm, bỏ ảnh đại diện đã hiện ở khung ảnh phía trên khi còn ảnh khác).
 */
export default function ProductDescription({
    text,
    name,
    images,
}: {
    text: string;
    name: string;
    images: string[];
}) {
    const blocks = parseDescription(text);
    const unique = [...new Set(images.filter(Boolean))];
    const pool = unique.length > 1 ? unique.slice(1) : unique;
    let nextImage = 0;

    // Chèn ảnh trước mỗi tiêu đề mục (trừ mục đầu), và một ảnh cuối nếu mô tả không có tiêu đề nào.
    const takeImage = () => (nextImage < pool.length ? pool[nextImage++] : null);
    const headingCount = blocks.filter((block) => block.kind === "heading").length;

    const renderImage = (src: string | null, key: string) =>
        src ? (
            <figure key={key} className="my-6 flex justify-center">
                <Image
                    src={src}
                    alt={`Hình ảnh ${name}`}
                    width={720}
                    height={720}
                    sizes="(max-width: 768px) 100vw, 560px"
                    loading="lazy"
                    className="h-auto w-full max-w-[560px] rounded-2xl object-contain"
                />
            </figure>
        ) : null;

    let seenHeading = false;
    return (
        <div className="text-[15px] leading-7 text-[#4A3B42]">
            {blocks.map((block, index) => {
                if (block.kind === "heading") {
                    const image = seenHeading ? renderImage(takeImage(), `img-${index}`) : null;
                    seenHeading = true;
                    return (
                        <Fragment key={index}>
                            {image}
                            <h3 className="mb-2 mt-5 text-base font-bold text-[#2B1B24] first:mt-0">{block.text}</h3>
                        </Fragment>
                    );
                }
                if (block.kind === "list") {
                    return (
                        <ul key={index} className="mb-3 list-disc space-y-1 pl-5 marker:text-[#F999B7]">
                            {block.items.map((item, itemIndex) => (
                                <li key={itemIndex}>{emphasizeName(item, name)}</li>
                            ))}
                        </ul>
                    );
                }
                return (
                    <p key={index} className="mb-3 text-justify">
                        {emphasizeName(block.text, name)}
                    </p>
                );
            })}
            {headingCount === 0 ? renderImage(takeImage(), "img-end") : null}
        </div>
    );
}
