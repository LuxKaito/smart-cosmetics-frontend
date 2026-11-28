import sanitizeHtml from "sanitize-html";

// Lọc lần hai HTML của bài viết ngay trước khi hiển thị (chỉ gọi trong server component). Danh sách cho phép giống
// hệt bên catalog (`apps/catalog/src/app/modules/content/utils/post-html.util.ts`), nơi HTML đã được lọc khi ghi;
// đổi một bên thì đổi cả bên kia.
const POST_HTML_TAGS = [
    "p",
    "h2",
    "h3",
    "ul",
    "ol",
    "li",
    "strong",
    "em",
    "u",
    "s",
    "a",
    "img",
    "blockquote",
    "br",
    "hr",
];

const MAX_URL_LENGTH = 1000;

// Địa chỉ http(s) tuyệt đối hoặc đường dẫn trong site bắt đầu bằng một dấu "/" (không nhận "//máy-khác").
const isSafeUrl = (value: string) =>
    value.length <= MAX_URL_LENGTH &&
    (/^https?:\/\/[^\s/]\S*$/i.test(value) || /^\/(?!\/)\S*$/.test(value));

const options: sanitizeHtml.IOptions = {
    allowedTags: POST_HTML_TAGS,
    allowedAttributes: {
        a: ["href", "rel", { name: "target", multiple: false, values: ["_blank"] }],
        img: ["src", "alt"],
    },
    allowedSchemes: ["http", "https"],
    allowedSchemesByTag: {},
    allowedSchemesAppliedToAttributes: ["href", "src"],
    allowProtocolRelative: false,
    disallowedTagsMode: "discard",
    nonTextTags: ["script", "style", "textarea", "option", "noscript", "iframe", "object", "embed", "svg", "math"],
    transformTags: {
        a: (tagName, attribs) => {
            // Giữ thứ tự thuộc tính như đầu vào (giống bên catalog).
            const next: sanitizeHtml.Attributes = {};
            for (const [name, raw] of Object.entries(attribs)) {
                if (name === "href" && isSafeUrl(raw.trim())) next.href = raw.trim();
                else if (name === "target" && raw === "_blank") next.target = "_blank";
                else if (name === "rel") next.rel = raw.trim();
            }
            // Mở tab mới thì trang đích không được điều khiển ngược trang này (window.opener).
            if (next.target === "_blank" && !/\bnoopener\b/i.test(next.rel ?? "")) {
                next.rel = `${next.rel ?? ""} noopener noreferrer`.trim();
            }
            return { tagName, attribs: next };
        },
        img: (tagName, attribs) => {
            const src = (attribs.src ?? "").trim();
            const next: sanitizeHtml.Attributes = {};
            if (isSafeUrl(src)) next.src = src;
            if (attribs.alt !== undefined) next.alt = attribs.alt;
            return { tagName, attribs: next };
        },
    },
    exclusiveFilter: (frame) => frame.tag === "img" && !frame.attribs.src,
};

export const sanitizePostHtml = (html: string): string =>
    sanitizeHtml(html, options).trim();
