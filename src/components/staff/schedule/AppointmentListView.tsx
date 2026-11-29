"use client";

import { CalendarClock, CalendarX2, CheckCheck, Eye, UserX } from "lucide-react";
import IconActionButton, { RowActions } from "../../admin/ui/IconActionButton";
import AppointmentStatusBadge from "../../booking/AppointmentStatusBadge";
import { vnTimeOf } from "../../../lib/bookingTime";
import { APPOINTMENT_SOURCE_TAG, type StaffAppointment } from "../../../types/booking";
import type { DetailAction } from "./AppointmentDetails";

// Chế độ "Danh sách": bảng lịch trong ngày (giữ dạng bảng cũ của trang), thêm cột Phòng và nút Chi tiết.

const cancelledByLabel = (item: StaffAppointment) =>
    item.cancelledBy === "staff" ? "Cửa hàng huỷ" : item.cancelledBy === "customer" ? "Khách huỷ" : "Đã huỷ";

interface AppointmentListViewProps {
    items: StaffAppointment[];
    now: number;
    busy: boolean;
    selectedCode: string | null;
    onSelect: (code: string) => void;
    onAction: (action: DetailAction, item: StaffAppointment) => void;
}

export default function AppointmentListView({ items, now, busy, selectedCode, onSelect, onAction }: AppointmentListViewProps) {
    // Thẻ (dưới 1280px): nút có chữ, chỉ hiện thao tác làm được.
    const actions = (item: StaffAppointment, layout: "row" | "card") => {
        const base =
            "rounded-xl px-3 py-2 text-xs font-semibold outline-none focus-visible:ring-2 focus-visible:ring-[#B14063] disabled:opacity-60";
        const started = new Date(item.startsAt).getTime() <= now;
        return (
            <div className={`flex flex-wrap gap-2 ${layout === "row" ? "justify-end" : ""}`}>
                <button
                    type="button"
                    onClick={() => onSelect(item.code)}
                    aria-pressed={selectedCode === item.code}
                    className={`${base} border border-[#F3DCE4] bg-white text-[#2B1B24] hover:bg-[#FFF4F7]`}>
                    Chi tiết
                </button>
                {item.status === "confirmed" ? (
                    <>
                        {started ? (
                            <>
                                <button type="button" disabled={busy} onClick={() => onAction("complete", item)} className={`${base} bg-emerald-50 text-emerald-800 hover:bg-emerald-100`}>
                                    Hoàn thành
                                </button>
                                <button type="button" disabled={busy} onClick={() => onAction("no_show", item)} className={`${base} bg-amber-50 text-amber-800 hover:bg-amber-100`}>
                                    Không đến
                                </button>
                            </>
                        ) : null}
                        <button type="button" disabled={busy} onClick={() => onAction("reschedule", item)} className={`${base} border border-[#EADDE2] bg-white text-[#2B1B24] hover:bg-[#FFF7FA]`}>
                            Đổi giờ
                        </button>
                        <button type="button" disabled={busy} onClick={() => onAction("cancel", item)} className={`${base} border border-[#FFD4E1] bg-white text-[#BE123C] hover:bg-[#FFF1F2]`}>
                            Huỷ
                        </button>
                    </>
                ) : null}
            </div>
        );
    };

    // Cột thao tác của bảng: chỉ biểu tượng (nhãn ở tooltip); thao tác chưa làm được thì khoá kèm lý do.
    const rowActions = (item: StaffAppointment) => {
        const started = new Date(item.startsAt).getTime() <= now;
        const confirmed = item.status === "confirmed";
        const notOpen = !confirmed ? "Lịch đã kết thúc hoặc đã huỷ" : busy ? "Đang xử lý thao tác trước" : "";
        const notStarted = notOpen || (started ? "" : "Chưa tới giờ hẹn");
        return (
            <RowActions>
                <IconActionButton
                    label={`Xem chi tiết lịch ${item.code}`}
                    icon={Eye}
                    pressed={selectedCode === item.code}
                    onClick={() => onSelect(item.code)}
                />
                <IconActionButton
                    label="Hoàn thành"
                    icon={CheckCheck}
                    tone="success"
                    disabled={Boolean(notStarted)}
                    disabledReason={notStarted}
                    onClick={() => onAction("complete", item)}
                />
                <IconActionButton
                    label="Khách không đến"
                    icon={UserX}
                    disabled={Boolean(notStarted)}
                    disabledReason={notStarted}
                    onClick={() => onAction("no_show", item)}
                />
                <IconActionButton
                    label="Đổi giờ"
                    icon={CalendarClock}
                    disabled={Boolean(notOpen)}
                    disabledReason={notOpen}
                    onClick={() => onAction("reschedule", item)}
                />
                <IconActionButton
                    label="Huỷ lịch hẹn"
                    icon={CalendarX2}
                    tone="danger"
                    disabled={Boolean(notOpen)}
                    disabledReason={notOpen}
                    onClick={() => onAction("cancel", item)}
                />
            </RowActions>
        );
    };

    const status = (item: StaffAppointment) => (
        <div className="space-y-1">
            <AppointmentStatusBadge status={item.status} />
            {item.status === "cancelled" ? (
                <p className="text-xs text-[#6E5D65]" title={item.cancelReason || undefined}>
                    {cancelledByLabel(item)}
                    {item.cancelReason ? `: ${item.cancelReason}` : ""}
                </p>
            ) : null}
        </div>
    );

    if (!items.length) {
        return (
            <p className="rounded-[14px] border border-[#F3DCE4] bg-white py-12 text-center text-sm text-[#6E5D65]">
                Không có lịch hẹn nào trong ngày này.
            </p>
        );
    }

    return (
        <section className="overflow-hidden rounded-[14px] border border-[#F3DCE4] bg-white">
            {/* Từ 1280px: bảng vừa khung (cột theo tỷ lệ, phòng + nguồn thành dòng phụ của mã lịch); hẹp hơn: thẻ. */}
            <div className="hidden overflow-x-auto xl:block">
                <table className="w-full table-fixed text-left text-sm">
                    <colgroup>
                        <col style={{ width: "8%" }} />
                        <col style={{ width: "14%" }} />
                        <col style={{ width: "19%" }} />
                        <col style={{ width: "20%" }} />
                        <col style={{ width: "13%" }} />
                        <col style={{ width: "228px" }} />
                    </colgroup>
                    <thead className="bg-[#FFF4F7] text-xs uppercase text-[#6E5D65]">
                        <tr>
                            <th className="px-3 py-3">Giờ</th>
                            <th className="px-3 py-3">Mã lịch · phòng</th>
                            <th className="px-3 py-3">Dịch vụ</th>
                            <th className="px-3 py-3">Khách hàng</th>
                            <th className="px-3 py-3">Trạng thái</th>
                            <th className="px-3 py-3 text-right">
                                <span className="sr-only">Thao tác</span>
                            </th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F5E5EC]">
                        {items.map((item) => (
                            <tr key={item.code} className={`align-top ${selectedCode === item.code ? "bg-[#FFF4F7]" : "hover:bg-[#FFF9FB]"}`}>
                                <td className="px-3 py-3">
                                    <p className="font-bold tabular-nums text-[#2B1B24]">{vnTimeOf(item.startsAt) || "--"}</p>
                                    <p className="text-xs text-[#6E5D65]">đến {vnTimeOf(item.endsAt)}</p>
                                </td>
                                <td className="px-3 py-3">
                                    <p className="truncate font-bold text-[#B14063]" title={item.code}>{item.code}</p>
                                    <p className="truncate text-xs text-[#6E5D65]">
                                        {item.roomName || `Phòng ${item.seat}`} · {APPOINTMENT_SOURCE_TAG[item.source]}
                                    </p>
                                </td>
                                <td className="px-3 py-3">
                                    <p className="line-clamp-2 font-semibold text-[#2B1B24]" title={item.serviceName}>{item.serviceName}</p>
                                    {item.note ? <p className="line-clamp-2 text-xs text-[#6E5D65]" title={item.note}>Ghi chú: {item.note}</p> : null}
                                </td>
                                <td className="px-3 py-3">
                                    <p className="truncate font-semibold text-[#2B1B24]" title={item.customerName}>{item.customerName || "--"}</p>
                                    <p className="truncate text-xs text-[#574650]">
                                        {item.customerPhone ? <a href={`tel:${item.customerPhone}`} className="hover:underline">{item.customerPhone}</a> : "Chưa có SĐT"}
                                    </p>
                                    <p className="truncate text-xs text-[#6E5D65]" title={item.customerEmail || undefined}>{item.customerEmail || "--"}</p>
                                </td>
                                <td className="px-3 py-3">{status(item)}</td>
                                <td className="px-3 py-3">{rowActions(item)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <ul className="divide-y divide-[#F5E5EC] xl:hidden">
                {items.map((item) => (
                    <li key={item.code} className={`space-y-2 px-4 py-4 ${selectedCode === item.code ? "bg-[#FFF4F7]" : ""}`}>
                        <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                                <p className="text-lg font-bold tabular-nums text-[#2B1B24]">
                                    {vnTimeOf(item.startsAt)}
                                    <span className="text-sm font-normal text-[#6E5D65]"> – {vnTimeOf(item.endsAt)}</span>
                                </p>
                                <p className="text-xs font-semibold text-[#B14063]">
                                    {item.code} · {item.roomName || `Phòng ${item.seat}`} · {APPOINTMENT_SOURCE_TAG[item.source]}
                                </p>
                            </div>
                            {status(item)}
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
                        {item.note ? <p className="text-xs text-[#6E5D65]">Ghi chú: {item.note}</p> : null}
                        {actions(item, "card")}
                    </li>
                ))}
            </ul>
        </section>
    );
}
