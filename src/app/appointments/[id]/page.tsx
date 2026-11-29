"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { CalendarPlus, Clock3, DoorOpen, MapPin, NotebookPen, UserRound } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import AccountLayout from "../../../components/account/AccountLayout";
import { CancelInfo } from "../../../components/account/MyAppointmentsPage";
import AppointmentStatusBadge from "../../../components/booking/AppointmentStatusBadge";
import { useCustomerAppointmentDialogs } from "../../../components/booking/useCustomerAppointmentDialogs";
import { bookingQueryKeys } from "../../../hooks/useBooking";
import { useShopInfo } from "../../../hooks/useShopInfo";
import { appointmentWhen, googleCalendarUrl } from "../../../lib/bookingTime";
import { bookingErrorMessage, bookingService } from "../../../services/bookingService";
import { APPOINTMENT_SOURCE_LABEL } from "../../../types/booking";

/** Chi tiết một lịch hẹn (GET /appointments/:code). Đường dẫn này nằm trong email xác nhận lịch hẹn. */
export default function AppointmentDetailPage() {
    const params = useParams<{ id?: string | string[] }>();
    const code = decodeURIComponent((Array.isArray(params.id) ? params.id[0] : params.id) || "");
    const { data: shopInfo } = useShopInfo();
    const { openReschedule, openCancel, dialogs } = useCustomerAppointmentDialogs();
    const detailQuery = useQuery({
        queryKey: bookingQueryKeys.appointment(code),
        queryFn: () => bookingService.get(code),
        enabled: Boolean(code),
        retry: false,
    });
    const item = detailQuery.data;
    const location = shopInfo ? [shopInfo.shop.name, shopInfo.shop.address].filter(Boolean).join(", ") : "";

    return (
        <AccountLayout title="Chi tiết lịch hẹn" subtitle={code ? `Mã lịch hẹn ${code}` : ""}>
            <Link href="/account/appointments" className="text-sm font-semibold text-[#B14063] hover:underline">
                ← Tất cả lịch hẹn
            </Link>
            {detailQuery.isError ? (
                <div role="alert" className="mt-4 rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">
                    {bookingErrorMessage(detailQuery.error, "Không tải được lịch hẹn. Bạn thử tải lại trang nhé.")}
                </div>
            ) : !item ? (
                <div className="mt-4 h-40 rounded-2xl bg-[#FFF7FA] motion-safe:animate-pulse" aria-busy="true" />
            ) : (
                <section className="mt-4 rounded-2xl border border-[#F4DEE6] bg-white p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                            <h2 className="text-lg font-bold text-[#2B1B24]">{item.serviceName}</h2>
                            <p className="mt-0.5 text-xs text-[#7A6A70]">
                                Đặt qua {APPOINTMENT_SOURCE_LABEL[item.source]}
                            </p>
                        </div>
                        <AppointmentStatusBadge status={item.status} />
                    </div>
                    <dl className="mt-4 grid gap-3 text-sm text-[#2B1B24] sm:grid-cols-2">
                        <DetailRow icon={Clock3} label="Thời gian">
                            {appointmentWhen(item.startsAt, item.endsAt)}
                            {item.durationMinutes ? ` (${item.durationMinutes} phút)` : ""}
                        </DetailRow>
                        {item.roomName ? (
                            <DetailRow icon={DoorOpen} label="Phòng">
                                {item.roomName}
                            </DetailRow>
                        ) : null}
                        <DetailRow icon={UserRound} label="Khách hàng">
                            {item.customerName || "--"}
                            {item.customerPhone ? ` · ${item.customerPhone}` : ""}
                        </DetailRow>
                        {location ? (
                            <DetailRow icon={MapPin} label="Địa điểm" wide>
                                {location}
                                {shopInfo?.shop.mapsUrl ? (
                                    <a
                                        href={shopInfo.shop.mapsUrl}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="ml-2 font-semibold text-[#B14063] hover:underline">
                                        Chỉ đường
                                    </a>
                                ) : null}
                            </DetailRow>
                        ) : null}
                        {item.note ? (
                            <DetailRow icon={NotebookPen} label="Ghi chú" wide>
                                {item.note}
                            </DetailRow>
                        ) : null}
                    </dl>
                    <CancelInfo item={item} />
                    <div className="mt-5 flex flex-wrap gap-2">
                        {item.status === "confirmed" ? (
                            <a
                                href={googleCalendarUrl({
                                    title: `${item.serviceName} – ${shopInfo?.shop.name || "Lịch hẹn tư vấn"}`,
                                    startsAt: item.startsAt,
                                    endsAt: item.endsAt || item.startsAt,
                                    details: `Mã lịch hẹn: ${item.code}`,
                                    location,
                                })}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-2 rounded-full bg-[#F06C98] px-4 py-2 text-sm font-semibold text-white outline-none hover:bg-[#D84478] focus-visible:ring-2 focus-visible:ring-[#F06C98] focus-visible:ring-offset-2">
                                <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                                Thêm vào Google Calendar
                            </a>
                        ) : null}
                        {item.canReschedule ? (
                            <button
                                type="button"
                                onClick={() => openReschedule(item)}
                                className="rounded-full border border-[#FFD4E1] px-4 py-2 text-sm font-semibold text-[#2B1B24] outline-none hover:bg-[#FFF0F5] focus-visible:ring-2 focus-visible:ring-[#F06C98]">
                                Đổi giờ
                            </button>
                        ) : null}
                        {item.canCancel ? (
                            <button
                                type="button"
                                onClick={() => openCancel(item)}
                                className="rounded-full border border-[#FFD4E1] px-4 py-2 text-sm font-semibold text-[#B14063] outline-none hover:bg-[#FFF0F5] focus-visible:ring-2 focus-visible:ring-[#F06C98]">
                                Huỷ lịch
                            </button>
                        ) : null}
                    </div>
                    {item.status === "confirmed" && !item.canCancel ? (
                        <p className="mt-3 text-xs text-[#7A6A70]">
                            Đã quá thời hạn đổi / huỷ trên website. Cần thay đổi, bạn gọi hotline
                            {shopInfo?.shop.hotline ? ` ${shopInfo.shop.hotline}` : " của cửa hàng"} nhé.
                        </p>
                    ) : null}
                </section>
            )}
            {dialogs}
        </AccountLayout>
    );
}

function DetailRow({
    icon: Icon,
    label,
    wide,
    children,
}: {
    icon: LucideIcon;
    label: string;
    wide?: boolean;
    children: ReactNode;
}) {
    return (
        <div className={`flex items-start gap-2 ${wide ? "sm:col-span-2" : ""}`}>
            <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[#F999B7]" aria-hidden="true" />
            <div className="min-w-0">
                <dt className="text-xs text-[#7A6A70]">{label}</dt>
                <dd className="break-words">{children}</dd>
            </div>
        </div>
    );
}
