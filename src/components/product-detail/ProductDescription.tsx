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
 * Kiểu chữ cho mô tả HTML (`descriptionHtml`): cùng cỡ chữ, màu với bản chữ thường bên dưới; ảnh rộng bằng cột mô tả,
 * bo góc, giữ tỉ lệ (width/height của thẻ, nếu có, chỉ để trình duyệt giữ chỗ).
 */
const htmlBodyClass = [
    "text-[15px] leading-7 text-[#4A3B42] [&>*:first-child]:mt-0",
    "[&_p]:mb-3 [&_p]:text-justify",
    "[&_h2]:mb-2 [&_h2]:mt-6 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:leading-snug [&_h2]:text-[#2B1B24]",
    "[&_h3]:mb-2 [&_h3]:mt-5 [&_h3]:text-base [&_h3]:font-bold [&_h3]:text-[#2B1B24]",
    "[&_h4]:mb-2 [&_h4]:mt-4 [&_h4]:text-[15px] [&_h4]:font-bold [&_h4]:text-[#2B1B24]",
    "[&_strong]:font-bold [&_strong]:text-[#2B1B24] [&_b]:font-bold [&_b]:text-[#2B1B24]",
    "[&_ul]:mb-3 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5 [&_ol]:mb-3 [&_ol]:list-decimal [&_ol]:space-y-1 [&_ol]:pl-5",
    "[&_li]:marker:text-[#F999B7] [&_li_p]:mb-0",
    "[&_blockquote]:my-4 [&_blockquote]:rounded-2xl [&_blockquote]:border-l-4 [&_blockquote]:border-[#F999B7] [&_blockquote]:bg-[#FFF7FA] [&_blockquote]:px-4 [&_blockquote]:py-3",
    "[&_table]:my-4 [&_table]:w-full [&_table]:border-collapse [&_table]:text-sm",
    "[&_td]:border [&_td]:border-[#F2E1E8] [&_td]:px-3 [&_td]:py-2 [&_th]:border [&_th]:border-[#F2E1E8] [&_th]:bg-[#FFF5F8] [&_th]:px-3 [&_th]:py-2 [&_th]:text-left",
    "[&_img]:mx-auto [&_img]:my-5 [&_img]:block [&_img]:h-auto [&_img]:w-full [&_img]:max-w-full [&_img]:rounded-2xl",
].join(" ");

/**
 * Ảnh của mô tả HTML: tải khi cuộn tới và giải mã không chặn luồng chính. Thuộc tính đã lọc ở backend (chỉ src, alt,
 * width, height) nên chỉ cần chèn hai thuộc tính này vào thẻ chưa có.
 */
/** Chữ để so khớp: bỏ dấu tiếng Việt, đ -> d, viết thường, gộp khoảng trắng. */
const plainText = (value: string) =>
    value
        .normalize("NFD")
        .replace(/\p{M}/gu, "")
        .replace(/đ/gi, "d")
        .toLowerCase()
        .replace(/\s+/g, " ")
        .trim();

/**
 * Mô tả HTML có tiêu đề mục (h2–h4) bắt đầu bằng `label` không, so không phân biệt dấu và hoa thường
 * (ví dụ "Thành phần đầy đủ:" khớp "Thành phần").
 */
export function htmlHasHeading(html: string | null | undefined, label: string): boolean {
    if (typeof html !== "string" || !html) return false;
    const wanted = plainText(label);
    return [...html.matchAll(/<h[2-4]\b[^>]*>([\s\S]*?)<\/h[2-4]>/gi)].some((match) =>
        plainText(match[1].replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ")).startsWith(wanted),
    );
}

const withLazyImages = (html: string) =>
    html.replace(/<img\b(?![^>]*\bloading=)/gi, '<img loading="lazy" decoding="async"');

/**
 * Phần "Thông tin sản phẩm".
 * - Có `html` (mô tả đầy đủ của trang nguồn; backend đã lọc theo danh sách thẻ cho phép và đổi tên cửa hàng khi nạp,
 *   xem `tools/seed/description-html.js` của backend): hiển thị nguyên văn, chữ xen ảnh minh hoạ như trang nguồn.
 * - Không có: tách chữ thường thành tiêu đề mục in đậm, đoạn văn, danh sách, và chèn ảnh của chính sản phẩm sau mỗi
 *   mục (ảnh lấy từ bộ ảnh sản phẩm, bỏ ảnh đại diện đã hiện ở khung ảnh phía trên khi còn ảnh khác).
 */
export default function ProductDescription({
    text,
    name,
    images,
    html,
}: {
    text: string;
    name: string;
    images: string[];
    html?: string | null;
}) {
    if (typeof html === "string" && html.trim()) {
        return <div className={htmlBodyClass} dangerouslySetInnerHTML={{ __html: withLazyImages(html) }} />;
    }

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
