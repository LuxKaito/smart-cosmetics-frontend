"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";

/**
 * Di chuyển bằng phím trong lưới WAI-ARIA (roving tabindex): chỉ một ô có tabIndex 0; mũi tên, Home / End,
 * Ctrl+Home / Ctrl+End, PageUp / PageDown đổi ô; Enter / Space là hành vi mặc định của nút trong ô.
 * Mỗi nút chính của ô mang `data-cell="hàng-cột"`.
 */
export function useGridNavigation(rowCount: number, colCount: number) {
    const containerRef = useRef<HTMLDivElement>(null);
    const [active, setActive] = useState<{ row: number; col: number }>({ row: 0, col: 0 });

    // Lưới đổi kích thước (đổi ngày, chọn phòng): giữ ô đang chọn trong phạm vi.
    useEffect(() => {
        setActive((current) => ({
            row: Math.min(current.row, Math.max(rowCount - 1, 0)),
            col: Math.min(current.col, Math.max(colCount - 1, 0)),
        }));
    }, [rowCount, colCount]);

    const focusCell = useCallback((row: number, col: number) => {
        setActive({ row, col });
        const target = containerRef.current?.querySelector<HTMLElement>(`[data-cell="${row}-${col}"]`);
        target?.focus();
        target?.scrollIntoView({ block: "nearest", inline: "nearest" });
    }, []);

    const onKeyDown = useCallback(
        (event: KeyboardEvent<HTMLElement>) => {
            const cell = (event.target as HTMLElement).closest<HTMLElement>("[data-cell]");
            if (!cell || !rowCount || !colCount) return;
            const [row, col] = (cell.dataset.cell || "0-0").split("-").map(Number);
            let next: [number, number] | null = null;
            switch (event.key) {
                case "ArrowUp":
                    next = [Math.max(row - 1, 0), col];
                    break;
                case "ArrowDown":
                    next = [Math.min(row + 1, rowCount - 1), col];
                    break;
                case "ArrowLeft":
                    next = [row, Math.max(col - 1, 0)];
                    break;
                case "ArrowRight":
                    next = [row, Math.min(col + 1, colCount - 1)];
                    break;
                case "Home":
                    next = event.ctrlKey ? [0, 0] : [row, 0];
                    break;
                case "End":
                    next = event.ctrlKey ? [rowCount - 1, colCount - 1] : [row, colCount - 1];
                    break;
                case "PageUp":
                    next = [Math.max(row - 4, 0), col];
                    break;
                case "PageDown":
                    next = [Math.min(row + 4, rowCount - 1), col];
                    break;
                default:
                    return;
            }
            event.preventDefault();
            focusCell(next[0], next[1]);
        },
        [rowCount, colCount, focusCell],
    );

    const tabIndexOf = (row: number, col: number) => (row === active.row && col === active.col ? 0 : -1);

    return { containerRef, active, setActive, onKeyDown, tabIndexOf };
}
