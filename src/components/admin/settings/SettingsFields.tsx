"use client";

import { useId, useState, type KeyboardEvent, type ReactNode } from "react";
import { X } from "lucide-react";
import type { LucideIcon } from "lucide-react";

// Thành phần nhỏ dùng chung của trang Cài đặt: khối nhóm, ô có nhãn / gợi ý / lỗi, công tắc, ô nhập dạng thẻ.

export function Section({
    icon: Icon,
    title,
    description,
    action,
    children,
    columns = true,
}: {
    icon: LucideIcon;
    title: string;
    description: string;
    action?: ReactNode;
    children: ReactNode;
    /** false: nội dung xếp một cột (danh sách), không chia lưới 2 cột. */
    columns?: boolean;
}) {
    return (
        <section className="rounded-[20px] border border-[#FFE3EC] bg-white p-5 shadow-[0_16px_38px_rgba(43,27,36,0.04)] md:p-6">
            <div className="flex flex-wrap items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF0F5] text-[#F999B7]">
                    <Icon size={20} aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                    <h2 className="text-lg font-bold text-[#2B1B24]">{title}</h2>
                    <p className="mt-1 text-sm text-[#7A6A70]">{description}</p>
                </div>
                {action ? <div className="shrink-0">{action}</div> : null}
            </div>
            <div className={`mt-5 ${columns ? "grid gap-4 md:grid-cols-2" : "space-y-3"}`}>{children}</div>
        </section>
    );
}

export function Field({
    label,
    hint,
    error,
    wide,
    children,
}: {
    label: string;
    hint?: ReactNode;
    error?: string;
    wide?: boolean;
    children: ReactNode;
}) {
    return (
        <label className={`block min-w-0 ${wide ? "md:col-span-2" : ""}`}>
            <span className="mb-1 block text-sm font-semibold text-[#2B1B24]">{label}</span>
            {children}
            <FieldMessage error={error} hint={hint} />
        </label>
    );
}

export function FieldMessage({ error, hint }: { error?: string; hint?: ReactNode }) {
    if (error) {
        return (
            <span role="alert" className="mt-1 block text-xs text-[#c25879]">
                {error}
            </span>
        );
    }
    return hint ? <span className="mt-1 block text-xs text-[#7A6A70]">{hint}</span> : null;
}

/** Công tắc bật / tắt (role="switch"). */
export function Switch({
    checked,
    onChange,
    label,
    description,
    disabled,
}: {
    checked: boolean;
    onChange: (checked: boolean) => void;
    label: string;
    description?: string;
    disabled?: boolean;
}) {
    const labelId = useId();
    return (
        <div className="flex items-start gap-3">
            <button
                type="button"
                role="switch"
                aria-checked={checked}
                aria-labelledby={labelId}
                disabled={disabled}
                onClick={() => onChange(!checked)}
                className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#F999B7] focus-visible:ring-offset-2 disabled:opacity-50 ${
                    checked ? "bg-[#F06C98]" : "bg-[#E6DDE1]"
                }`}>
                <span
                    aria-hidden="true"
                    className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-[left] motion-reduce:transition-none ${
                        checked ? "left-[22px]" : "left-0.5"
                    }`}
                />
            </button>
            <span className="min-w-0">
                <span id={labelId} className="block text-sm font-semibold text-[#2B1B24]">
                    {label}
                </span>
                {description ? <span className="block text-xs text-[#7A6A70]">{description}</span> : null}
            </span>
        </div>
    );
}

/** Ô nhập dạng thẻ: Enter hoặc dấu phẩy để thêm, Backspace ở ô trống để xoá thẻ cuối. */
export function TagInput({
    value,
    onChange,
    max,
    maxLength,
    placeholder,
    invalid,
    label,
}: {
    value: string[];
    onChange: (next: string[]) => void;
    max: number;
    maxLength: number;
    placeholder?: string;
    invalid?: boolean;
    label: string;
}) {
    const [draft, setDraft] = useState("");
    const add = () => {
        const text = draft.trim().slice(0, maxLength);
        if (!text) return;
        const exists = value.some((item) => item.toLowerCase() === text.toLowerCase());
        if (!exists && value.length < max) onChange([...value, text]);
        setDraft("");
    };
    const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === "Enter" || event.key === ",") {
            event.preventDefault();
            add();
        } else if (event.key === "Backspace" && !draft && value.length) {
            onChange(value.slice(0, -1));
        }
    };
    return (
        <div
            className={`flex min-h-12 flex-wrap items-center gap-1.5 rounded-[14px] border bg-white px-2 py-1.5 focus-within:border-[#F999B7] focus-within:shadow-[0_0_0_4px_rgba(249,153,183,0.14)] ${
                invalid ? "border-[#E7A2B8]" : "border-[#f1e7ec]"
            }`}>
            {value.map((item, index) => (
                <span
                    key={`${item}-${index}`}
                    className="inline-flex items-center gap-1 rounded-full bg-[#FFF0F5] py-1 pl-3 pr-1 text-sm font-semibold text-[#B8325F]">
                    {item}
                    <button
                        type="button"
                        onClick={() => onChange(value.filter((_, position) => position !== index))}
                        aria-label={`Xoá ${item}`}
                        className="grid h-5 w-5 place-items-center rounded-full outline-none hover:bg-white focus-visible:ring-2 focus-visible:ring-[#F999B7]">
                        <X size={12} aria-hidden="true" />
                    </button>
                </span>
            ))}
            {value.length < max ? (
                <input
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    onKeyDown={onKeyDown}
                    onBlur={add}
                    maxLength={maxLength}
                    aria-label={label}
                    placeholder={value.length ? "Thêm…" : placeholder}
                    className="h-8 min-w-[120px] flex-1 border-0 bg-transparent px-1 text-sm text-[#2B1B24] outline-none placeholder:text-[#a99ba2]"
                />
            ) : null}
        </div>
    );
}

/** Nút nhỏ lên / xuống / xoá của một dòng trong danh sách. */
export function RowButton({
    label,
    onClick,
    disabled,
    danger,
    children,
}: {
    label: string;
    onClick: () => void;
    disabled?: boolean;
    danger?: boolean;
    children: ReactNode;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            disabled={disabled}
            aria-label={label}
            title={label}
            className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg border outline-none focus-visible:ring-2 focus-visible:ring-[#F999B7] disabled:opacity-30 ${
                danger
                    ? "border-[#FFD4E1] text-[#BE123C] hover:bg-[#FFF1F2]"
                    : "border-[#EADDE2] text-[#574650] hover:bg-[#FFF7FA]"
            }`}>
            {children}
        </button>
    );
}

export function AddButton({ onClick, disabled, children }: { onClick: () => void; disabled?: boolean; children: ReactNode }) {
    return (
        <button
            type="button"
            onClick={onClick}
            disabled={disabled}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-dashed border-[#F999B7] bg-[#FFF7FA] px-4 text-sm font-semibold text-[#D84478] outline-none hover:bg-[#FFF0F5] focus-visible:ring-2 focus-visible:ring-[#F999B7] disabled:opacity-40">
            {children}
        </button>
    );
}
