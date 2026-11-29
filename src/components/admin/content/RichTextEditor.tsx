"use client";

import { useRef, useState, type ReactNode } from "react";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import {
    Bold,
    Heading2,
    Heading3,
    ImagePlus,
    Italic,
    Link2,
    List,
    ListOrdered,
    Loader2,
    Minus,
    Quote,
    Redo2,
    Strikethrough,
    Underline,
    Undo2,
    Unlink,
} from "lucide-react";
import { ACCEPTED_IMAGE_TYPES, uploadImage } from "../../../services/mediaService";
import { isSafeLink } from "./contentFormUtils";

// Trình soạn bài viết (Tiptap 3). Chỉ bật những định dạng mà catalog giữ lại khi lọc HTML (p, h2, h3, danh sách,
// trích dẫn, đậm, nghiêng, gạch chân, gạch ngang, liên kết, ảnh, đường kẻ): thứ gì soạn được ở đây cũng hiện được
// trên trang. Nội dung ban đầu chỉ đọc lúc tạo trình soạn; muốn nạp bài khác thì đổi `key` của component.

interface RichTextEditorProps {
    initialHtml: string;
    onChange: (html: string) => void;
    disabled?: boolean;
    invalid?: boolean;
    labelledBy?: string;
}

// Kiểu chữ trong vùng soạn, gần với trang chi tiết bài viết.
const editorClass = [
    "min-h-[320px] max-h-[60vh] overflow-y-auto px-4 py-3 text-[15px] leading-7 text-[#2B1B24] outline-none",
    "[&_p]:my-2 [&_h2]:mb-2 [&_h2]:mt-5 [&_h2]:text-xl [&_h2]:font-bold [&_h3]:mb-2 [&_h3]:mt-4 [&_h3]:text-lg [&_h3]:font-bold",
    "[&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li_p]:my-0",
    "[&_a]:text-[#B14063] [&_a]:underline",
    "[&_blockquote]:border-l-4 [&_blockquote]:border-[#F999B7] [&_blockquote]:bg-[#FFF7FA] [&_blockquote]:px-4 [&_blockquote]:italic",
    "[&_img]:my-3 [&_img]:max-h-80 [&_img]:rounded-xl [&_img.ProseMirror-selectednode]:ring-2 [&_img.ProseMirror-selectednode]:ring-[#F999B7]",
    "[&_hr]:my-4 [&_hr]:border-[#F4DEE6]",
].join(" ");

