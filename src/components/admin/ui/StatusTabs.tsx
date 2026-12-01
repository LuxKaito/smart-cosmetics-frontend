"use client";

import { useRef, type KeyboardEvent, type ReactNode } from "react";

export interface StatusTabItem<T extends string> {
    value: T;
    label: string;
    /** Số đếm trên tab; `undefined` = chưa có số (đang tải / API không trả), không hiện huy hiệu. */
    count?: number;
    /** Tab cần chú ý (vd còn việc phải xử lý): huy hiệu tô hổ phách khi số > 0. */
    attention?: boolean;
}

interface StatusTabsProps<T extends string> {
    tabs: StatusTabItem<T>[];
    value: T;
    onChange: (value: T) => void;
    /** Tên của hàng tab cho trình đọc màn hình, vd "Lọc đơn theo trạng thái". */
    label: string;
    /** `id` của bảng mà hàng tab điều khiển. */
    controls?: string;
    /** Nút hành động chính của trang ("Thêm sản phẩm"…), sát phải hàng tab, ngay trên thanh lọc. */
    actions?: ReactNode;
}

/**
 * Hàng tab trạng thái có số đếm (theo CN1N): một cách lọc duy nhất cho trạng thái chính của danh sách, không lặp lại
 * bằng ô chọn "Tất cả trạng thái". Phím ← → Home End chuyển tab (roving tabindex), tab đang chọn gạch chân hồng đậm.
 * Màn hẹp thì hàng tab cuộn ngang. Nút hành động chính (`actions`) đứng sát phải cùng hàng, không chung hàng với các ô
 * lọc nên không bị đẩy xuống dòng khi thanh lọc chật.
 */
export default function StatusTabs<T extends string>({ tabs, value, onChange, label, controls, actions }: StatusTabsProps<T>) {
    const refs = useRef<Array<HTMLButtonElement | null>>([]);

    const move = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
        const last = tabs.length - 1;
        const target =
            event.key === "ArrowRight"
                ? index === last ? 0 : index + 1
                : event.key === "ArrowLeft"
                  ? index === 0 ? last : index - 1
                  : event.key === "Home"
                    ? 0
                    : event.key === "End"
                      ? last
                      : -1;
        if (target < 0) return;
        event.preventDefault();
        refs.current[target]?.focus();
        onChange(tabs[target].value);
    };

    return (
        <div className="flex items-end gap-3 border-b border-[#F3DCE4]">
            <div
                role="tablist"
                aria-label={label}
                className="flex min-w-0 flex-1 gap-5 overflow-x-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {tabs.map((tab, index) => {
                    const active = tab.value === value;
                    const highlight = tab.attention && (tab.count ?? 0) > 0;
                    return (
                        <button
                            key={tab.value || "all"}
                            ref={(node) => {
                                refs.current[index] = node;
                            }}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            aria-controls={controls}
                            tabIndex={active ? 0 : -1}
                            onClick={() => onChange(tab.value)}
                            onKeyDown={(event) => move(event, index)}
                            className={`relative flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-t-md py-3 text-sm font-semibold outline-none transition-colors after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:rounded-full focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#F06C98] ${
                                active ? "text-[#B14063] after:bg-[#D6336C]" : "text-[#6B5A62] after:bg-transparent hover:text-[#2B1B24]"
                            }`}>
                            {tab.label}
                            {tab.count !== undefined ? (
                                <span
                                    className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-bold tabular-nums ${
                                        highlight
                                            ? "bg-amber-100 text-amber-800"
                                            : active
                                              ? "bg-[#FFE4EE] text-[#B14063]"
                                              : "bg-[#F4ECEF] text-[#6B5A62]"
                                    }`}>
                                    {tab.count.toLocaleString("vi-VN")}
                                </span>
                            ) : null}
                        </button>
                    );
                })}
            </div>
            {actions ? <div className="flex shrink-0 items-center gap-2 pb-2">{actions}</div> : null}
        </div>
    );
}
