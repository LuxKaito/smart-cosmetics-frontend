"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { CalendarCheck2, CalendarClock, CalendarX2, ChevronLeft, ChevronRight, ClipboardList, RefreshCw } from "lucide-react";
import AdminFilterBar from "../../../components/admin/AdminFilterBar";
import ConfirmDialog from "../../../components/admin/ConfirmDialog";
import StatCard from "../../../components/admin/StatCard";
import { AppointmentStatusBadge } from "../../../components/account/MyAppointmentsPage";
import { staffAppointmentService, vietnamToday } from "../../../services/staffAppointmentService";
import type { StaffAppointment, StaffAppointmentOutcome } from "../../../types/staff";

const TOAST_OPTIONS = { duration: 1000 };
// Thông báo lỗi của trợ lý AI khá dài (ví dụ "chưa tới giờ hẹn..."), để lâu hơn cho nhân viên kịp đọc.
const ERROR_TOAST_OPTIONS = { duration: 5000 };

const OUTCOME_COPY: Record<StaffAppointmentOutcome, { button: string; title: string; done: string }> = {
    completed: { button: "Đã đến", title: "Xác nhận khách đã đến?", done: "Đã đánh dấu khách đã đến." },
    no_show: { button: "Không đến", title: "Xác nhận khách không đến?", done: "Đã đánh dấu khách không đến." },
};

/** Cộng/trừ ngày trên chuỗi YYYY-MM-DD, tính theo UTC để không lệch vì múi giờ của máy. */
const shiftDate = (value: string, days: number) => {
    const [year, month, day] = value.split("-").map(Number);
    return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
};

/** YYYY-MM-DD -> dd/mm/yyyy để hiển thị. */
const displayDate = (value: string) => value.split("-").reverse().join("/");

