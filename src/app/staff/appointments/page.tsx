"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
    CalendarCheck2,
    CalendarClock,
    CalendarX2,
    ChevronLeft,
    ChevronRight,
    ClipboardList,
    RefreshCw,
} from "lucide-react";
import AdminFilterBar from "../../../components/admin/AdminFilterBar";
import ConfirmDialog from "../../../components/admin/ConfirmDialog";
import StatCard from "../../../components/admin/StatCard";
import AppointmentStatusBadge from "../../../components/booking/AppointmentStatusBadge";
import RescheduleDialog from "../../../components/booking/RescheduleDialog";
import OrderReasonDialog from "../../../components/orders/OrderReasonDialog";
import { appointmentWhen, displayDate, shiftDate, vietnamToday, vnTimeOf } from "../../../lib/bookingTime";
import { bookingErrorMessage, staffBookingService } from "../../../services/bookingService";
import {
    APPOINTMENT_REASON_MAX,
    APPOINTMENT_REASON_MIN,
    APPOINTMENT_SOURCE_LABEL,
    type Appointment,
} from "../../../types/booking";

const TOAST_OPTIONS = { duration: 1500 };
// Thông báo lỗi nghiệp vụ khá dài (ví dụ "chưa tới giờ hẹn..."), để lâu hơn cho nhân viên kịp đọc.
const ERROR_TOAST_OPTIONS = { duration: 5000 };

type Outcome = "complete" | "no_show";
const OUTCOME_COPY: Record<Outcome, { button: string; title: string; done: string }> = {
    complete: { button: "Hoàn thành", title: "Xác nhận khách đã đến và buổi tư vấn đã xong?", done: "Đã chốt: khách đã đến." },
    no_show: { button: "Không đến", title: "Xác nhận khách không đến?", done: "Đã chốt: khách không đến." },
};

const startedAt = (item: Appointment, now: number) => {
    const start = new Date(item.startsAt).getTime();
    return !Number.isNaN(start) && now >= start;
};

const cancelledByLabel = (item: Appointment) =>
    item.cancelledBy === "staff" ? "Cửa hàng huỷ" : item.cancelledBy === "customer" ? "Khách huỷ" : "Đã huỷ";

