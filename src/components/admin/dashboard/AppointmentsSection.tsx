"use client";

import Link from "next/link";
import { CalendarClock } from "lucide-react";
import { displayDayMonth, vietnamToday, vnDateOf, vnTimeOf, weekdayShort } from "../../../lib/bookingTime";
import { APPOINTMENT_STATUS_LABEL, type AppointmentStatus, type StaffAppointment } from "../../../types/booking";
import { useNow, useStaffSchedule } from "../../staff/schedule/useStaffSchedule";
import DonutChart from "./DonutChart";
import { dashboardScheduleRange } from "./dashboardQueries";
import { OTHER_COLOR, Panel, PanelMessage, PanelSkeleton, SectionLabel, count } from "./dashboardUi";

/**
 * Màu trạng thái lịch theo đúng nghĩa ở lưới lịch (`AppointmentCell`): đã đặt hồng, không đến cam, đã đến xanh ngọc,
 * huỷ xám. Thứ tự xếp để hai lát kề nhau luôn tách màu được (hồng cạnh xanh ngọc không đạt kiểm tra mù màu lục).
 */
const STATUS_ORDER: Array<{ status: AppointmentStatus; color: string }> = [
    { status: "confirmed", color: "#D6336C" },
    { status: "no_show", color: "#D97706" },
    { status: "completed", color: "#0D9488" },
    { status: "cancelled", color: OTHER_COLOR },
];

function UpcomingList({ items, today }: { items: StaffAppointment[]; today: string }) {
    if (!items.length) return <PanelMessage>Không còn lịch hẹn nào trong 7 ngày tới.</PanelMessage>;
    return (
        <ul className="-mx-2 divide-y divide-[#F6E8EE]">
            {items.map((item) => {
                const day = vnDateOf(item.startsAt);
                const dayLabel = day === today ? "Hôm nay" : `${weekdayShort(day)} ${displayDayMonth(day)}`;
                return (
                    <li key={item.code}>
                        <Link
                            href={`/admin/appointments?view=day&date=${day}`}
                            className="flex items-center gap-3 rounded-lg px-2 py-2.5 outline-none transition-colors hover:bg-[#FFF5F8] focus-visible:ring-2 focus-visible:ring-[#F06C98]">
                            <span className="w-16 shrink-0 text-center">
                                <span className="block text-sm font-bold tabular-nums text-[#2B1B24]">{vnTimeOf(item.startsAt)}</span>
                                <span className="block text-[11px] text-[#6B5A62]">{dayLabel}</span>
                            </span>
                            <span className="min-w-0 flex-1">
                                <span className="block truncate text-sm font-semibold text-[#2B1B24]">{item.customerName || "Khách"}</span>
                                <span className="block truncate text-xs text-[#6B5A62]">
                                    {item.serviceName}
                                    {item.roomName ? ` · ${item.roomName}` : ""}
                                </span>
                            </span>
                        </Link>
                    </li>
                );
            })}
        </ul>
    );
}

/** Nhóm "Lịch hẹn tư vấn" (quyền `appointment.manage`): lịch hôm nay theo trạng thái và lịch sắp tới. */
export default function AppointmentsSection() {
    const today = vietnamToday();
    const range = dashboardScheduleRange(today);
    const schedule = useStaffSchedule(range.from, range.to, true);
    const now = useNow();

    const items = schedule.data?.items ?? [];
    const todayItems = items.filter((item) => vnDateOf(item.startsAt) === today);
    const rows = STATUS_ORDER.map(({ status, color }) => ({
        key: status,
        label: APPOINTMENT_STATUS_LABEL[status],
        value: todayItems.filter((item) => item.status === status).length,
        color,
    }));
    const upcoming = items
        .filter((item) => item.status === "confirmed" && new Date(item.startsAt).getTime() > now)
        .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime())
        .slice(0, 5);

    return (
        <section aria-labelledby="dash-appointments" className="space-y-4">
            <SectionLabel id="dash-appointments" icon={CalendarClock}>
                Lịch hẹn tư vấn
            </SectionLabel>
            <div className="grid gap-4 lg:grid-cols-[minmax(0,9fr)_minmax(0,11fr)]">
                <Panel title="Lịch hôm nay" subtitle="Theo trạng thái" href={`/admin/appointments?view=day&date=${today}`} linkLabel="Xem lịch">
                    {schedule.isError && !schedule.data ? (
                        <PanelMessage tone="error">Không tải được lịch hẹn.</PanelMessage>
                    ) : !schedule.data ? (
                        <PanelSkeleton height="h-40" />
                    ) : todayItems.length === 0 ? (
                        <PanelMessage>Hôm nay chưa có lịch hẹn nào.</PanelMessage>
                    ) : (
                        <DonutChart
                            rows={rows}
                            centerValue={count(todayItems.length)}
                            centerLabel="lịch hôm nay"
                            formatValue={count}
                            ariaLabel={`Lịch hôm nay: ${rows.map((row) => `${row.label} ${row.value}`).join(", ")}`}
                        />
                    )}
                </Panel>
                <Panel title="Lịch sắp tới" subtitle="5 lịch đã đặt gần nhất, trong 7 ngày tới" href="/admin/appointments?view=list" linkLabel="Tất cả lịch">
                    {schedule.isError && !schedule.data ? (
                        <PanelMessage tone="error">Không tải được lịch hẹn.</PanelMessage>
                    ) : !schedule.data ? (
                        <PanelSkeleton height="h-40" />
                    ) : (
                        <UpcomingList items={upcoming} today={today} />
                    )}
                </Panel>
            </div>
        </section>
    );
}
