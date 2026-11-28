"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { CalendarPlus, Clock3, MapPin, UserRound } from "lucide-react";
import AccountLayout from "../../../components/account/AccountLayout";
import { AppointmentStatusBadge } from "../../../components/account/MyAppointmentsPage";
import {
    fetchAppointment,
    type AppointmentDetail,
} from "../../../services/chatAccountService";
import { ChatApiError } from "../../../services/chatbotService";
import { openChat } from "../../../lib/chatEvents";

/** Chi tiết một lịch hẹn. Đường dẫn này nằm trong email xác nhận lịch hẹn trợ lý gửi khách. */
export default function AppointmentDetailPage() {
    const params = useParams<{ id?: string | string[] }>();
    const id = Array.isArray(params.id) ? params.id[0] : params.id;
    const [item, setItem] = useState<AppointmentDetail | null>(null);
    const [error, setError] = useState("");

    useEffect(() => {
        if (!id) return;
        let alive = true;
        fetchAppointment(id)
            .then((detail) => {
                if (alive) setItem(detail);
            })
            .catch((requestError) => {
                if (!alive) return;
                setError(
                    requestError instanceof ChatApiError && requestError.status === 404
                        ? "Không tìm thấy lịch hẹn này trong tài khoản của bạn."
                        : "Không tải được lịch hẹn. Bạn thử tải lại trang nhé.",
                );
            });
        return () => {
            alive = false;
        };
    }, [id]);

    return (
        <AccountLayout title="Chi tiết lịch hẹn" subtitle={id ? `Mã lịch hẹn ${id}` : ""}>
            <Link href="/account/appointments" className="text-sm font-semibold text-[#B14063] hover:underline">
                ← Tất cả lịch hẹn
            </Link>
            {error ? (
                <div className="mt-4 rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">
                    {error}
                </div>
            ) : !item ? (
                <div className="mt-4 h-40 animate-pulse rounded-2xl bg-[#FFF7FA]" />
            ) : (
                <section className="mt-4 rounded-2xl border border-[#F4DEE6] bg-white p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                        <h2 className="text-lg font-bold text-[#2B1B24]">{item.service}</h2>
                        <AppointmentStatusBadge status={item.status} />
                    </div>
                    <dl className="mt-4 grid gap-3 text-sm text-[#2B1B24] sm:grid-cols-2">
                        <div className="flex items-start gap-2">
                            <Clock3 className="mt-0.5 h-4 w-4 text-[#F999B7]" />
                            <div>
                                <dt className="text-xs text-[#7A6A70]">Thời gian</dt>
                                <dd>
                                    {item.timeLabel}, {item.weekday} {item.dateLabel}
                                    {item.minutes ? ` (${item.minutes} phút)` : ""}
                                </dd>
                            </div>
                        </div>
                        <div className="flex items-start gap-2">
                            <UserRound className="mt-0.5 h-4 w-4 text-[#F999B7]" />
                            <div>
                                <dt className="text-xs text-[#7A6A70]">Khách hàng</dt>
                                <dd>{item.customerName}</dd>
                            </div>
                        </div>
                        {item.location ? (
                            <div className="flex items-start gap-2 sm:col-span-2">
                                <MapPin className="mt-0.5 h-4 w-4 text-[#F999B7]" />
                                <div>
                                    <dt className="text-xs text-[#7A6A70]">Địa điểm</dt>
                                    <dd>
                                        {item.location}
                                        {item.mapsUrl ? (
                                            <a
                                                href={item.mapsUrl}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="ml-2 font-semibold text-[#B14063] hover:underline">
                                                Chỉ đường
                                            </a>
                                        ) : null}
                                    </dd>
                                </div>
                            </div>
                        ) : null}
                    </dl>
                    {item.note ? (
                        <p className="mt-4 rounded-xl bg-[#FFF7FA] px-3 py-2 text-sm text-[#7A6A70]">
                            Ghi chú: {item.note}
                        </p>
                    ) : null}
                    <div className="mt-5 flex flex-wrap gap-2">
                        {item.calendarUrl && item.status === "confirmed" ? (
                            <a
                                href={item.calendarUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-2 rounded-full bg-[#F999B7] px-4 py-2 text-sm font-semibold text-white hover:bg-[#f27fa4]">
                                <CalendarPlus className="h-4 w-4" />
                                Thêm vào Google Calendar
                            </a>
                        ) : null}
                        {item.status === "confirmed" ? (
                            <>
                                <button
                                    type="button"
                                    onClick={() => openChat({ draft: `Mình muốn đổi lịch hẹn ${item.id}` })}
                                    className="rounded-full border border-[#FFD4E1] px-4 py-2 text-sm font-semibold text-[#2B1B24] hover:bg-[#FFF0F5]">
                                    Đổi lịch
                                </button>
                                <button
                                    type="button"
                                    onClick={() => openChat({ draft: `Mình muốn huỷ lịch hẹn ${item.id}` })}
                                    className="rounded-full border border-[#FFD4E1] px-4 py-2 text-sm font-semibold text-[#B14063] hover:bg-[#FFF0F5]">
                                    Huỷ lịch
                                </button>
                            </>
                        ) : null}
                    </div>
                </section>
            )}
        </AccountLayout>
    );
}
