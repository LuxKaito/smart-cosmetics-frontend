"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { Bell, CalendarClock, ChevronRight, ClipboardCheck, HandCoins } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { vietnamToday, vnDateOf } from "../../lib/bookingTime";
import type { User } from "../../types/auth";
import { adminOrdersHref } from "../orders/orderStatus";
import { useStaffSchedule } from "../staff/schedule/useStaffSchedule";
import { userCan } from "./adminNav";
import { dashboardScheduleRange, usePendingConfirmationOrders, useRefundRequiredCount } from "./dashboard/dashboardQueries";

interface AlertRow {
    key: string;
    count: number;
    label: string;
    href: string;
    icon: LucideIcon;
}

/**
 * Chuông "Cần xử lý" bên phải dải đầu trang (theo `alerts-bell` của CN1N). Dự án chưa có hệ thống thông báo, nên chuông
 * chỉ gom các việc đang chờ lấy từ API thật, theo quyền: đơn chờ xác nhận, đơn cần hoàn tiền, lịch hẹn hôm nay chưa
 * diễn ra. Không có quyền nào hoặc không có việc thì chỉ hiện chuông, không có số.
 */
export default function AdminAlertsBell({ user }: { user: User }) {
    const permissions = user.permissions ?? [];
    const seesOrders = userCan(permissions, "order.get_all");
    const seesAppointments = userCan(permissions, "appointment.manage");
    const today = vietnamToday();

    const pending = usePendingConfirmationOrders(seesOrders);
    const refunds = useRefundRequiredCount(seesOrders);
    const range = dashboardScheduleRange(today);
    const schedule = useStaffSchedule(range.from, range.to, seesAppointments);

    const [open, setOpen] = useState(false);
    const panelId = useId();
    const rootRef = useRef<HTMLDivElement>(null);
    const buttonRef = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        if (!open) return;
        const closeOnOutside = (event: PointerEvent) => {
            if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
        };
        const closeOnEscape = (event: KeyboardEvent) => {
            if (event.key !== "Escape") return;
            setOpen(false);
            buttonRef.current?.focus();
        };
        document.addEventListener("pointerdown", closeOnOutside);
        document.addEventListener("keydown", closeOnEscape);
        return () => {
            document.removeEventListener("pointerdown", closeOnOutside);
            document.removeEventListener("keydown", closeOnEscape);
        };
    }, [open]);

    const now = Date.now();
    const upcomingToday =
        schedule.data?.items.filter(
            (item) => item.status === "confirmed" && vnDateOf(item.startsAt) === today && new Date(item.startsAt).getTime() > now,
        ).length ?? 0;

    const rows: AlertRow[] = [
        {
            key: "pending",
            count: pending.data?.pagination.total ?? 0,
            label: "đơn chờ xác nhận",
            href: adminOrdersHref({ status: "PENDING_CONFIRMATION" }),
            icon: ClipboardCheck,
        },
        {
            key: "refund",
            count: refunds.data ?? 0,
            label: "đơn cần hoàn tiền",
            href: adminOrdersHref({ payment: "refund" }),
            icon: HandCoins,
        },
        {
            key: "appointments",
            count: upcomingToday,
            label: "lịch hẹn còn lại hôm nay",
            href: "/admin/appointments",
            icon: CalendarClock,
        },
    ].filter((row) => row.count > 0);
    const total = rows.reduce((sum, row) => sum + row.count, 0);

    return (
        <div ref={rootRef} className="relative">
            <button
                ref={buttonRef}
                type="button"
                aria-label={total > 0 ? `Cần xử lý: ${total} việc` : "Cần xử lý"}
                aria-expanded={open}
                aria-controls={open ? panelId : undefined}
                onClick={() => setOpen((value) => !value)}
                className="relative flex size-11 items-center justify-center rounded-full text-[#2B1B24] outline-none transition-colors hover:bg-white/80 focus-visible:ring-2 focus-visible:ring-[#F06C98]">
                <Bell size={21} aria-hidden="true" />
                {total > 0 ? (
                    <span
                        aria-hidden="true"
                        className="absolute right-1 top-1 min-w-[18px] rounded-full bg-[#BE123C] px-1 py-0.5 text-center text-[10px] font-bold leading-none text-white">
                        {total > 99 ? "99+" : total}
                    </span>
                ) : null}
            </button>

            {open ? (
                <div
                    id={panelId}
                    role="region"
                    aria-label="Cần xử lý"
                    className="absolute right-0 top-full z-40 mt-2 w-[min(20rem,calc(100vw-2rem))] rounded-xl border border-[#F6DCE6] bg-white p-2 shadow-[0_18px_42px_rgba(43,27,36,0.14)]">
                    <p className="px-2 pb-1.5 pt-1 text-xs font-semibold uppercase tracking-wider text-[#8C7A82]">Cần xử lý</p>
                    {rows.length ? (
                        <ul className="space-y-0.5">
                            {rows.map((row) => {
                                const Icon = row.icon;
                                return (
                                    <li key={row.key}>
                                        <Link
                                            href={row.href}
                                            onClick={() => setOpen(false)}
                                            className="flex items-center gap-3 rounded-lg px-2 py-2.5 text-sm text-[#2B1B24] outline-none transition-colors hover:bg-[#FFF5F8] focus-visible:ring-2 focus-visible:ring-[#F06C98]">
                                            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#FFF0F5] text-[#B14063]">
                                                <Icon size={16} aria-hidden="true" />
                                            </span>
                                            <span className="min-w-0 flex-1">
                                                <strong className="tabular-nums">{row.count.toLocaleString("vi-VN")}</strong> {row.label}
                                            </span>
                                            <ChevronRight size={15} aria-hidden="true" className="text-[#8C7A82]" />
                                        </Link>
                                    </li>
                                );
                            })}
                        </ul>
                    ) : (
                        <p className="px-2 py-3 text-sm text-[#7A6A70]">Không có việc nào đang chờ.</p>
                    )}
                </div>
            ) : null}
        </div>
    );
}
