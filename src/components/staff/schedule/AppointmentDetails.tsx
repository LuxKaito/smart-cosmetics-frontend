"use client";

import type { ReactNode } from "react";
import { Mail, Phone } from "lucide-react";
import AppointmentStatusBadge from "../../booking/AppointmentStatusBadge";
import { displayDayMonth, longDateLabel, vnDateOf, vnTimeOf } from "../../../lib/bookingTime";
import { APPOINTMENT_SOURCE_TAG, APPOINTMENT_STATUS_LABEL, type StaffAppointment } from "../../../types/booking";

// Nội dung chi tiết một lịch (dùng chung cho panel bên phải trên desktop và bottom sheet trên màn hình nhỏ).
// Nhân viên đổi giờ / huỷ được MỌI lịch "Đã đặt" (backend không áp hạn của khách); `canReschedule` / `canCancel`
// là quyền TỰ đổi / huỷ của khách nên chỉ hiện thành dòng thông tin.

export type DetailAction = "complete" | "no_show" | "reschedule" | "cancel";

/** "29/11 21:04" (giờ VN) cho thời điểm đặt lịch. */
const createdLabel = (iso: string) => {
    const date = vnDateOf(iso);
    const time = vnTimeOf(iso);
    return date && time ? `${displayDayMonth(date)} ${time}` : "";
};

const cancelledByLabel = (item: StaffAppointment) =>
    item.cancelledBy === "staff" ? "Cửa hàng huỷ" : item.cancelledBy === "customer" ? "Khách tự huỷ" : "Không rõ";

function Row({ label, children }: { label: string; children: ReactNode }) {
    return (
        <div className="flex items-start justify-between gap-3 border-b border-dashed border-[#F3DCE4] py-2 text-[13.5px]">
            <dt className="shrink-0 text-[#6E5D65]">{label}</dt>
            <dd className="min-w-0 break-words text-right text-[#2B1B24]">{children}</dd>
        </div>
    );
}

interface AppointmentDetailsProps {
    item: StaffAppointment;
    now: number;
    busy: boolean;
    /** Lịch khác trong cùng ô (thường là lịch đã huỷ) để chuyển qua xem. */
    related: StaffAppointment[];
    onSelect: (code: string) => void;
    onAction: (action: DetailAction, item: StaffAppointment) => void;
    titleId?: string;
}

