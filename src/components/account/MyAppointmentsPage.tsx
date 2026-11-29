"use client";

import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { CalendarCheck2, CalendarPlus, Clock3, DoorOpen, RefreshCw } from "lucide-react";
import AccountLayout from "./AccountLayout";
import AppointmentStatusBadge from "../booking/AppointmentStatusBadge";
import { useCustomerAppointmentDialogs } from "../booking/useCustomerAppointmentDialogs";
import { bookingQueryKeys } from "../../hooks/useBooking";
import { appointmentWhen } from "../../lib/bookingTime";
import { bookingErrorMessage, bookingService } from "../../services/bookingService";
import { APPOINTMENT_SOURCE_LABEL, type Appointment } from "../../types/booking";

type TabKey = "upcoming" | "past" | "cancelled";
const TABS: { key: TabKey; label: string; empty: string }[] = [
    { key: "upcoming", label: "Sắp tới", empty: "Bạn chưa có lịch hẹn nào sắp tới." },
    { key: "past", label: "Đã qua", empty: "Chưa có buổi hẹn nào đã qua." },
    { key: "cancelled", label: "Đã huỷ", empty: "Không có lịch hẹn nào bị huỷ." },
];

const timeOf = (iso: string) => {
    const value = new Date(iso).getTime();
    return Number.isNaN(value) ? 0 : value;
};

/** Sắp tới = còn hiệu lực và chưa kết thúc. Lịch confirmed đã qua giờ (nhân viên chưa chốt) nằm ở Đã qua. */
const tabOf = (item: Appointment, now: number): TabKey => {
    if (item.status === "cancelled") return "cancelled";
    if (item.status === "confirmed" && timeOf(item.endsAt || item.startsAt) > now) return "upcoming";
    return "past";
};

/** Ai huỷ lịch (khách hay cửa hàng), kèm lý do. */
export function CancelInfo({ item }: { item: Appointment }) {
    if (item.status !== "cancelled") return null;
    const by =
        item.cancelledBy === "staff"
            ? "Cửa hàng đã huỷ lịch"
            : item.cancelledBy === "customer"
              ? "Bạn đã huỷ lịch"
              : "Lịch đã bị huỷ";
    return (
        <p className="mt-3 rounded-xl bg-[#FAF8F9] px-3 py-2 text-sm text-[#574650]">
            <strong className="font-semibold text-[#2B1B24]">{by}</strong>
            {item.cancelReason ? <>: {item.cancelReason}</> : "."}
        </p>
    );
}

/**
 * Lịch hẹn tư vấn của khách (GET /appointments/my): tab Sắp tới / Đã qua / Đã huỷ; đổi giờ, huỷ ngay trên trang
 * khi backend cho phép (canReschedule / canCancel). Đặt lịch mới ở /appointments/new.
 */
