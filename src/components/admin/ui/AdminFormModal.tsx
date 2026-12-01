"use client";

import {
    createContext,
    useContext,
    useEffect,
    useId,
    useRef,
    useState,
    type MouseEvent,
    type ReactNode,
} from "react";
import { X } from "lucide-react";
import { useModalDialog } from "../../../hooks/useModalDialog";
import ConfirmDialog from "../ConfirmDialog";

interface AdminFormModalContextValue {
    requestClose: () => void;
    busy: boolean;
}

const AdminFormModalContext = createContext<AdminFormModalContextValue | null>(null);

interface AdminFormModalProps {
    open: boolean;
    title: ReactNode;
    /** Dòng phụ dưới tiêu đề (chữ hoặc chip trạng thái). */
    description?: ReactNode;
    /** Form có thay đổi chưa lưu: đóng (nền, Esc, Hủy, X) thì hỏi "Bỏ thay đổi?" trước. */
    dirty?: boolean;
    /** Đang lưu: không đóng được bằng cách nào (trừ khi form tự gọi `onClose` sau khi lưu xong). */
    busy?: boolean;
    onClose: () => void;
    /** Hiện nút X ở góc tiêu đề. */
    closeButton?: boolean;
    /** Lớp của khung (độ rộng, chiều cao tối đa, bo góc riêng của từng form), VD "max-w-4xl". */
    className?: string;
    children: ReactNode;
}

/**
 * Khung chung của form quản trị dạng hộp thoại (sản phẩm, voucher, flash sale, bài viết, phân quyền): nền mờ, khung
 * cuộn, tiêu đề. Bấm ra nền (nhấn và thả chuột đều trên nền, kéo bôi chữ ra ngoài không tính), Esc, nút X hay "Hủy"
 * (`AdminFormCancelButton`) đều đi qua một chỗ: đang lưu thì bỏ qua, có thay đổi chưa lưu thì hỏi "Bỏ thay đổi?",
 * không thì đóng ngay. Giữ tiêu điểm, khoá cuộn trang, trả tiêu điểm khi đóng qua `useModalDialog`; còn thay đổi chưa
 * lưu mà đóng / tải lại tab thì trình duyệt hỏi lại. Nút lưu / hủy đặt trong `AdminFormFooter` (dính đáy khung).
 */
export default function AdminFormModal({
    open,
    title,
    description,
    dirty = false,
    busy = false,
    onClose,
    closeButton = false,
    className = "max-h-[92vh] max-w-2xl",
    children,
}: AdminFormModalProps) {
    const panelRef = useRef<HTMLDivElement>(null);
    const pressedOnBackdrop = useRef(false);
    const titleId = useId();
    const [confirmDiscard, setConfirmDiscard] = useState(false);

    const requestClose = () => {
        if (busy) return;
        if (dirty) setConfirmDiscard(true);
        else onClose();
    };
    useModalDialog(open, requestClose, panelRef);

    useEffect(() => {
        if (!open) setConfirmDiscard(false);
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

    if (!open) return null;

    // Sự kiện React của hộp con (ảnh phóng to qua portal, hộp xác nhận) vẫn nổi lên đây: chỉ tính khi đích là chính nền.
    const onBackdropMouseDown = (event: MouseEvent<HTMLDivElement>) => {
        pressedOnBackdrop.current = event.target === event.currentTarget;
    };
    const onBackdropMouseUp = (event: MouseEvent<HTMLDivElement>) => {
        const fromBackdrop = pressedOnBackdrop.current;
        pressedOnBackdrop.current = false;
        if (fromBackdrop && event.target === event.currentTarget && event.button === 0) requestClose();
    };

    return (
        <AdminFormModalContext.Provider value={{ requestClose, busy }}>
            <div
                className="fixed inset-0 z-50 flex items-center justify-center bg-[#2B1B24]/35 p-4"
                onMouseDown={onBackdropMouseDown}
                onMouseUp={onBackdropMouseUp}>
                <div
                    ref={panelRef}
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby={titleId}
                    tabIndex={-1}
                    // Có hàng nút dính đáy thì bỏ lề dưới của khung: hàng nút sát mép dưới, nội dung không lộ ra bên dưới nó.
                    className={`w-full overflow-y-auto rounded-3xl border border-[#FFD4E1] bg-white p-6 shadow-[0_25px_60px_rgba(43,27,36,0.22)] outline-none [&:has([data-admin-form-footer])]:pb-0 ${className}`}>
                    <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                            <h3 id={titleId} className="text-2xl font-semibold text-[#2B1B24]">
                                {title}
                            </h3>
                            {description ? <div className="mt-1 text-sm text-[#7A6A70]">{description}</div> : null}
                        </div>
                        {closeButton ? (
                            <button
                                type="button"
                                onClick={requestClose}
                                disabled={busy}
                                aria-label="Đóng"
                                className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-[#7A6A70] outline-none hover:bg-[#FFF7FA] hover:text-[#2B1B24] focus-visible:ring-2 focus-visible:ring-[#F999B7] disabled:opacity-60">
                                <X size={18} aria-hidden="true" />
                            </button>
                        ) : null}
                    </div>
                    {children}
                </div>
                <ConfirmDialog
                    open={confirmDiscard}
                    trapFocus
                    title="Bỏ thay đổi?"
                    description="Các thay đổi chưa lưu sẽ mất."
                    confirmLabel="Bỏ thay đổi"
                    cancelLabel="Tiếp tục sửa"
                    danger
                    onClose={() => setConfirmDiscard(false)}
                    onConfirm={() => {
                        setConfirmDiscard(false);
                        onClose();
                    }}
                />
            </div>
        </AdminFormModalContext.Provider>
    );
}

/**
 * Hàng nút cuối form, dính đáy khung cuộn (luôn thấy "Hủy" / "Lưu" mà không phải cuộn xuống). Phải là phần tử cuối của
 * khung (hoặc của `<form>` là phần tử cuối của khung) và không nằm trong lớp bọc nào có `overflow`.
 * @param message dòng báo lỗi hiện ngay trên hàng nút (VD lỗi máy chủ khi lưu)
 */
export function AdminFormFooter({ children, message }: { children: ReactNode; message?: ReactNode }) {
    return (
        <div data-admin-form-footer className="sticky bottom-0 z-10 -mx-6 mt-2 border-t border-[#FFE3EC] bg-white px-6 py-4">
            {message}
            <div className="flex flex-wrap justify-end gap-3">{children}</div>
        </div>
    );
}

/** Nút "Hủy" của form trong `AdminFormModal`: cùng luật đóng với nền / Esc (hỏi lại khi có thay đổi chưa lưu). */
export function AdminFormCancelButton({
    children = "Hủy",
    className = "rounded-xl border border-[#FFD4E1] px-4 py-2 text-sm font-semibold text-[#2B1B24] disabled:opacity-60",
}: {
    children?: ReactNode;
    className?: string;
}) {
    const context = useContext(AdminFormModalContext);
    return (
        <button
            type="button"
            onClick={() => context?.requestClose()}
            disabled={context?.busy}
            className={className}>
            {children}
        </button>
    );
}