export default function StaffAppointmentsPage() {
    const [date, setDate] = useState(() => vietnamToday());
    const [appointments, setAppointments] = useState<StaffAppointment[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [pending, setPending] = useState<{ appointment: StaffAppointment; outcome: StaffAppointmentOutcome } | null>(null);
    const [saving, setSaving] = useState(false);
    // Đổi ngày liên tục thì chỉ nhận kết quả của lần tải mới nhất.
    const requestRef = useRef(0);

    const loadAppointments = useCallback(async () => {
        const requestId = ++requestRef.current;
        try {
            setLoading(true);
            setError("");
            const response = await staffAppointmentService.list(date);
            if (requestId === requestRef.current) setAppointments(response.items);
        } catch (requestError) {
            if (requestId !== requestRef.current) return;
            setAppointments([]);
            setError(requestError instanceof Error ? requestError.message : "Không tải được lịch hẹn.");
        } finally {
            if (requestId === requestRef.current) setLoading(false);
        }
    }, [date]);

    useEffect(() => {
        void loadAppointments();
    }, [loadAppointments]);

    const stats = useMemo(
        () => ({
            total: appointments.length,
            confirmed: appointments.filter((item) => item.status === "confirmed").length,
            completed: appointments.filter((item) => item.status === "completed").length,
            noShow: appointments.filter((item) => item.status === "no_show").length,
        }),
        [appointments],
    );

    const submitOutcome = async () => {
        if (!pending) return;
        const { appointment, outcome } = pending;
        try {
            setSaving(true);
            await staffAppointmentService.updateStatus(appointment.id, outcome);
            toast.success(OUTCOME_COPY[outcome].done, TOAST_OPTIONS);
        } catch (requestError) {
            toast.error(
                requestError instanceof Error ? requestError.message : "Không cập nhật được lịch hẹn.",
                ERROR_TOAST_OPTIONS,
            );
        } finally {
            setSaving(false);
            setPending(null);
            // Tải lại cả khi lỗi: lịch có thể vừa được người khác chốt hoặc khách vừa huỷ.
            void loadAppointments();
        }
    };

    const today = vietnamToday();

    return (
        <div className="min-w-0 space-y-6">
            <div>
                <h1 className="text-3xl font-bold text-[#2B1B24]">Lịch hẹn tư vấn</h1>
                <p className="mt-2 text-sm text-[#7A6A70]">
                    Lịch soi da, tư vấn routine khách đặt qua trợ lý AI. Đánh dấu khách đã đến hoặc không đến sau giờ hẹn.
                </p>
            </div>

            {error ? <p className="rounded-2xl border border-[#FFD4E1] bg-white p-4 text-sm text-[#E11D48]">{error}</p> : null}

            <section className="grid min-w-0 gap-4 md:grid-cols-2 xl:grid-cols-4">
                <StatCard label="Tổng lịch trong ngày" value={String(stats.total)} icon={ClipboardList} />
                <StatCard label="Đã đặt" value={String(stats.confirmed)} icon={CalendarClock} />
                <StatCard label="Đã đến" value={String(stats.completed)} icon={CalendarCheck2} />
                <StatCard label="Không đến" value={String(stats.noShow)} icon={CalendarX2} />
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
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[1080px] table-fixed text-left text-sm">
                        <colgroup>
                            <col style={{ width: "140px" }} />
                            <col style={{ width: "150px" }} />
                            <col style={{ width: "220px" }} />
                            <col style={{ width: "190px" }} />
                            <col style={{ width: "120px" }} />
                            <col style={{ width: "70px" }} />
                            <col style={{ width: "120px" }} />
                            <col style={{ width: "200px" }} />
                        </colgroup>
                        <thead className="bg-[#FFF7FA] text-xs uppercase text-[#7A6A70]">
                            <tr>
                                <th className="px-5 py-4">Giờ</th>
                                <th className="px-5 py-4">Mã lịch</th>
                                <th className="px-5 py-4">Dịch vụ</th>
                                <th className="px-5 py-4">Khách hàng</th>
                                <th className="px-5 py-4">SĐT</th>
                                <th className="px-5 py-4">Ghế</th>
                                <th className="px-5 py-4">Trạng thái</th>
                                <th className="px-5 py-4 text-right">Thao tác</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F5E5EC]">
                            {loading ? (
                                <tr><td colSpan={8} className="py-12 text-center text-[#7A6A70]">Đang tải lịch hẹn...</td></tr>
                            ) : appointments.length ? (
                                appointments.map((item) => (
                                    <tr key={item.id} className="hover:bg-[#FFF9FB]">
                                        <td className="px-5 py-4">
                                            <p className="font-bold text-[#2B1B24]">{item.timeLabel || "--"}</p>
                                            {item.minutes ? <p className="text-xs text-[#7A6A70]">{item.minutes} phút</p> : null}
                                        </td>
                                        <td className="truncate px-5 py-4 font-bold text-[#FF4F8B]" title={item.id}>{item.id}</td>
                                        <td className="px-5 py-4">
                                            <p className="truncate font-semibold text-[#2B1B24]" title={item.service}>{item.service || "--"}</p>
                                            {item.note ? <p className="truncate text-xs text-[#7A6A70]" title={item.note}>Ghi chú: {item.note}</p> : null}
                                        </td>
                                        <td className="px-5 py-4">
                                            <p className="truncate font-semibold text-[#2B1B24]" title={item.customerName}>{item.customerName || "--"}</p>
                                            <p className="text-xs text-[#7A6A70]">{item.customerCode || "--"}</p>
                                        </td>
                                        <td className="truncate px-5 py-4" title={item.customerPhone || "Chưa có số điện thoại"}>{item.customerPhone || "--"}</td>
                                        <td className="px-5 py-4">{item.seat || "--"}</td>
                                        <td className="px-5 py-4"><AppointmentStatusBadge status={item.status} /></td>
                                        <td className="px-5 py-4">
                                            {item.status === "confirmed" ? (
                                                <div className="flex justify-end gap-2">
                                                    <button
                                                        type="button"
                                                        disabled={saving}
                                                        onClick={() => setPending({ appointment: item, outcome: "completed" })}
                                                        className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-60">
                                                        {OUTCOME_COPY.completed.button}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={saving}
                                                        onClick={() => setPending({ appointment: item, outcome: "no_show" })}
                                                        className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700 hover:bg-amber-100 disabled:opacity-60">
                                                        {OUTCOME_COPY.no_show.button}
                                                    </button>
                                                </div>
                                            ) : (
                                                <p className="text-right text-xs text-[#7A6A70]">--</p>
                                            )}
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr><td colSpan={8} className="py-12 text-center text-[#7A6A70]">Không có lịch hẹn nào trong ngày này.</td></tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </section>

            <ConfirmDialog
                open={Boolean(pending)}
                title={pending ? OUTCOME_COPY[pending.outcome].title : ""}
                description={
                    pending
                        ? `${pending.appointment.id} · ${pending.appointment.timeLabel} · ${pending.appointment.customerName || pending.appointment.customerCode}. Sau khi chốt, khách sẽ thấy trạng thái này trong trang lịch hẹn và không đổi lại được.`
                        : undefined
                }
                confirmLabel={pending ? OUTCOME_COPY[pending.outcome].button : "Xác nhận"}
                danger={pending?.outcome === "no_show"}
                isLoading={saving}
                onConfirm={() => void submitOutcome()}
                onClose={() => setPending(null)}
            />
        </div>
    );
}
