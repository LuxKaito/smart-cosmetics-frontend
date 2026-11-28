"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarCheck2, CalendarPlus, Clock3, MapPin } from "lucide-react";
import AccountLayout from "./AccountLayout";
import {
    appointmentStatusLabel,
    fetchAppointments,
    type AppointmentSummary,
} from "../../services/chatAccountService";
import { openChat } from "../../lib/chatEvents";

const statusClass: Record<string, string> = {
    confirmed: "bg-[#FFF0F5] text-[#B14063]",
    completed: "bg-emerald-50 text-emerald-700",
    cancelled: "bg-gray-100 text-gray-600",
    no_show: "bg-amber-50 text-amber-700",
};

export function AppointmentStatusBadge({ status }: { status: string }) {
    return (
        <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${statusClass[status] ?? "bg-gray-100 text-gray-600"}`}
        >
            {appointmentStatusLabel(status)}
        </span>
    );
}

/** Lịch còn hiệu lực và chưa kết thúc: đổi / huỷ được. Còn lại (đã qua, đã huỷ, đã đến, không đến) là lịch sử. */
const isUpcoming = (item: AppointmentSummary) => {
    if (item.status !== "confirmed") return false;
    const start = new Date(item.start).getTime();
    return Number.isNaN(start) || start + item.minutes * 60_000 > Date.now();
};

/**
 * Lịch hẹn tư vấn (soi da, tư vấn routine) khách đã đặt với trợ lý. Đặt, đổi, huỷ đều làm trong khung chat
 * (có thẻ xác nhận); trang này để xem lại, kể cả kết quả nhân viên đã chốt (đã đến / không đến).
 */
export default function MyAppointmentsPage() {
    const [items, setItems] = useState<AppointmentSummary[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        let alive = true;
        fetchAppointments(true)
            .then((list) => {
                if (alive) setItems(list);
            })
            .catch(() => {
                if (alive)
                    setError(
                        "Không tải được lịch hẹn. Bạn thử tải lại trang nhé.",
                    );
            })
            .finally(() => {
                if (alive) setLoading(false);
            });
        return () => {
            alive = false;
        };
    }, []);

    const upcoming = items.filter(isUpcoming);
    const history = items.filter((item) => !isUpcoming(item));

    return (
        <AccountLayout
            title="Lịch hẹn tư vấn"
            subtitle="Các buổi soi da và tư vấn chăm sóc da bạn đã đặt với LuxBerry"
        >
            <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-[#7A6A70]">
                    Đặt, đổi hoặc huỷ lịch ngay trong khung chat với trợ lý.
                </p>
                <button
                    type="button"
                    onClick={() =>
                        openChat({ draft: "Mình muốn đặt lịch tư vấn da" })
                    }
                    className="inline-flex items-center gap-2 rounded-full bg-[#F999B7] px-4 py-2 text-sm font-semibold text-white shadow-[0_10px_18px_rgba(249,153,183,0.35)] hover:bg-[#f27fa4]"
                >
                    <CalendarPlus className="h-4 w-4" />
                    Đặt lịch mới
                </button>
            </div>

            {error ? (
                <div className="mt-4 rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">
                    {error}
                </div>
            ) : null}

            {loading ? (
                <div className="mt-5 h-32 animate-pulse rounded-2xl bg-[#FFF7FA]" />
            ) : !error && !items.length ? (
                <div className="mt-5 rounded-2xl border border-dashed border-[#FFD4E1] bg-[#FFF7FA] p-8 text-center">
                    <CalendarCheck2 className="mx-auto h-8 w-8 text-[#F999B7]" />
                    <p className="mt-3 text-sm text-[#7A6A70]">
                        Bạn chưa có lịch hẹn nào.
                    </p>
                </div>
            ) : (
                [
                    { title: "Sắp tới", list: upcoming },
                    { title: "Lịch sử", list: history },
                ]
                    .filter((group) => group.list.length)
                    .map((group) => (
                        <section key={group.title} className="mt-5">
                            <h2 className="text-sm font-bold uppercase tracking-[0.08em] text-[#7A6A70]">
                                {group.title}
                            </h2>
                            <ul className="mt-3 space-y-3">
                                {group.list.map((item) => (
                                    <li
                                        key={item.id}
                                        className="rounded-2xl border border-[#F4DEE6] bg-white p-4 shadow-[0_6px_18px_rgba(249,153,183,0.08)]"
                                    >
                                        <div className="flex flex-wrap items-start justify-between gap-3">
                                            <div>
                                                <p className="text-xs font-semibold text-[#7A6A70]">
                                                    {item.id}
                                                </p>
                                                <h3 className="mt-1 text-base font-bold text-[#2B1B24]">
                                                    {item.service}
                                                </h3>
                                            </div>
                                            <AppointmentStatusBadge
                                                status={item.status}
                                            />
                                        </div>
                                        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-[#2B1B24]">
                                            <span className="inline-flex items-center gap-1.5">
                                                <Clock3 className="h-4 w-4 text-[#F999B7]" />
                                                {item.timeLabel} ·{" "}
                                                {item.dateLabel}
                                                {item.minutes
                                                    ? ` · ${item.minutes} phút`
                                                    : ""}
                                            </span>
                                            {item.location ? (
                                                <span className="inline-flex items-center gap-1.5">
                                                    <MapPin className="h-4 w-4 text-[#F999B7]" />
                                                    {item.location}
                                                </span>
                                            ) : null}
                                        </div>
                                        <div className="mt-3 flex flex-wrap gap-2">
                                            <Link
                                                href={`/appointments/${encodeURIComponent(item.id)}`}
                                                className="rounded-full border border-[#FFD4E1] px-4 py-1.5 text-xs font-semibold text-[#2B1B24] hover:bg-[#FFF0F5]"
                                            >
                                                Xem chi tiết
                                            </Link>
                                            {isUpcoming(item) ? (
                                                <>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            openChat({
                                                                draft: `Mình muốn đổi lịch hẹn ${item.id}`,
                                                            })
                                                        }
                                                        className="rounded-full border border-[#FFD4E1] px-4 py-1.5 text-xs font-semibold text-[#2B1B24] hover:bg-[#FFF0F5]"
                                                    >
                                                        Đổi lịch
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            openChat({
                                                                draft: `Mình muốn huỷ lịch hẹn ${item.id}`,
                                                            })
                                                        }
                                                        className="rounded-full border border-[#FFD4E1] px-4 py-1.5 text-xs font-semibold text-[#B14063] hover:bg-[#FFF0F5]"
                                                    >
                                                        Huỷ lịch
                                                    </button>
                                                </>
                                            ) : null}
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    ))
            )}
        </AccountLayout>
    );
}