export default function RichTextEditor({
    initialHtml,
    onChange,
    disabled = false,
    invalid = false,
    labelledBy,
}: RichTextEditorProps) {
    const fileRef = useRef<HTMLInputElement | null>(null);
    const [uploading, setUploading] = useState(false);
    const [uploadError, setUploadError] = useState("");
    const [linkOpen, setLinkOpen] = useState(false);
    const [linkValue, setLinkValue] = useState("");
    const [linkError, setLinkError] = useState("");

    const editor = useEditor({
        // Next render trên server trước: để Tiptap dựng trình soạn sau khi vào trình duyệt, tránh lệch hydrate.
        immediatelyRender: false,
        editable: !disabled,
        extensions: [
            StarterKit.configure({
                heading: { levels: [2, 3] },
                code: false,
                codeBlock: false,
                // Link cấu hình riêng ở dưới để chặn địa chỉ ngoài http(s) và "/".
                link: false,
            }),
            Link.configure({
                openOnClick: false,
                autolink: true,
                defaultProtocol: "https",
                isAllowedUri: (url) => isSafeLink(url),
            }),
            Image.configure({ inline: false, allowBase64: false }),
        ],
        content: initialHtml,
        editorProps: {
            attributes: {
                class: editorClass,
                role: "textbox",
                "aria-multiline": "true",
                ...(labelledBy ? { "aria-labelledby": labelledBy } : {}),
            },
        },
        onUpdate: ({ editor: current }) => onChange(current.getHTML()),
    });

    const state = useEditorState({
        editor,
        selector: ({ editor: current }) =>
            current
                ? {
                      bold: current.isActive("bold"),
                      italic: current.isActive("italic"),
                      underline: current.isActive("underline"),
                      strike: current.isActive("strike"),
                      h2: current.isActive("heading", { level: 2 }),
                      h3: current.isActive("heading", { level: 3 }),
                      bullet: current.isActive("bulletList"),
                      ordered: current.isActive("orderedList"),
                      quote: current.isActive("blockquote"),
                      link: current.isActive("link"),
                      canUndo: current.can().undo(),
                      canRedo: current.can().redo(),
                  }
                : null,
    });

    const run = (action: (editor: Editor) => void) => {
        if (editor && !disabled) action(editor);
    };

    const openLink = () => {
        if (!editor) return;
        setLinkError("");
        setLinkValue(String(editor.getAttributes("link").href ?? ""));
        setLinkOpen(true);
    };

    const applyLink = () => {
        if (!editor) return;
        const href = linkValue.trim();
        if (!href) {
            editor.chain().focus().extendMarkRange("link").unsetLink().run();
            setLinkOpen(false);
            return;
        }
        if (!isSafeLink(href)) {
            setLinkError("Liên kết phải bắt đầu bằng http://, https:// hoặc /");
            return;
        }
        if (editor.state.selection.empty && !editor.isActive("link")) {
            // Chưa chọn chữ nào: chèn chính địa chỉ làm chữ của liên kết.
            editor
                .chain()
                .focus()
                .insertContent({ type: "text", text: href, marks: [{ type: "link", attrs: { href } }] })
                .run();
        } else {
            editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
        }
        setLinkOpen(false);
    };

    const insertImage = async (file?: File) => {
        if (!file || !editor) return;
        setUploadError("");
        setUploading(true);
        try {
            const media = await uploadImage(file, "content");
            editor.chain().focus().setImage({ src: media.url, alt: "" }).run();
        } catch (error) {
            setUploadError(
                error instanceof Error ? error.message : "Không tải được ảnh lên.",
            );
        } finally {
            setUploading(false);
            if (fileRef.current) fileRef.current.value = "";
        }
    };

    const busy = disabled || !editor;

    return (
        <div
            className={`overflow-hidden rounded-2xl border bg-white ${
                invalid ? "border-[#E11D48]" : "border-[#FFD4E1] focus-within:border-[#F999B7]"
            }`}>
            <div
                className="flex flex-wrap items-center gap-1 border-b border-[#FFE3EC] bg-[#FFF7FA] px-2 py-1.5"
                role="toolbar"
                aria-label="Định dạng nội dung">
                <ToolButton label="Đậm" active={state?.bold} disabled={busy} onClick={() => run((e) => e.chain().focus().toggleBold().run())}>
                    <Bold size={16} />
                </ToolButton>
                <ToolButton label="Nghiêng" active={state?.italic} disabled={busy} onClick={() => run((e) => e.chain().focus().toggleItalic().run())}>
                    <Italic size={16} />
                </ToolButton>
                <ToolButton label="Gạch chân" active={state?.underline} disabled={busy} onClick={() => run((e) => e.chain().focus().toggleUnderline().run())}>
                    <Underline size={16} />
                </ToolButton>
                <ToolButton label="Gạch ngang" active={state?.strike} disabled={busy} onClick={() => run((e) => e.chain().focus().toggleStrike().run())}>
                    <Strikethrough size={16} />
                </ToolButton>
                <Divider />
                <ToolButton label="Tiêu đề lớn (H2)" active={state?.h2} disabled={busy} onClick={() => run((e) => e.chain().focus().toggleHeading({ level: 2 }).run())}>
                    <Heading2 size={16} />
                </ToolButton>
                <ToolButton label="Tiêu đề nhỏ (H3)" active={state?.h3} disabled={busy} onClick={() => run((e) => e.chain().focus().toggleHeading({ level: 3 }).run())}>
                    <Heading3 size={16} />
                </ToolButton>
                <ToolButton label="Danh sách chấm" active={state?.bullet} disabled={busy} onClick={() => run((e) => e.chain().focus().toggleBulletList().run())}>
                    <List size={16} />
                </ToolButton>
                <ToolButton label="Danh sách số" active={state?.ordered} disabled={busy} onClick={() => run((e) => e.chain().focus().toggleOrderedList().run())}>
                    <ListOrdered size={16} />
                </ToolButton>
                <ToolButton label="Trích dẫn" active={state?.quote} disabled={busy} onClick={() => run((e) => e.chain().focus().toggleBlockquote().run())}>
                    <Quote size={16} />
                </ToolButton>
                <ToolButton label="Đường kẻ ngang" disabled={busy} onClick={() => run((e) => e.chain().focus().setHorizontalRule().run())}>
                    <Minus size={16} />
                </ToolButton>
                <Divider />
                <ToolButton label="Chèn liên kết" active={state?.link} disabled={busy} onClick={openLink}>
                    <Link2 size={16} />
                </ToolButton>
                <ToolButton label="Bỏ liên kết" disabled={busy || !state?.link} onClick={() => run((e) => e.chain().focus().extendMarkRange("link").unsetLink().run())}>
                    <Unlink size={16} />
                </ToolButton>
                <ToolButton label="Chèn ảnh" disabled={busy || uploading} onClick={() => fileRef.current?.click()}>
                    {uploading ? <Loader2 size={16} className="animate-spin" /> : <ImagePlus size={16} />}
                </ToolButton>
                <Divider />
                <ToolButton label="Hoàn tác" disabled={busy || !state?.canUndo} onClick={() => run((e) => e.chain().focus().undo().run())}>
                    <Undo2 size={16} />
                </ToolButton>
                <ToolButton label="Làm lại" disabled={busy || !state?.canRedo} onClick={() => run((e) => e.chain().focus().redo().run())}>
                    <Redo2 size={16} />
                </ToolButton>
                <input
                    ref={fileRef}
                    type="file"
                    accept={ACCEPTED_IMAGE_TYPES.join(",")}
                    className="hidden"
                    onChange={(event) => void insertImage(event.target.files?.[0])}
                />
            </div>

            {linkOpen ? (
                <div className="flex flex-wrap items-center gap-2 border-b border-[#FFE3EC] bg-white px-3 py-2">
                    <input
                        autoFocus
                        value={linkValue}
                        onChange={(event) => setLinkValue(event.target.value)}
                        onKeyDown={(event) => {
                            if (event.key === "Enter") {
                                event.preventDefault();
                                applyLink();
                            }
                            if (event.key === "Escape") {
                                // Esc chỉ đóng ô liên kết, không đóng cả form.
                                event.preventDefault();
                                event.stopPropagation();
                                event.nativeEvent.stopImmediatePropagation();
                                setLinkOpen(false);
                            }
                        }}
                        className="h-9 min-w-[240px] flex-1 rounded-xl border border-[#FFD4E1] bg-[#FFF7FA] px-3 text-sm outline-none focus:border-[#F999B7]"
                        placeholder="https://... hoặc /collections/all"
                        aria-label="Địa chỉ liên kết"
                    />
                    <button type="button" onClick={applyLink} className="h-9 rounded-xl bg-[#F999B7] px-3 text-sm font-semibold text-white">
                        Áp dụng
                    </button>
                    <button type="button" onClick={() => setLinkOpen(false)} className="h-9 rounded-xl border border-[#FFD4E1] px-3 text-sm font-semibold text-[#2B1B24]">
                        Đóng
                    </button>
                    {linkError ? <p className="w-full text-xs text-[#c25879]">{linkError}</p> : null}
                </div>
            ) : null}

            {editor ? (
                <EditorContent editor={editor} />
            ) : (
                <div className="flex min-h-[320px] items-center justify-center text-sm text-[#7A6A70]">
                    Đang mở trình soạn...
                </div>
            )}
            {uploadError ? (
                <p className="border-t border-[#FFE3EC] px-4 py-2 text-xs text-[#c25879]">{uploadError}</p>
            ) : null}
        </div>
    );
}

function ToolButton({
    label,
    active = false,
    disabled = false,
    onClick,
    children,
}: {
    label: string;
    active?: boolean;
    disabled?: boolean;
    onClick: () => void;
    children: ReactNode;
}) {
    return (
        <button
            type="button"
            title={label}
            aria-label={label}
            aria-pressed={active}
            disabled={disabled}
            // Giữ vùng chọn của trình soạn khi bấm nút.
            onMouseDown={(event) => event.preventDefault()}
            onClick={onClick}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition disabled:cursor-not-allowed disabled:opacity-40 ${
                active ? "bg-[#F999B7] text-white" : "text-[#5A4850] hover:bg-white"
            }`}>
            {children}
        </button>
    );
}

function Divider() {
    return <span className="mx-1 h-5 w-px bg-[#FFD4E1]" aria-hidden="true" />;
}
