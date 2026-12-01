"use client";

import {
    useCallback,
    useEffect,
    useId,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
    type ChangeEvent,
    type KeyboardEvent,
    type MouseEvent,
    type Ref,
} from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Plus } from "lucide-react";
import { filterOptions, sameOptionText } from "./optionFilter";

/** Một lựa chọn: chuỗi (giá trị = nhãn) hoặc `{ value, label }` (VD slug danh mục + tên hiển thị). */
export type SearchableOption = string | { value: string; label: string };

interface SearchableSelectBaseProps {
    value: string;
    onChange: (value: string) => void;
    options: readonly SearchableOption[];
    id?: string;
    name?: string;
    placeholder?: string;
    disabled?: boolean;
    /** Tên cho trình đọc màn hình khi ô không nằm trong `<label>` (VD ô lọc trên thanh công cụ). */
    "aria-label"?: string;
    /** Tên của danh sách thả xuống; mặc định lấy `aria-label`. */
    listLabel?: string;
    /** Lớp của khung bọc (độ rộng). */
    className?: string;
    /** Thay toàn bộ lớp mặc định của ô nhập (VD `inputClass` của form); phần chừa chỗ cho mũi tên tự thêm. */
    inputClassName?: string;
    inputRef?: Ref<HTMLInputElement>;
    onBlur?: () => void;
}

interface SelectModeProps extends SearchableSelectBaseProps {
    /** Chỉ chọn trong danh sách (ô lọc): gõ để lọc, rời ô / Esc thì trả lại nhãn đang chọn. */
    mode?: "select";
    /** Dòng đầu mang giá trị "" (VD "Mọi thương hiệu"); bỏ trống thì không có dòng này. */
    emptyLabel?: string;
}

interface FreeModeProps extends SearchableSelectBaseProps {
    /** Ô chữ tự do (form): chọn gợi ý có sẵn hoặc giữ nguyên chữ đang gõ làm giá trị mới. */
    mode: "free";
    /** Đuôi của dòng tạo mới: `Dùng "…" làm {newItemLabel}`, VD "thương hiệu mới". */
    newItemLabel: string;
}

export type SearchableSelectProps = SelectModeProps | FreeModeProps;

type Item = { kind: "option" | "empty" | "create"; value: string; label: string };

const ROW_HEIGHT = 36;
const LIST_PADDING = 4;
const MAX_LIST_HEIGHT = 320;
// Dưới ô còn ít hơn chừng này (và trên ô rộng hơn) thì mới lật danh sách lên trên.
const MIN_ROOM_BELOW = 160;
const GAP = 4;
const VIEWPORT_MARGIN = 8;
const MIN_LIST_WIDTH = 256;
const OVERSCAN = 6;

interface Placement {
    left: number;
    width: number;
    top?: number;
    bottom?: number;
    maxHeight: number;
}

const toOption = (option: SearchableOption) =>
    typeof option === "string" ? { value: option, label: option } : option;

const TOOLBAR_INPUT =
    "h-10 w-full rounded-lg border pl-2.5 text-sm text-[#2B1B24] outline-none transition-colors placeholder:text-[#8C7A82] hover:border-[#F3C6D6] focus-visible:border-[#F06C98] focus-visible:ring-2 focus-visible:ring-[#F06C98]/40 disabled:cursor-not-allowed disabled:opacity-60";

/**
 * Ô chọn có tìm kiếm cho danh sách dài (thương hiệu, danh mục), theo mẫu combobox của WAI-ARIA: ô nhập role=combobox,
 * danh sách role=listbox gắn qua `aria-activedescendant` (tiêu điểm luôn ở ô nhập). Phím ↑ ↓ Home End để đi, Enter để
 * chọn, Esc chỉ đóng danh sách (không đóng hộp thoại chứa nó), Tab rời ô. Gõ để lọc, không phân biệt hoa thường / dấu
 * ("duong am" khớp "Dưỡng ẩm"). Danh sách vẽ qua portal vào `body` (không bị khung cuộn của hộp thoại hay thanh công cụ
 * cắt), luôn mở xuống dưới, chỉ lật lên khi dưới ô thật sự không đủ chỗ; cao tối đa 320px, chỉ dựng các dòng đang thấy
 * nên vài nghìn lựa chọn vẫn nhẹ.
 *
 * - `mode="select"` (mặc định, ô lọc): `value` là một giá trị trong danh sách hoặc "" (`emptyLabel`); `onChange` chỉ gọi
 *   khi chọn giá trị khác giá trị đang có. Giá trị không có trong danh sách (VD trên URL, danh sách chưa tải) vẫn hiện
 *   đúng. Không truyền `inputClassName` thì dùng kiểu ô lọc của `ListToolbar`, viền hồng khi đang lọc.
 * - `mode="free"` (form): `value` là chữ trong ô, `onChange` gọi theo từng phím như ô nhập thường; gõ tên chưa có thì
 *   cuối danh sách có dòng `Dùng "…" làm {newItemLabel}`. Danh sách đóng thì Enter giữ hành vi gốc (gửi form).
 */
