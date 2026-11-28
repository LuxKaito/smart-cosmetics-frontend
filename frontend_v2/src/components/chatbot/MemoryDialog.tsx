"use client";

import { useCallback, useEffect, useState } from "react";
import { Brain, Trash2, X } from "lucide-react";
import {
    deleteMemoryFact,
    fetchMemory,
    forgetAllMemory,
    type MemoryFact,
} from "../../services/chatAccountService";
import { formatThreadDate } from "./ChatParts";

/** Những điều trợ lý nhớ về khách (loại da, sở thích…), để khách xem và xoá. Chỉ có với khách đã đăng nhập. */
export default function MemoryDialog({ onClose }: { onClose: () => void }) {
    const [facts, setFacts] = useState<MemoryFact[]>([]);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    const load = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            setFacts(await fetchMemory());
        } catch {
            setError("Không tải được những điều trợ lý ghi nhớ.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                event.stopPropagation();
                onClose();
            }
        };
        window.addEventListener("keydown", onKey, true);
        return () => window.removeEventListener("keydown", onKey, true);
    }, [onClose]);

    const remove = async (id: string) => {
        setBusy(true);
        setError("");
        try {
            await deleteMemoryFact(id);
            setFacts((prev) => prev.filter((fact) => fact.id !== id));
        } catch {
            setError("Chưa xoá được, bạn thử lại nhé.");
        } finally {
            setBusy(false);
        }
    };

    const forgetAll = async () => {
        if (!window.confirm("Xoá mọi điều trợ lý ghi nhớ về bạn? Không khôi phục được.")) return;
        setBusy(true);
        setError("");
        try {
            await forgetAllMemory();
            setFacts([]);
        } catch {
            setError("Chưa xoá được, bạn thử lại nhé.");
        } finally {
            setBusy(false);
        }
    };

    return (
        <div
            className="fixed inset-0 z-[1600] grid place-items-center bg-[#2B1B24]/35 p-4"
            onClick={onClose}>
            <section
                role="dialog"
                aria-modal="true"
                aria-labelledby="chat-memory-title"
                className="flex max-h-[80svh] w-full max-w-lg flex-col overflow-hidden rounded-[24px] bg-white shadow-[0_28px_80px_rgba(43,27,36,0.25)]"
                onClick={(event) => event.stopPropagation()}>
                <header className="flex items-center justify-between gap-3 border-b border-[#FFD4E1] px-5 py-4">
                    <h2
                        id="chat-memory-title"
                        className="flex items-center gap-2 text-base font-bold text-[#2B1B24]">
                        <Brain className="h-5 w-5 text-[#F999B7]" aria-hidden="true" />
                        Trợ lý nhớ gì về bạn
                    </h2>
                    <button
                        type="button"
                        onClick={onClose}
                        className="grid h-9 w-9 place-items-center rounded-full text-[#7A6A70] hover:bg-[#FFF0F5]"
                        aria-label="Đóng">
                        <X className="h-5 w-5" />
                    </button>
                </header>
                <div className="min-h-0 flex-1 overflow-y-auto bg-[#FFF7FA] px-5 py-4">
                    <p className="text-xs leading-5 text-[#7A6A70]">
                        Trợ lý ghi nhớ vài điều bạn kể (loại da, sản phẩm đang dùng, sở thích) để tư vấn
                        đúng hơn ở các lần sau. Bạn có thể xoá bất kỳ mục nào.
                    </p>
                    {error ? (
                        <div className="mt-3 rounded-2xl border border-red-100 bg-red-50 px-3 py-2 text-xs text-red-600">
                            {error}
                        </div>
                    ) : null}
                    {loading ? (
                        <p className="mt-4 text-xs text-[#7A6A70]">Đang tải…</p>
                    ) : facts.length ? (
                        <ul className="mt-3 space-y-2">
                            {facts.map((fact) => (
                                <li
                                    key={fact.id}
                                    className="flex items-start gap-2 rounded-2xl border border-[#FFD4E1] bg-white px-3 py-2">
                                    <div className="min-w-0 flex-1">
                                        <p className="text-sm text-[#2B1B24]">{fact.text}</p>
                                        {fact.since ? (
                                            <p className="mt-0.5 text-[11px] text-[#7A6A70]">
                                                Ghi nhớ từ {formatThreadDate(fact.since) || fact.since}
                                            </p>
                                        ) : null}
                                    </div>
                                    <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() => void remove(fact.id)}
                                        className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-[#7A6A70] transition hover:bg-[#FFF0F5] hover:text-[#B14063] disabled:opacity-50"
                                        aria-label={`Xoá: ${fact.text}`}>
                                        <Trash2 className="h-4 w-4" />
                                    </button>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="mt-4 text-sm text-[#7A6A70]">
                            Trợ lý chưa ghi nhớ điều gì về bạn.
                        </p>
                    )}
                </div>
                {facts.length ? (
                    <footer className="flex justify-end border-t border-[#FFD4E1] px-5 py-3">
                        <button
                            type="button"
                            disabled={busy}
                            onClick={() => void forgetAll()}
                            className="rounded-full border border-[#FFD4E1] px-4 py-2 text-xs font-semibold text-[#B14063] hover:bg-[#FFF0F5] disabled:opacity-50">
                            Quên tất cả
                        </button>
                    </footer>
                ) : null}
            </section>
        </div>
    );
}
