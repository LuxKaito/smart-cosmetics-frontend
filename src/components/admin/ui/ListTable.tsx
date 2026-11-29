"use client";

import type { ReactNode } from "react";

// Khung bảng dùng chung của các trang danh sách quản trị. Từ 1024px bảng vừa khung (`table-fixed`, cột theo tỷ lệ,
// thông tin phụ thành dòng phụ), không cuộn ngang; hẹp hơn thì khung cuộn ngang với bề rộng tối thiểu `minWidth`.
// Khung luôn `overflow-x-auto`: bảng vừa khung thì không hiện thanh cuộn, lỡ tràn thì cuộn được chứ không bị cắt mất cột.

export const TH = "px-3 py-3 font-semibold";
export const TD = "px-3 py-3 align-middle";
export const ROW = "transition-colors hover:bg-[#FFF9FB]";
/** Dòng chính đậm và dòng phụ nhạt trong một ô (cắt bằng dấu … khi dài, `title` giữ đủ chữ). */
export const CELL_MAIN = "block truncate font-semibold text-[#2B1B24]";
export const CELL_SUB = "block truncate text-xs text-[#6B5A62]";

interface ListTableProps {
    id?: string;
    /** Nhãn của bảng cho trình đọc màn hình. */
    label: string;
    /** `<col>` theo thứ tự cột; bề rộng % cho cột co giãn, px cho cột thao tác. */
    columns: Array<string | number>;
    head: ReactNode;
    children: ReactNode;
    /** Bề rộng tối thiểu (px) dưới 1024px, khi khung cuộn ngang. */
    minWidth?: number;
    busy?: boolean;
    footer?: ReactNode;
}

export default function ListTable({ id, label, columns, head, children, minWidth = 760, busy = false, footer }: ListTableProps) {
    return (
        <section
            id={id}
            aria-label={label}
            aria-busy={busy}
            className="overflow-hidden rounded-2xl border border-[#F3E3EA] bg-white shadow-[0_8px_24px_rgba(43,27,36,0.04)]">
            <div className="overflow-x-auto">
                <table className="w-full table-fixed text-left text-sm lg:!min-w-0" style={{ minWidth }}>
                    <colgroup>
                        {columns.map((width, index) => (
                            <col key={index} style={{ width: typeof width === "number" ? `${width}px` : width }} />
                        ))}
                    </colgroup>
                    <thead className="bg-[#FFF7FA] text-xs uppercase tracking-wide text-[#6B5A62]">{head}</thead>
                    <tbody className="divide-y divide-[#F5E5EC]">{children}</tbody>
                </table>
            </div>
            {footer}
        </section>
    );
}

/** Dòng báo trạng thái chiếm cả bảng (đang tải, rỗng, lỗi). */
export function TableMessageRow({ colSpan, children }: { colSpan: number; children: ReactNode }) {
    return (
        <tr>
            <td colSpan={colSpan} className="px-4 py-12 text-center text-sm text-[#6B5A62]">
                {children}
            </td>
        </tr>
    );
}

/** Báo lỗi tải danh sách phía trên bảng. */
export function ListError({ children }: { children: ReactNode }) {
    return (
        <p role="alert" className="rounded-2xl border border-[#FECDD3] bg-white p-4 text-sm text-[#BE123C]">
            {children}
        </p>
    );
}