export default function AppointmentDetails({ item, now, busy, related, onSelect, onAction, titleId }: AppointmentDetailsProps) {
    const date = vnDateOf(item.startsAt);
    const startTime = vnTimeOf(item.startsAt);
    const started = new Date(item.startsAt).getTime() <= now;
    const confirmed = item.status === "confirmed";
    const base =
        "h-10 rounded-[10px] border px-3 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-[#B14063] focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50";

    return (
        <div>
            <h2 id={titleId} className="font-sans text-base font-bold leading-snug text-[#2B1B24]">
                {item.serviceName}
            </h2>
            <p className="font-extrabold text-[#B14063]">{item.code}</p>
            <dl className="mt-2">
                <Row label="Trạng thái">
                    <AppointmentStatusBadge status={item.status} />
                </Row>
                <Row label="Giờ">
                    <span className="font-semibold tabular-nums">
                        {startTime} – {vnTimeOf(item.endsAt)}
                    </span>
                    {item.durationMinutes ? ` (${item.durationMinutes} phút)` : ""}
                    <span className="block text-xs text-[#6E5D65]">{longDateLabel(date)}</span>
                </Row>
                <Row label="Phòng">{item.roomName || `Phòng ${item.seat}`}</Row>
                <Row label="Khách">
                    {item.customerName || "--"}
                    {item.customerCode ? <span className="text-[#6E5D65]"> · {item.customerCode}</span> : null}
                </Row>
                <Row label="Điện thoại">
                    {item.customerPhone ? (
                        <a
                            href={`tel:${item.customerPhone.replace(/\s+/g, "")}`}
                            className="inline-flex items-center gap-1 font-semibold text-[#B14063] hover:underline">
                            <Phone size={13} aria-hidden="true" />
                            {item.customerPhone}
                        </a>
                    ) : (
                        <span className="text-[#6E5D65]">Chưa có</span>
                    )}
                </Row>
                <Row label="Email">
                    {item.customerEmail ? (
                        <a href={`mailto:${item.customerEmail}`} className="inline-flex items-center gap-1 break-all hover:underline">
                            <Mail size={13} className="shrink-0" aria-hidden="true" />
                            {item.customerEmail}
                        </a>
                    ) : (
                        <span className="text-[#6E5D65]">Chưa có</span>
                    )}
                </Row>
                <Row label="Nguồn">
                    {APPOINTMENT_SOURCE_TAG[item.source]}
                    {createdLabel(item.createdAt) ? <span className="text-[#6E5D65]"> · đặt {createdLabel(item.createdAt)}</span> : null}
                </Row>
                {item.note ? <Row label="Ghi chú">{item.note}</Row> : null}
                {item.status === "cancelled" ? (
                    <>
                        <Row label="Người huỷ">{cancelledByLabel(item)}</Row>
                        <Row label="Lý do huỷ">{item.cancelReason || <span className="text-[#6E5D65]">Không ghi</span>}</Row>
                    </>
                ) : null}
            </dl>

            {confirmed ? (
                <>
                    <div className="mt-4 grid grid-cols-2 gap-2">
                        <button
                            type="button"
                            disabled={busy || !started}
                            onClick={() => onAction("complete", item)}
                            className={`${base} border-[#B14063] bg-[#B14063] text-white hover:bg-[#9A3354]`}>
                            Hoàn thành
                        </button>
                        <button
                            type="button"
                            disabled={busy || !started}
                            onClick={() => onAction("no_show", item)}
                            className={`${base} border-[#F3DCE4] bg-white text-[#2B1B24] hover:bg-[#FFF6EC]`}>
                            Không đến
                        </button>
                        <button
                            type="button"
                            disabled={busy}
                            onClick={() => onAction("reschedule", item)}
                            className={`${base} border-[#F3DCE4] bg-white text-[#2B1B24] hover:bg-[#FFF4F7]`}>
                            Đổi giờ
                        </button>
                        <button
                            type="button"
                            disabled={busy}
                            onClick={() => onAction("cancel", item)}
                            className={`${base} border-[#FFD4E1] bg-white text-[#BE123C] hover:bg-[#FFF1F2]`}>
                            Huỷ lịch
                        </button>
                    </div>
                    <p className="mt-2 text-xs leading-5 text-[#6E5D65]">
                        {started ? "Đã tới giờ hẹn: chốt Hoàn thành hoặc Không đến." : `Hoàn thành / Không đến mở từ ${startTime}.`} Đổi giờ,
                        huỷ bắt buộc ghi lý do — khách nhận email.
                        {!item.canCancel ? " Khách không còn tự đổi / huỷ được (đã sát giờ hẹn)." : ""}
                    </p>
                </>
            ) : (
                <p className="mt-3 rounded-lg bg-[#FFF7FA] px-3 py-2 text-xs text-[#6E5D65]">
                    {item.status === "cancelled"
                        ? "Lịch đã huỷ: chỉ xem. Ô này vẫn đặt hộ khách khác được."
                        : `Lịch đã chốt "${APPOINTMENT_STATUS_LABEL[item.status]}": chỉ xem.`}
                </p>
            )}

            {related.length ? (
                <div className="mt-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#6E5D65]">Cùng ô còn có</p>
                    <ul className="mt-1.5 space-y-1.5">
                        {related.map((other) => (
                            <li key={other.code}>
                                <button
                                    type="button"
                                    onClick={() => onSelect(other.code)}
                                    className="flex w-full items-center justify-between gap-2 rounded-lg border border-[#F3DCE4] px-3 py-2 text-left text-xs outline-none hover:bg-[#FFF7FA] focus-visible:ring-2 focus-visible:ring-[#B14063]">
                                    <span className={`min-w-0 truncate ${other.status === "cancelled" ? "line-through" : ""}`}>
                                        {vnTimeOf(other.startsAt)} · {other.customerName || "Khách"}
                                    </span>
                                    <span className="shrink-0 font-semibold text-[#6E5D65]">{APPOINTMENT_STATUS_LABEL[other.status]}</span>
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>
            ) : null}
        </div>
    );
}
