"use client";

import { Cell, Pie, PieChart, Tooltip } from "recharts";
import { LegendList, TOOLTIP_STYLE } from "./dashboardUi";

export interface DonutRow {
    key: string;
    label: string;
    value: number;
    color: string;
}

/**
 * Donut + chú giải (theo `bed-status-donut` của CN1N): tổng ở giữa, chú giải số và % bên phải (khung hẹp thì xuống
 * dưới). Lát bằng 0 không vẽ (lát 0° không có hình) nhưng vẫn có dòng chú giải; khoảng hở 2px giữa các lát.
 */
export default function DonutChart({
    rows,
    centerValue,
    centerLabel,
    formatValue,
    ariaLabel,
}: {
    rows: DonutRow[];
    centerValue: string;
    centerLabel: string;
    formatValue: (value: number) => string;
    ariaLabel: string;
}) {
    const total = rows.reduce((sum, row) => sum + row.value, 0);
    const slices = rows.filter((row) => row.value > 0);
    const legend = rows.map((row) => ({
        key: row.key,
        label: row.label,
        value: formatValue(row.value),
        percent: total > 0 ? Math.round((row.value / total) * 1000) / 10 : 0,
        color: row.color,
    }));

    return (
        <div className="flex flex-1 flex-col items-center gap-5 sm:flex-row lg:flex-col 2xl:flex-row">
            <div className="relative size-40 shrink-0" role="img" aria-label={ariaLabel}>
                <PieChart width={160} height={160}>
                    <Pie
                        data={slices}
                        dataKey="value"
                        nameKey="label"
                        innerRadius={52}
                        outerRadius={80}
                        paddingAngle={slices.length > 1 ? 2 : 0}
                        cornerRadius={4}
                        stroke="none"
                        isAnimationActive={false}>
                        {slices.map((row) => (
                            <Cell key={row.key} fill={row.color} />
                        ))}
                    </Pie>
                    <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(value: number) => formatValue(value)} />
                </PieChart>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-2xl font-bold tabular-nums text-[#2B1B24]">{centerValue}</span>
                    <span className="text-xs text-[#6B5A62]">{centerLabel}</span>
                </div>
            </div>
            <LegendList rows={legend} />
        </div>
    );
}
