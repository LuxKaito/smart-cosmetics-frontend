"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, ChevronDown, TriangleAlert } from "lucide-react";
import type { ChatToolRun } from "../../hooks/useChatbot";
import { formatMs, toolDetail, toolLabel } from "../../lib/chatbot/traceLabels";

function StepMark({ status }: { status: ChatToolRun["status"] }) {
    if (status === "ok") {
        return (
            <span className="grid h-5 w-5 place-items-center rounded-full bg-[#F999B7] text-white">
                <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
            </span>
        );
    }
    if (status === "failed") {
        return (
            <span className="grid h-5 w-5 place-items-center rounded-full bg-[#FFE5ED] text-[#B14063]">
                <TriangleAlert className="h-3 w-3" aria-hidden="true" />
            </span>
        );
    }
    return (
        <span className="relative grid h-5 w-5 place-items-center" aria-hidden="true">
            <span className="absolute inset-0 animate-spin rounded-full border-2 border-[#FFD4E1] border-t-[#F999B7] motion-reduce:animate-none" />
            <span className="h-1.5 w-1.5 rounded-full bg-[#F999B7]" />
        </span>
    );
}

/**
 * Các lần trợ lý tra cứu trước khi trả lời, nằm ngay trên bong bóng trả lời. Mở khi đang tra cứu, gập thành một dòng
 * tóm tắt khi chữ bắt đầu về; khách bấm để mở / gập lại.
 */
export default function ToolSteps({
    steps,
    working,
    totalMs,
}: {
    steps: ChatToolRun[];
    /** Lượt còn đang tra cứu, chưa có chữ trả lời. */
    working: boolean;
    totalMs?: number;
}) {
    const [choice, setChoice] = useState<boolean | null>(null);
    const reduceMotion = useReducedMotion();
    if (!steps.length) return null;

    const open = choice ?? working;
    const running = steps.some((step) => step.status === "running");
    const lookupMs = steps.reduce((sum, step) => sum + (step.ms ?? 0), 0);
    const summary = working
        ? running
            ? "Đang tra cứu…"
            : "Đang viết câu trả lời…"
        : `Đã tra cứu ${steps.length} bước${lookupMs >= 100 ? ` trong ${formatMs(lookupMs)}` : ""}`;

    return (
        <div className="mb-1.5 text-xs">
            <button
                type="button"
                aria-expanded={open}
                onClick={() => setChoice(!open)}
                className="-ml-1 inline-flex items-center gap-1 rounded-full px-1.5 py-1 font-semibold text-[#7A6A70] transition hover:text-[#B14063] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F999B7]">
                <span className={working ? "text-[#B14063]" : undefined}>{summary}</span>
                <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`}
                    aria-hidden="true"
                />
            </button>
            <AnimatePresence initial={false}>
                {open ? (
                    <motion.ol
                        key="steps"
                        initial={reduceMotion ? false : { height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                        transition={{ duration: 0.22 }}
                        className="relative mt-1 list-none space-y-2 overflow-hidden p-0 pl-0.5">
                        <span
                            className="absolute bottom-2.5 left-[0.6rem] top-2.5 w-px bg-[#FFD4E1]"
                            aria-hidden="true"
                        />
                        {steps.map((step) => {
                            const detail = toolDetail(step.args);
                            return (
                                <li key={step.id} className="relative flex items-start gap-2">
                                    <span className="relative z-10 rounded-full bg-[#FFF7FA]">
                                        <StepMark status={step.status} />
                                    </span>
                                    <span className="min-w-0 flex-1 leading-5 text-[#2B1B24]">
                                        <span className="font-semibold">{toolLabel(step.name)}</span>
                                        {detail ? (
                                            <span className="text-[#7A6A70]">: {detail}</span>
                                        ) : null}
                                        {step.status === "failed" ? (
                                            <span className="text-[#B14063]"> (chưa lấy được)</span>
                                        ) : null}
                                    </span>
                                    {step.ms !== undefined && step.ms >= 100 ? (
                                        <span className="shrink-0 pt-0.5 tabular-nums text-[#7A6A70]">
                                            {formatMs(step.ms)}
                                        </span>
                                    ) : null}
                                </li>
                            );
                        })}
                        {!working && totalMs ? (
                            <li className="pl-7 text-[#7A6A70]">Cả lượt mất {formatMs(totalMs)}.</li>
                        ) : null}
                    </motion.ol>
                ) : null}
            </AnimatePresence>
        </div>
    );
}