export default function SearchableSelect(props: SearchableSelectProps) {
    const {
        value,
        onChange,
        options,
        id,
        name,
        placeholder,
        disabled,
        listLabel,
        className = "",
        inputClassName,
        inputRef,
        onBlur,
    } = props;
    const ariaLabel = props["aria-label"];
    const free = props.mode === "free";
    const emptyLabel = props.mode === "free" ? undefined : props.emptyLabel;
    const newItemLabel = props.mode === "free" ? props.newItemLabel : "";

    const listId = useId();
    const ownInputRef = useRef<HTMLInputElement | null>(null);
    const listRef = useRef<HTMLDivElement | null>(null);
    const [open, setOpen] = useState(false);
    // Chữ dùng để lọc: "" = cả danh sách (mở bằng chuột / phím ↓); chỉ đổi khi gõ.
    const [query, setQuery] = useState("");
    const [activeIndex, setActiveIndex] = useState(-1);
    const [placement, setPlacement] = useState<Placement | null>(null);
    const [scrollTop, setScrollTop] = useState(0);

    const allOptions = useMemo(() => options.map(toOption), [options]);
    const selectedLabel = useMemo(() => {
        if (!value) return emptyLabel ?? "";
        return allOptions.find((option) => option.value === value)?.label ?? value;
    }, [allOptions, value, emptyLabel]);

    const items = useMemo<Item[]>(() => {
        const base = allOptions.slice();
        // Giá trị đang chọn không có trong danh sách (ô lọc): vẫn là một dòng để thấy và chọn lại được.
        if (!free && value && !base.some((option) => option.value === value)) base.unshift({ value, label: value });
        const matched = filterOptions(base, query, (option) => option.label).map<Item>((option) => ({
            kind: "option",
            ...option,
        }));
        if (!free) {
            return emptyLabel !== undefined && !query.trim()
                ? [{ kind: "empty", value: "", label: emptyLabel }, ...matched]
                : matched;
        }
        const typed = value.trim();
        if (query.trim() && typed && !allOptions.some((option) => sameOptionText(option.label, typed))) {
            matched.push({ kind: "create", value: typed, label: `Dùng "${typed}" làm ${newItemLabel}` });
        }
        return matched;
    }, [allOptions, query, free, value, emptyLabel, newItemLabel]);

    const active = activeIndex < items.length ? activeIndex : -1;
    const indexOfValue = useCallback(
        (list: Item[]) => list.findIndex((item) => item.kind !== "create" && (free ? sameOptionText(item.value, value) : item.value === value)),
        [free, value],
    );

    const setInputRef = useCallback(
        (element: HTMLInputElement | null) => {
            ownInputRef.current = element;
            if (typeof inputRef === "function") inputRef(element);
            else if (inputRef) inputRef.current = element;
        },
        [inputRef],
    );

    const close = () => {
        setOpen(false);
        setQuery("");
        setActiveIndex(-1);
    };

    /** Mở cả danh sách (chưa lọc), đứng ở giá trị đang chọn; `highlight` = phím ↓ ↑ thì luôn có một dòng sáng. */
    const openList = (highlight: "first" | "last" | "none") => {
        if (disabled) return;
        const full = free
            ? allOptions.map<Item>((option) => ({ kind: "option", ...option }))
            : (emptyLabel !== undefined ? [{ kind: "empty", value: "", label: emptyLabel } as Item] : []).concat(
                  allOptions.map<Item>((option) => ({ kind: "option", ...option })),
              );
        const current = indexOfValue(full);
        setQuery("");
        setOpen(true);
        if (current >= 0) setActiveIndex(current);
        else if (highlight === "none" || !full.length) setActiveIndex(-1);
        else setActiveIndex(highlight === "first" ? 0 : full.length - 1);
    };

    const choose = (item: Item) => {
        if (item.value !== value) onChange(item.value);
        close();
    };

    const onInputChange = (event: ChangeEvent<HTMLInputElement>) => {
        const text = event.target.value;
        if (free) onChange(text);
        setQuery(text);
        setOpen(true);
        // Ô lọc: dòng khớp đầu tiên sáng sẵn (gõ "3ce" rồi Enter là chọn). Ô tự do: không, Enter giữ đúng chữ đã gõ.
        setActiveIndex(free || !text.trim() ? -1 : 0);
        setScrollTop(0);
        if (listRef.current) listRef.current.scrollTop = 0;
    };

    const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        const last = items.length - 1;
        switch (event.key) {
            case "ArrowDown":
                event.preventDefault();
                if (!open) openList("first");
                else if (items.length) setActiveIndex(Math.min(last, active + 1));
                break;
            case "ArrowUp":
                event.preventDefault();
                if (!open) openList("last");
                else if (items.length) setActiveIndex(active <= 0 ? 0 : active - 1);
                break;
            case "Home":
            case "End":
                // Ô tự do đang gõ (chưa đi trong danh sách): Home / End dời con trỏ chữ như ô nhập thường.
                if (!open || !items.length || (free && active < 0)) break;
                event.preventDefault();
                setActiveIndex(event.key === "Home" ? 0 : last);
                break;
            case "Enter":
                if (!open) break;
                event.preventDefault();
                if (active >= 0) choose(items[active]);
                else close();
                break;
            case "Escape":
                if (!open) break;
                // Chỉ đóng danh sách: chặn sự kiện trước khi tới `window` (hộp thoại `useModalDialog` nghe Esc ở đó).
                event.preventDefault();
                event.stopPropagation();
                close();
                break;
            case "Tab":
                if (open) close();
                break;
        }
    };

    const onInputMouseDown = () => {
        if (!open) openList("none");
    };

    const onToggleMouseDown = (event: MouseEvent<HTMLSpanElement>) => {
        event.preventDefault();
        if (disabled) return;
        ownInputRef.current?.focus();
        if (open) close();
        else openList("none");
    };

    const listHeight = items.length ? items.length * ROW_HEIGHT + LIST_PADDING * 2 : 44;

    // Vị trí danh sách theo ô nhập (position: fixed): tính lại khi cuộn bất kỳ khung nào (trừ chính danh sách) / đổi cỡ.
    useLayoutEffect(() => {
        if (!open) {
            setPlacement(null);
            return;
        }
        const update = () => {
            const input = ownInputRef.current;
            if (!input) return;
            const rect = input.getBoundingClientRect();
            const viewportWidth = document.documentElement.clientWidth;
            const viewportHeight = window.innerHeight;
            const below = viewportHeight - rect.bottom - GAP - VIEWPORT_MARGIN;
            const above = rect.top - GAP - VIEWPORT_MARGIN;
            const wanted = Math.min(MAX_LIST_HEIGHT, listHeight);
            const flip = below < Math.min(wanted, MIN_ROOM_BELOW) && above > below;
            const width = Math.min(Math.max(rect.width, MIN_LIST_WIDTH), viewportWidth - VIEWPORT_MARGIN * 2);
            const left = Math.max(VIEWPORT_MARGIN, Math.min(rect.left, viewportWidth - width - VIEWPORT_MARGIN));
            const maxHeight = Math.max(ROW_HEIGHT + LIST_PADDING * 2, Math.min(MAX_LIST_HEIGHT, flip ? above : below));
            setPlacement(
                flip
                    ? { left, width, bottom: viewportHeight - rect.top + GAP, maxHeight }
                    : { left, width, top: rect.bottom + GAP, maxHeight },
            );
        };
        update();
        const onScroll = (event: Event) => {
            if (listRef.current && event.target instanceof Node && listRef.current.contains(event.target)) return;
            update();
        };
        window.addEventListener("resize", update);
        window.addEventListener("scroll", onScroll, true);
        return () => {
            window.removeEventListener("resize", update);
            window.removeEventListener("scroll", onScroll, true);
        };
    }, [open, listHeight]);

    // Dòng đang sáng luôn nằm trong vùng thấy của danh sách.
    useLayoutEffect(() => {
        const list = listRef.current;
        if (!open || !placement || !list || active < 0) return;
        const top = LIST_PADDING + active * ROW_HEIGHT;
        if (top < list.scrollTop) list.scrollTop = top - LIST_PADDING;
        else if (top + ROW_HEIGHT > list.scrollTop + list.clientHeight)
            list.scrollTop = top + ROW_HEIGHT + LIST_PADDING - list.clientHeight;
        setScrollTop(list.scrollTop);
    }, [open, placement, active]);

    // Ô bị vô hiệu khi đang mở (VD đang tải): đóng danh sách.
    useEffect(() => {
        if (!disabled || !open) return;
        setOpen(false);
        setQuery("");
        setActiveIndex(-1);
    }, [disabled, open]);

    const viewHeight = placement?.maxHeight ?? MAX_LIST_HEIGHT;
    const first = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);
    const end = Math.min(items.length, Math.ceil((scrollTop + viewHeight) / ROW_HEIGHT) + OVERSCAN);
    const rendered: number[] = [];
    for (let index = first; index < end; index += 1) rendered.push(index);
    // Dòng sáng phải có trong DOM cho `aria-activedescendant`, kể cả khi danh sách chưa kịp cuộn tới.
    if (active >= 0 && (active < first || active >= end)) rendered.push(active);

    const optionId = (index: number) => `${listId}-option-${index}`;
    const filterActive = !free && !inputClassName && Boolean(value);
    const inputClasses = inputClassName
        ? `${inputClassName} !pr-9`
        : `${TOOLBAR_INPUT} pr-8 ${filterActive ? "border-[#F06C98] bg-[#FFF5F8]" : "border-[#EADDE2] bg-white"}`;

    return (
        <div className={`relative ${className}`}>
            <input
                ref={setInputRef}
                id={id}
                name={name}
                type="text"
                role="combobox"
                aria-label={ariaLabel}
                aria-autocomplete="list"
                aria-expanded={open}
                aria-controls={open ? listId : undefined}
                aria-activedescendant={open && active >= 0 ? optionId(active) : undefined}
                autoComplete="off"
                spellCheck={false}
                disabled={disabled}
                value={free ? value : open ? query : selectedLabel}
                // Ô lọc đang mở: chữ trong ô là chữ lọc, nhãn đang chọn hiện mờ làm gợi ý.
                placeholder={!free && open ? selectedLabel || placeholder : placeholder}
                onChange={onInputChange}
                onKeyDown={onKeyDown}
                onMouseDown={onInputMouseDown}
                onFocus={(event) => {
                    // Ô lọc: bôi đen nhãn để gõ là thay luôn bằng chữ lọc.
                    if (!free) event.currentTarget.select();
                }}
                onBlur={() => {
                    if (open) close();
                    onBlur?.();
                }}
                className={inputClasses}
            />
            <span
                aria-hidden="true"
                onMouseDown={onToggleMouseDown}
                className={`absolute inset-y-0 right-0 flex w-8 items-center justify-center text-[#8C7A82] ${
                    disabled ? "" : "cursor-pointer"
                }`}>
                <ChevronDown size={16} className={`transition-transform ${open ? "rotate-180" : ""}`} />
            </span>
            {open && placement
                ? createPortal(
                      <div
                          // Bấm trong danh sách không lấy mất tiêu điểm của ô nhập (không đóng danh sách, không blur).
                          onMouseDown={(event) => event.preventDefault()}
                          style={{
                              left: placement.left,
                              width: placement.width,
                              top: placement.top,
                              bottom: placement.bottom,
                          }}
                          className="fixed z-[70] overflow-hidden rounded-xl border border-[#F3C6D6] bg-white shadow-[0_16px_38px_rgba(43,27,36,0.16)]">
                          {items.length ? (
                              <div
                                  ref={listRef}
                                  id={listId}
                                  role="listbox"
                                  aria-label={listLabel ?? ariaLabel}
                                  onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
                                  style={{ maxHeight: placement.maxHeight }}
                                  className="overflow-y-auto overscroll-contain"
                                  tabIndex={-1}>
                                  <div
                                      role="presentation"
                                      className="relative"
                                      style={{ height: items.length * ROW_HEIGHT + LIST_PADDING * 2 }}>
                                      {rendered.map((index) => {
                                          const item = items[index];
                                          const highlighted = index === active;
                                          const current = item.kind !== "create" && item.value === value;
                                          return (
                                              <div
                                                  key={`${item.kind}:${item.value}`}
                                                  id={optionId(index)}
                                                  role="option"
                                                  aria-selected={highlighted}
                                                  aria-setsize={items.length}
                                                  aria-posinset={index + 1}
                                                  title={item.label}
                                                  onMouseMove={() => {
                                                      if (!highlighted) setActiveIndex(index);
                                                  }}
                                                  onClick={() => choose(item)}
                                                  style={{ top: LIST_PADDING + index * ROW_HEIGHT, height: ROW_HEIGHT }}
                                                  className={`absolute inset-x-1 flex cursor-pointer items-center gap-2 rounded-lg px-2.5 text-sm ${
                                                      highlighted ? "bg-[#FFF0F5]" : ""
                                                  } ${
                                                      item.kind === "create"
                                                          ? "font-semibold text-[#B14063]"
                                                          : item.kind === "empty"
                                                            ? "text-[#7A6A70]"
                                                            : current
                                                              ? "font-semibold text-[#B14063]"
                                                              : "text-[#2B1B24]"
                                                  }`}>
                                                  {item.kind === "create" ? (
                                                      <Plus size={15} aria-hidden="true" className="shrink-0" />
                                                  ) : null}
                                                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                                                  {current ? <Check size={15} aria-hidden="true" className="shrink-0" /> : null}
                                              </div>
                                          );
                                      })}
                                  </div>
                              </div>
                          ) : (
                              <p className="px-3 py-3 text-sm text-[#7A6A70]">Không có lựa chọn phù hợp.</p>
                          )}
                      </div>,
                      document.body,
                  )
                : null}
        </div>
    );
}