export default function StaffAppointmentsPage() {
    const [date, setDate] = useState(() => vietnamToday());
    const [appointments, setAppointments] = useState<Appointment[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [now, setNow] = useState(() => Date.now());
    const [outcome, setOutcome] = useState<{ appointment: Appointment; action: Outcome } | null>(null);
    const [rescheduling, setRescheduling] = useState<Appointment | null>(null);
    const [cancelling, setCancelling] = useState<Appointment | null>(null);
    const [dialogError, setDialogError] = useState("");
    const [saving, setSaving] = useState(false);
    // Đổi ngày liên tục thì chỉ nhận kết quả của lần tải mới nhất.
    const requestRef = useRef(0);

    const loadAppointments = useCallback(async () => {
        const requestId = ++requestRef.current;
        try {
            setLoading(true);
            setError("");
            const response = await staffBookingService.list(date);
            if (requestId === requestRef.current) setAppointments(response.items);
        } catch (requestError) {
            if (requestId !== requestRef.current) return;
            setAppointments([]);
            setError(bookingErrorMessage(requestError, "Không tải được lịch hẹn."));
        } finally {
            if (requestId === requestRef.current) {
                setLoading(false);
                setNow(Date.now());
            }
        }
    }, [date]);

    useEffect(() => {
        void loadAppointments();
    }, [loadAppointments]);

    // Nút Hoàn thành / Không đến hiện từ giờ hẹn trở đi: cập nhật mốc "bây giờ" mỗi phút.
    useEffect(() => {
        const timer = window.setInterval(() => setNow(Date.now()), 60_000);
        return () => window.clearInterval(timer);
    }, []);

    const stats = useMemo(
        () => ({
            total: appointments.length,
            confirmed: appointments.filter((item) => item.status === "confirmed").length,
            completed: appointments.filter((item) => item.status === "completed").length,
            noShow: appointments.filter((item) => item.status === "no_show").length,
            cancelled: appointments.filter((item) => item.status === "cancelled").length,
        }),
        [appointments],
    );

    /** Gửi một thao tác; tải lại danh sách cả khi lỗi (lịch có thể vừa được người khác chốt hoặc khách vừa huỷ). */
    const runAction = async (
        appointment: Appointment,
        payload: Parameters<typeof staffBookingService.update>[1],
        done: string,
        closeDialog: () => void,
        showErrorInDialog: boolean,
    ) => {
        try {
            setSaving(true);
            setDialogError("");
            await staffBookingService.update(appointment.code, payload);
            toast.success(done, TOAST_OPTIONS);
            closeDialog();
        } catch (requestError) {
            const message = bookingErrorMessage(requestError, "Không cập nhật được lịch hẹn.");
            if (showErrorInDialog) setDialogError(message);
            else {
                toast.error(message, ERROR_TOAST_OPTIONS);
                closeDialog();
            }
        } finally {
            setSaving(false);
            void loadAppointments();
        }
    };

    const today = vietnamToday();

    const actionsFor = (item: Appointment, layout: "row" | "card") => {
        if (item.status !== "confirmed") {
            return layout === "row" ? <p className="text-right text-xs text-[#7A6A70]">--</p> : null;
        }
        const canSettle = startedAt(item, now);
        const base = "rounded-xl px-3 py-2 text-xs font-semibold outline-none focus-visible:ring-2 focus-visible:ring-[#F999B7] disabled:opacity-60";
        return (
            <div className={`flex flex-wrap gap-2 ${layout === "row" ? "justify-end" : ""}`}>
                {canSettle ? (
                    <>
                        <button
                            type="button"
                            disabled={saving}
                            onClick={() => setOutcome({ appointment: item, action: "complete" })}
                            className={`${base} bg-emerald-50 text-emerald-700 hover:bg-emerald-100`}>
                            {OUTCOME_COPY.complete.button}
                        </button>
                        <button
                            type="button"
                            disabled={saving}
                            onClick={() => setOutcome({ appointment: item, action: "no_show" })}
                            className={`${base} bg-amber-50 text-amber-700 hover:bg-amber-100`}>
                            {OUTCOME_COPY.no_show.button}
                        </button>
                    </>
                ) : null}
                <button
                    type="button"
                    disabled={saving}
                    onClick={() => {
                        setDialogError("");
                        setRescheduling(item);
                    }}
                    className={`${base} border border-[#EADDE2] bg-white text-[#2B1B24] hover:bg-[#FFF7FA]`}>
                    Đổi giờ
                </button>
                <button
                    type="button"
                    disabled={saving}
                    onClick={() => {
                        setDialogError("");
                        setCancelling(item);
                    }}
                    className={`${base} border border-[#FFD4E1] bg-white text-[#BE123C] hover:bg-[#FFF1F2]`}>
                    Huỷ
                </button>
            </div>
        );
    };

    const statusCell = (item: Appointment) => (
        <div className="space-y-1">
            <AppointmentStatusBadge status={item.status} />
            {item.status === "cancelled" ? (
                <p className="text-xs text-[#7A6A70]" title={item.cancelReason || undefined}>
                    {cancelledByLabel(item)}
                    {item.cancelReason ? `: ${item.cancelReason}` : ""}
                </p>
            ) : null}
        </div>
    );

    return (
        <div className="min-w-0 space-y-6">
            <div>
                <h1 className="text-3xl font-bold text-[#2B1B24]">Lịch hẹn tư vấn</h1>
                <p className="mt-2 text-sm text-[#7A6A70]">
                    Lịch khách đặt trên website và qua trợ lý AI. Chốt Hoàn thành / Không đến từ giờ hẹn trở đi; đổi giờ hoặc huỷ
                    cần ghi lý do (khách nhận email báo).
                </p>
            </div>

            {error ? <p role="alert" className="rounded-2xl border border-[#FFD4E1] bg-white p-4 text-sm text-[#E11D48]">{error}</p> : null}

            <section className="grid min-w-0 grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-5">
                <StatCard label="Tổng lịch trong ngày" value={String(stats.total)} icon={ClipboardList} />
                <StatCard label="Đã đặt" value={String(stats.confirmed)} icon={CalendarClock} />
                <StatCard label="Đã đến" value={String(stats.completed)} icon={CalendarCheck2} />
                <StatCard label="Không đến" value={String(stats.noShow)} icon={CalendarX2} />
                <StatCard label="Đã huỷ" value={String(stats.cancelled)} icon={CalendarX2} />
            </section>

            <AdminFilterBar>
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => setDate((value) => shiftDate(value, -1))}
                        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#EADDE2] bg-white text-[#2B1B24]"
                        aria-label="Ngày trước">
                        <ChevronLeft size={18} />
                    </button>
                    <input
                        type="date"
                        value={date}
                        onChange={(event) => {
                            if (event.target.value) setDate(event.target.value);
                        }}
                        className="admin-input"
                        aria-label="Chọn ngày xem lịch hẹn"
                    />
                    <button
                        type="button"
                        onClick={() => setDate((value) => shiftDate(value, 1))}
                        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#EADDE2] bg-white text-[#2B1B24]"
                        aria-label="Ngày sau">
                        <ChevronRight size={18} />
                    </button>
                </div>
                <button
                    type="button"
                    onClick={() => setDate(vietnamToday())}
                    disabled={date === today}
                    className="h-12 rounded-xl border border-[#F999B7] bg-white px-5 font-semibold text-[#F999B7] disabled:opacity-60">
                    Hôm nay
                </button>
                <button
                    type="button"
                    onClick={() => void loadAppointments()}
                    disabled={loading}
                    className="flex h-12 items-center justify-center gap-2 rounded-xl bg-[#F999B7] px-5 font-semibold text-white disabled:opacity-60">
                    <RefreshCw size={16} />
                    Tải lại
                </button>
            </AdminFilterBar>

            <section className="overflow-hidden rounded-[20px] border border-[#FFE3EC] bg-white shadow-[0_16px_38px_rgba(43,27,36,0.04)]">
                <div className="border-b border-[#FFE3EC] px-5 py-4 text-sm font-semibold text-[#2B1B24]">
                    Lịch ngày {displayDate(date)}
                    {date === today ? <span className="ml-2 text-[#F999B7]">(hôm nay)</span> : null}
                </div>

                {/* Bảng trên màn hình rộng */}
                <div className="hidden overflow-x-auto lg:block">
                    <table className="w-full min-w-[1000px] table-fixed text-left text-sm">
                        <colgroup>
                            <col style={{ width: "100px" }} />
                            <col style={{ width: "160px" }} />
                            <col style={{ width: "200px" }} />
                            <col style={{ width: "210px" }} />
                            <col style={{ width: "150px" }} />
                            <col />
                        </colgroup>
                        <thead className="bg-[#FFF7FA] text-xs uppercase text-[#7A6A70]">
                            <tr>
                                <th className="px-4 py-4">Giờ</th>
                                <th className="px-4 py-4">Mã lịch</th>
                                <th className="px-4 py-4">Dịch vụ</th>
                                <th className="px-4 py-4">Khách hàng</th>
                                <th className="px-4 py-4">Trạng thái</th>
                                <th className="px-4 py-4 text-right">Thao tác</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F5E5EC]">
                            {loading ? (
                                <tr><td colSpan={6} className="py-12 text-center text-[#7A6A70]">Đang tải lịch hẹn...</td></tr>
                            ) : appointments.length ? (
                                appointments.map((item) => (
                                    <tr key={item.code} className="align-top hover:bg-[#FFF9FB]">
                                        <td className="px-4 py-4">
                                            <p className="font-bold tabular-nums text-[#2B1B24]">
                                                {vnTimeOf(item.startsAt) || "--"}
                                                {item.endsAt ? <span className="font-normal text-[#7A6A70]"> – {vnTimeOf(item.endsAt)}</span> : null}
                                            </p>
                                            {item.durationMinutes ? <p className="text-xs text-[#7A6A70]">{item.durationMinutes} phút</p> : null}
                                        </td>
                                        <td className="px-4 py-4">
                                            <p className="truncate font-bold text-[#FF4F8B]" title={item.code}>{item.code}</p>
                                            <p className="text-xs text-[#7A6A70]">{APPOINTMENT_SOURCE_LABEL[item.source]}</p>
                                        </td>
                                        <td className="px-4 py-4">
                                            <p className="line-clamp-2 font-semibold text-[#2B1B24]" title={item.serviceName}>{item.serviceName}</p>
                                            {item.note ? <p className="line-clamp-2 text-xs text-[#7A6A70]" title={item.note}>Ghi chú: {item.note}</p> : null}
                                        </td>
                                        <td className="px-4 py-4">
                                            <p className="truncate font-semibold text-[#2B1B24]" title={item.customerName}>{item.customerName || "--"}</p>
                                            <p className="truncate text-xs text-[#574650]">
                                                {item.customerPhone ? <a href={`tel:${item.customerPhone}`} className="hover:underline">{item.customerPhone}</a> : "Chưa có SĐT"}
                                            </p>
                                            <p className="truncate text-xs text-[#7A6A70]" title={item.customerEmail || undefined}>{item.customerEmail || "--"}</p>
                                        </td>
                                        <td className="px-4 py-4">{statusCell(item)}</td>
                                        <td className="px-4 py-4">{actionsFor(item, "row")}</td>
                                    </tr>
                                ))
                            ) : (
                                <tr><td colSpan={6} className="py-12 text-center text-[#7A6A70]">Không có lịch hẹn nào trong ngày này.</td></tr>
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Thẻ trên mobile / tablet */}
                <ul className="divide-y divide-[#F5E5EC] lg:hidden">
                    {loading ? (
                        <li className="py-12 text-center text-sm text-[#7A6A70]">Đang tải lịch hẹn...</li>
                    ) : appointments.length ? (
                        appointments.map((item) => (
                            <li key={item.code} className="space-y-2 px-4 py-4">
                                <div className="flex items-start justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="text-lg font-bold tabular-nums text-[#2B1B24]">
                                            {vnTimeOf(item.startsAt)}
                                            {item.endsAt ? <span className="text-sm font-normal text-[#7A6A70]"> – {vnTimeOf(item.endsAt)}</span> : null}
                                        </p>
                                        <p className="text-xs font-semibold text-[#FF4F8B]">
                                            {item.code} · {APPOINTMENT_SOURCE_LABEL[item.source]}
                                        </p>
                                    </div>
                                    {statusCell(item)}
                                </div>
                                <p className="text-sm font-semibold text-[#2B1B24]">{item.serviceName}</p>
                                <p className="text-sm text-[#574650]">
                                    {item.customerName || "--"}
                                    {item.customerPhone ? (
                                        <>
                                            {" · "}
                                            <a href={`tel:${item.customerPhone}`} className="font-semibold text-[#B14063]">{item.customerPhone}</a>
                                        </>
                                    ) : null}
                                </p>
                                {item.note ? <p className="text-xs text-[#7A6A70]">Ghi chú: {item.note}</p> : null}
                                {actionsFor(item, "card")}
                            </li>
                        ))
                    ) : (
                        <li className="py-12 text-center text-sm text-[#7A6A70]">Không có lịch hẹn nào trong ngày này.</li>
                    )}
                </ul>
            </section>

            <ConfirmDialog
                open={Boolean(outcome)}
                title={outcome ? OUTCOME_COPY[outcome.action].title : ""}
                description={
                    outcome
                        ? `${outcome.appointment.code} · ${appointmentWhen(outcome.appointment.startsAt, outcome.appointment.endsAt)} · ${outcome.appointment.customerName}. Sau khi chốt, khách thấy trạng thái này trong trang lịch hẹn và không đổi lại được.`
                        : undefined
                }
                confirmLabel={outcome ? OUTCOME_COPY[outcome.action].button : "Xác nhận"}
                danger={outcome?.action === "no_show"}
                isLoading={saving}
                onConfirm={() => {
                    if (!outcome) return;
                    void runAction(outcome.appointment, { action: outcome.action }, OUTCOME_COPY[outcome.action].done, () => setOutcome(null), false);
                }}
                onClose={() => setOutcome(null)}
            />

            <RescheduleDialog
                appointment={rescheduling}
                requireReason
                submitting={saving}
                error={dialogError}
                onClose={() => setRescheduling(null)}
                onSubmit={(startsAt, reason) => {
                    if (!rescheduling) return;
                    void runAction(
                        rescheduling,
                        { action: "reschedule", startsAt, reason },
                        `Đã đổi giờ lịch ${rescheduling.code}.`,
                        () => setRescheduling(null),
                        true,
                    );
                }}
            />

            <OrderReasonDialog
                open={Boolean(cancelling)}
                title={cancelling ? `Huỷ lịch ${cancelling.code}?` : ""}
                description={
                    cancelling
                        ? `${cancelling.serviceName} · ${appointmentWhen(cancelling.startsAt, cancelling.endsAt)} · ${cancelling.customerName}. Khách sẽ nhận email báo huỷ kèm lý do.`
                        : undefined
                }
                confirmLabel="Huỷ lịch"
                reasonRequired
                minLength={APPOINTMENT_REASON_MIN}
                maxLength={APPOINTMENT_REASON_MAX}
                placeholder="Lý do huỷ (khách sẽ đọc được), ít nhất 3 ký tự"
                submitting={saving}
                error={dialogError}
                onClose={() => setCancelling(null)}
                onSubmit={(reason) => {
                    if (!cancelling) return;
                    void runAction(cancelling, { action: "cancel", reason }, `Đã huỷ lịch ${cancelling.code}.`, () => setCancelling(null), true);
                }}
            />
        </div>
    );
}