export default function MyAppointmentsPage() {
    const listQuery = useQuery({ queryKey: bookingQueryKeys.my, queryFn: bookingService.my });
    const { openReschedule, openCancel, dialogs } = useCustomerAppointmentDialogs();
    const [tab, setTab] = useState<TabKey>("upcoming");
    const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

    const grouped = useMemo(() => {
        const now = Date.now();
        const result: Record<TabKey, Appointment[]> = { upcoming: [], past: [], cancelled: [] };
        (listQuery.data ?? []).forEach((item) => result[tabOf(item, now)].push(item));
        // API trả giờ hẹn mới nhất trước; lịch sắp tới xếp gần nhất trước.
        result.upcoming.sort((a, b) => timeOf(a.startsAt) - timeOf(b.startsAt));
        return result;
    }, [listQuery.data]);

    const onTabKey = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
        if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
        event.preventDefault();
        const next = (index + (event.key === "ArrowRight" ? 1 : TABS.length - 1)) % TABS.length;
        setTab(TABS[next].key);
        tabRefs.current[next]?.focus();
    };

    const items = grouped[tab];

    return (
        <AccountLayout
            title="Lịch hẹn tư vấn"
            subtitle="Các buổi tư vấn bạn đã đặt tại cửa hàng (trên website hoặc qua trợ lý AI)">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div role="tablist" aria-label="Lọc lịch hẹn" className="flex gap-1 rounded-full bg-[#FFF0F5] p-1">
                    {TABS.map((item, index) => {
                        const active = item.key === tab;
                        return (
                            <button
                                key={item.key}
                                ref={(element) => {
                                    tabRefs.current[index] = element;
                                }}
                                type="button"
                                role="tab"
                                id={`appointments-tab-${item.key}`}
                                aria-selected={active}
                                aria-controls="appointments-panel"
                                tabIndex={active ? 0 : -1}
                                onClick={() => setTab(item.key)}
                                onKeyDown={(event) => onTabKey(event, index)}
                                className={`rounded-full px-3.5 py-2 text-sm font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#F06C98] sm:px-4 ${
                                    active ? "bg-white text-[#B8325F] shadow-sm" : "text-[#7A6A70] hover:text-[#2B1B24]"
                                }`}>
                                {item.label}
                                {listQuery.data ? (
                                    <span className="ml-1.5 text-xs font-normal text-[#9A8890]">{grouped[item.key].length}</span>
                                ) : null}
                            </button>
                        );
                    })}
                </div>
                <Link
                    href="/appointments/new"
                    className="inline-flex items-center gap-2 rounded-full bg-[#F06C98] px-4 py-2 text-sm font-semibold text-white shadow-[0_10px_18px_rgba(240,108,152,0.3)] outline-none hover:bg-[#D84478] focus-visible:ring-2 focus-visible:ring-[#F06C98] focus-visible:ring-offset-2">
                    <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                    Đặt lịch mới
                </Link>
            </div>

            <div id="appointments-panel" role="tabpanel" aria-labelledby={`appointments-tab-${tab}`} className="mt-5">
                {listQuery.isPending ? (
                    <div className="space-y-3" aria-busy="true">
                        {[0, 1].map((index) => (
                            <div key={index} className="h-32 rounded-2xl bg-[#FFF7FA] motion-safe:animate-pulse" />
                        ))}
                    </div>
                ) : listQuery.isError ? (
                    <div role="alert" className="rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">
                        <p>{bookingErrorMessage(listQuery.error, "Không tải được lịch hẹn. Bạn thử tải lại trang nhé.")}</p>
                        <button
                            type="button"
                            onClick={() => void listQuery.refetch()}
                            className="mt-2 inline-flex items-center gap-1.5 font-semibold text-[#B8325F] hover:underline">
                            <RefreshCw className="h-4 w-4" aria-hidden="true" /> Thử lại
                        </button>
                    </div>
                ) : !items.length ? (
                    <div className="rounded-2xl border border-dashed border-[#FFD4E1] bg-[#FFF7FA] p-8 text-center">
                        <CalendarCheck2 className="mx-auto h-8 w-8 text-[#F999B7]" aria-hidden="true" />
                        <p className="mt-3 text-sm text-[#7A6A70]">{TABS.find((item) => item.key === tab)?.empty}</p>
                        {tab === "upcoming" ? (
                            <Link href="/appointments/new" className="mt-3 inline-block text-sm font-bold text-[#D84478] hover:underline">
                                Đặt lịch tư vấn →
                            </Link>
                        ) : null}
                    </div>
                ) : (
                    <ul className="space-y-3">
                        {items.map((item) => (
                            <li
                                key={item.code}
                                className="rounded-2xl border border-[#F4DEE6] bg-white p-4 shadow-[0_6px_18px_rgba(249,153,183,0.08)]">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="text-xs font-semibold text-[#7A6A70]">
                                            {item.code}
                                            {item.source !== "web" ? ` · Đặt qua ${APPOINTMENT_SOURCE_LABEL[item.source]}` : ""}
                                        </p>
                                        <h3 className="mt-1 text-base font-bold text-[#2B1B24]">{item.serviceName}</h3>
                                    </div>
                                    <AppointmentStatusBadge status={item.status} />
                                </div>
                                <p className="mt-2 flex items-center gap-1.5 text-sm text-[#2B1B24]">
                                    <Clock3 className="h-4 w-4 shrink-0 text-[#F999B7]" aria-hidden="true" />
                                    {appointmentWhen(item.startsAt, item.endsAt)}
                                    {item.durationMinutes ? ` · ${item.durationMinutes} phút` : ""}
                                </p>
                                {item.roomName ? (
                                    <p className="mt-1 flex items-center gap-1.5 text-sm text-[#2B1B24]">
                                        <DoorOpen className="h-4 w-4 shrink-0 text-[#F999B7]" aria-hidden="true" />
                                        Phòng: {item.roomName}
                                    </p>
                                ) : null}
                                {item.note ? <p className="mt-1 truncate text-sm text-[#7A6A70]">Ghi chú: {item.note}</p> : null}
                                <CancelInfo item={item} />
                                <div className="mt-3 flex flex-wrap gap-2">
                                    <Link
                                        href={`/appointments/${encodeURIComponent(item.code)}`}
                                        className="rounded-full border border-[#FFD4E1] px-4 py-1.5 text-xs font-semibold text-[#2B1B24] outline-none hover:bg-[#FFF0F5] focus-visible:ring-2 focus-visible:ring-[#F06C98]">
                                        Xem chi tiết
                                    </Link>
                                    {item.canReschedule ? (
                                        <button
                                            type="button"
                                            onClick={() => openReschedule(item)}
                                            className="rounded-full border border-[#FFD4E1] px-4 py-1.5 text-xs font-semibold text-[#2B1B24] outline-none hover:bg-[#FFF0F5] focus-visible:ring-2 focus-visible:ring-[#F06C98]">
                                            Đổi giờ
                                        </button>
                                    ) : null}
                                    {item.canCancel ? (
                                        <button
                                            type="button"
                                            onClick={() => openCancel(item)}
                                            className="rounded-full border border-[#FFD4E1] px-4 py-1.5 text-xs font-semibold text-[#B8325F] outline-none hover:bg-[#FFF0F5] focus-visible:ring-2 focus-visible:ring-[#F06C98]">
                                            Huỷ lịch
                                        </button>
                                    ) : null}
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
            {dialogs}
        </AccountLayout>
    );
}
