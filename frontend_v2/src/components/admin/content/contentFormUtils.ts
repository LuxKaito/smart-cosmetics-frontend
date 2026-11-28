"use client";

import { useEffect, useRef } from "react";

// Tiện ích dùng chung cho hai form nội dung (bài viết, banner) ở /admin/content.

/** Địa chỉ http(s) tuyệt đối hoặc đường dẫn trong site bắt đầu bằng một dấu "/"; giống kiểm tra của catalog. */
export const isSafeLink = (value: string) =>
    value.length <= 1000 &&
    (/^https?:\/\/[^\s/]\S*$/i.test(value) || /^\/(?!\/)\S*$/.test(value));

const SLUG_MAX_LENGTH = 280;

/** Tiêu đề -> slug: bỏ dấu tiếng Việt (cả đ/Đ), chữ thường, nối bằng dấu gạch ngang. */
export const toPostSlug = (title: string) =>
    title
        .replace(/[đĐ]/g, "d")
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, SLUG_MAX_LENGTH)
        .replace(/-+$/g, "");

const escapeHtml = (value: string) =>
    value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");

/** Văn bản thuần của bài TEXT cũ -> HTML để nạp vào trình soạn: mỗi dòng không rỗng là một đoạn. */
export const plainTextToHtml = (value: string) =>
    value
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => `<p>${escapeHtml(line)}</p>`)
        .join("");

/** HTML không có chữ và không có ảnh (ví dụ "<p></p>" của trình soạn trống) coi như chưa có nội dung. */
export const isBlankHtml = (html: string) =>
    !/<img\s/i.test(html) &&
    !html
        .replace(/<[^>]*>/g, "")
        .replace(/&nbsp;|&#160;|\xa0/gi, " ")
        .trim();

/**
 * Hành vi của hộp thoại form: Esc gọi `onRequestClose`, khoá cuộn trang phía sau khi đang mở, và hỏi lại khi
 * đóng/tải lại tab mà form còn thay đổi chưa lưu (`dirty`).
 */
export function useDialogBehavior(
    open: boolean,
    onRequestClose: () => void,
    dirty = false,
) {
    const closeRef = useRef(onRequestClose);
    closeRef.current = onRequestClose;

    useEffect(() => {
        if (!open) return;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        const handleKey = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                event.preventDefault();
                closeRef.current();
            }
        };
        document.addEventListener("keydown", handleKey);
        return () => {
            document.body.style.overflow = previousOverflow;
            document.removeEventListener("keydown", handleKey);
        };
    }, [open]);

    useEffect(() => {
        if (!open || !dirty) return;
        const warn = (event: BeforeUnloadEvent) => {
            event.preventDefault();
            event.returnValue = "";
        };
        window.addEventListener("beforeunload", warn);
        return () => window.removeEventListener("beforeunload", warn);
    }, [open, dirty]);
}
