"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";
import { ROUTINE_BUDGETS } from "../../lib/skin/labels";
import { buildSkinRoutine, SkinApiError } from "../../services/skinService";
import type { SkinAnalysis } from "../../types/skin";
import { SKIN_BTN_PRIMARY, SkinMessage, SkinSpinner } from "./SkinUi";

/** Chọn ngân sách cho mỗi sản phẩm rồi bấm "Xây dựng routine". `rebuild`: đã có routine, khách dựng lại với ngân sách khác. */
export default function RoutineBuilder({
    analysisId,
    initialBudget = null,
    rebuild = false,
    onBuilt,
}: {
    analysisId: string;
    initialBudget?: number | null;
    rebuild?: boolean;
    onBuilt: (analysis: SkinAnalysis) => void;
}) {
    const [budget, setBudget] = useState<number | null>(
        ROUTINE_BUDGETS.some((item) => item.value === initialBudget)
            ? initialBudget
            : null,
    );
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    const build = async () => {
        setBusy(true);
        setError("");
        try {
            onBuilt(await buildSkinRoutine(analysisId, budget));
        } catch (caught) {
            setError(
                caught instanceof SkinApiError
                    ? caught.message
                    : "Chưa xây dựng được routine. Bạn thử lại nhé.",
            );
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="space-y-4">
            <fieldset className="m-0 border-0 p-0">
                <legend className="p-0 text-sm font-semibold text-[#2B1B24]">
                    Ngân sách cho mỗi sản phẩm
                </legend>
                <div className="mt-2 flex flex-wrap gap-2">
                    {ROUTINE_BUDGETS.map((item) => {
                        const selected = budget === item.value;
                        return (
                            <button
                                key={item.label}
                                type="button"
                                aria-pressed={selected}
                                disabled={busy}
                                onClick={() => setBudget(item.value)}
                                className={`rounded-full border px-3.5 py-1.5 text-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B14063] ${
                                    selected
                                        ? "border-[#F999B7] bg-[#F999B7] font-semibold text-white"
                                        : "border-[#FFD4E1] bg-white text-[#2B1B24] hover:border-[#F999B7]"
                                }`}>
                                {item.label}
                            </button>
                        );
                    })}
                </div>
            </fieldset>
            {error ? <SkinMessage>{error}</SkinMessage> : null}
            <button
                type="button"
                onClick={() => void build()}
                disabled={busy}
                className={SKIN_BTN_PRIMARY}>
                {busy ? (
                    <SkinSpinner />
                ) : (
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                )}
                {rebuild ? "Dựng lại routine" : "Xây dựng routine"}
            </button>
        </div>
    );
}
