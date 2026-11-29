"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import ConfirmDialog from "../../admin/ConfirmDialog";
import RescheduleDialog from "../../booking/RescheduleDialog";
import OrderReasonDialog from "../../orders/OrderReasonDialog";
import { appointmentWhen, vietnamToday, vnDateOf } from "../../../lib/bookingTime";
import { bookingErrorMessage, staffBookingService } from "../../../services/bookingService";
import {
    APPOINTMENT_REASON_MAX,
    APPOINTMENT_REASON_MIN,
    type StaffAppointment,
    type StaffAppointmentUpdatePayload,
} from "../../../types/booking";
import AppointmentDetailPanel from "./AppointmentDetailPanel";
import AppointmentDetailSheet from "./AppointmentDetailSheet";
import type { DetailAction } from "./AppointmentDetails";
import AppointmentListView from "./AppointmentListView";
import DayGrid from "./DayGrid";
import ScheduleLegend from "./ScheduleLegend";
import ScheduleToolbar from "./ScheduleToolbar";
import StaffBookDialog, { type BookDraft } from "./StaffBookDialog";
import WeekGrid from "./WeekGrid";
import {
    buildRoomColumns,
    buildRows,
    countAppointments,
    rangeOf,
    rowIndexOf,
    spanOf,
    toMinutes,
    weekDates,
    type ScheduleView,
} from "./scheduleModel";
import { STAFF_SCHEDULE_KEY, useMediaQuery, useNow, useStaffSchedule } from "./useStaffSchedule";

// Lịch hẹn tư vấn của nhân viên: Ngày / Tuần / Danh sách. Trạng thái xem nằm trên URL (?view=&date=).
// ≥ 1024px: lưới + panel chi tiết bên phải (Danh sách dùng hết bề ngang, chi tiết dạng sheet); < 1024px: bottom sheet; < 640px vẫn là lịch
// (Ngày có bộ chọn phòng, Tuần cuộn ngang theo ngày).

const TOAST_OPTIONS = { duration: 1500 };
const ERROR_TOAST_OPTIONS = { duration: 5000 };

type Outcome = "complete" | "no_show";
const OUTCOME_COPY: Record<Outcome, { button: string; title: string; done: string }> = {
    complete: { button: "Hoàn thành", title: "Xác nhận khách đã đến và buổi tư vấn đã xong?", done: "Đã chốt: khách đã đến." },
    no_show: { button: "Không đến", title: "Xác nhận khách không đến?", done: "Đã chốt: khách không đến." },
};

/** "all" hoặc ghế đang xem trên điện thoại. */
type RoomFilter = "all" | number;

interface StaffScheduleProps {
    initialView: ScheduleView;
    initialDate: string;
}

export default function StaffSchedule({ initialView, initialDate }: StaffScheduleProps) {
    const queryClient = useQueryClient();
    const [view, setView] = useState<ScheduleView>(initialView);
    const [date, setDate] = useState(initialDate);
    const [selectedCode, setSelectedCode] = useState<string | null>(null);
    // Bản chụp của lịch đang chọn: vẫn hiện được khi lịch nằm ngoài khoảng đang tải (vừa đặt sang ngày khác...).
    const [snapshot, setSnapshot] = useState<StaffAppointment | null>(null);
    const [roomFilter, setRoomFilter] = useState<RoomFilter>("all");
    const [bookDraft, setBookDraft] = useState<BookDraft | null>(null);
    const [outcome, setOutcome] = useState<{ item: StaffAppointment; action: Outcome } | null>(null);
    const [rescheduling, setRescheduling] = useState<StaffAppointment | null>(null);
    const [cancelling, setCancelling] = useState<StaffAppointment | null>(null);
    const [dialogError, setDialogError] = useState("");

    const now = useNow();
    const today = vietnamToday(new Date(now));
    const isDesktop = useMediaQuery("(min-width: 1024px)");
    const isPhone = useMediaQuery("(max-width: 639.98px)");

    const { from, to } = rangeOf(view, date);
    const query = useStaffSchedule(from, to);
    const data = query.data;
    const fresh = Boolean(data && data.from === from && data.to === to);

    // Giữ ?view=&date= trên URL (thay thế, không thêm lịch sử): tải lại trang / gửi link vẫn mở đúng chỗ.
    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        params.set("view", view);
        params.set("date", date);
        const next = `${window.location.pathname}?${params.toString()}`;
        if (next !== `${window.location.pathname}${window.location.search}`) window.history.replaceState(null, "", next);
    }, [view, date]);

    // Lịch trong khoảng đang xem (dữ liệu tạm của khoảng cũ khi đang tải thì không đưa lên lưới mới).
    const items = useMemo(() => {
        if (!data) return [];
        return data.items
            .filter((item) => {
                const day = vnDateOf(item.startsAt);
                return day >= from && day <= to;
            })
            .sort((a, b) => a.startsAt.localeCompare(b.startsAt) || a.seat - b.seat);
    }, [data, from, to]);
    const schedule = data?.schedule ?? null;
    const rows = useMemo(() => (schedule ? buildRows(schedule, items) : null), [schedule, items]);
    const columns = useMemo(() => (schedule ? buildRoomColumns(schedule, items) : []), [schedule, items]);
    const counts = useMemo(() => (fresh ? countAppointments(items, now) : null), [fresh, items, now]);

    const visibleColumns =
        isPhone && view === "day" && roomFilter !== "all"
            ? columns.filter((column) => column.seat === roomFilter)
            : columns;
    useEffect(() => {
        if (roomFilter !== "all" && !columns.some((column) => column.seat === roomFilter)) setRoomFilter("all");
    }, [columns, roomFilter]);

    const selected = useMemo(() => {
        if (!selectedCode) return null;
        return items.find((item) => item.code === selectedCode) ?? (snapshot?.code === selectedCode ? snapshot : null);
    }, [items, selectedCode, snapshot]);

    // Lịch khác cùng ô (cùng ngày, cùng khung; chế độ Ngày còn cùng phòng): chuyển qua xem, nhất là lịch đã huỷ.
    const related = useMemo(() => {
        if (!selected || !rows) return [];
        const day = vnDateOf(selected.startsAt);
        const row = rowIndexOf(rows, spanOf(selected).start);
        return items.filter(
            (item) =>
                item.code !== selected.code &&
                vnDateOf(item.startsAt) === day &&
                rowIndexOf(rows, spanOf(item).start) === row &&
                (view === "week" || item.seat === selected.seat),
        );
    }, [selected, rows, items, view]);

    const select = useCallback(
        (code: string) => {
            setSelectedCode(code);
            setSnapshot(items.find((item) => item.code === code) ?? null);
        },
        [items],
    );
    const closeDetail = useCallback(() => setSelectedCode(null), []);

    const changeDate = (next: string) => {
        setDate(next);
        if (view !== "week") setSelectedCode(null);
    };
    const changeView = (next: ScheduleView) => setView(next);

    const updateMutation = useMutation({
        mutationFn: ({ code, payload }: { code: string; payload: StaffAppointmentUpdatePayload }) =>
            staffBookingService.update(code, payload),
        onSettled: () => {
            // Tải lại cả khi lỗi: lịch có thể vừa được đồng nghiệp chốt hoặc khách vừa huỷ.
            void queryClient.invalidateQueries({ queryKey: STAFF_SCHEDULE_KEY });
        },
    });
    const saving = updateMutation.isPending;

    const runAction = (
        item: StaffAppointment,
        payload: StaffAppointmentUpdatePayload,
        done: string,
        closeDialog: () => void,
        showErrorInDialog: boolean,
    ) => {
        setDialogError("");
        updateMutation.mutate(
            { code: item.code, payload },
            {
                onSuccess: (updated) => {
                    if (selectedCode === updated.code) setSnapshot(updated);
                    toast.success(done, TOAST_OPTIONS);
                    closeDialog();
                },
                onError: (error) => {
                    const message = bookingErrorMessage(error, "Không cập nhật được lịch hẹn.");
                    if (showErrorInDialog) setDialogError(message);
                    else {
                        toast.error(message, ERROR_TOAST_OPTIONS);
                        closeDialog();
                    }
                },
            },
        );
    };

    const onAction = (action: DetailAction, item: StaffAppointment) => {
        setDialogError("");
        if (action === "complete" || action === "no_show") setOutcome({ item, action });
        else if (action === "reschedule") setRescheduling(item);
        else setCancelling(item);
    };

    const onCreated = (created: StaffAppointment) => {
        setBookDraft(null);
        toast.success(`Đã đặt lịch ${created.code} cho ${created.customerName || "khách"}.`, TOAST_OPTIONS);
        const day = vnDateOf(created.startsAt);
        if (day && (day < from || day > to)) setDate(day);
        if (view === "list" && day !== date) setView("day");
        setSelectedCode(created.code);
        setSnapshot(created);
    };

    // Danh sách là bảng rộng: dùng hết bề ngang, chi tiết mở dạng sheet như màn hình nhỏ.
    const showPanel = isDesktop && view !== "list";
    const childDialogOpen = Boolean(outcome || rescheduling || cancelling || bookDraft);
    const loadError = query.isError ? bookingErrorMessage(query.error, "Không tải được lịch hẹn.") : "";

    const board = () => {
        if (!query.isError && (!schedule || !rows)) return <ScheduleSkeleton view={view} />;
        if (!schedule || !rows) {
            return (
                <div role="alert" className="rounded-[14px] border border-[#FFD4E1] bg-white p-6 text-center">
                    <p className="text-sm font-semibold text-[#BE123C]">{loadError || "Không tải được lịch hẹn."}</p>
                    <button
                        type="button"
                        onClick={() => void query.refetch()}
                        className="mt-3 h-10 rounded-xl border border-[#B14063] bg-white px-5 text-sm font-semibold text-[#B14063] outline-none hover:bg-[#FFF4F7] focus-visible:ring-2 focus-visible:ring-[#B14063]">
                        Thử lại
                    </button>
                </div>
            );
        }
        if (view === "list") {
            return (
                <AppointmentListView
                    items={items}
                    now={now}
                    busy={saving}
                    selectedCode={selectedCode}
                    onSelect={select}
                    onAction={onAction}
                />
            );
        }
        if (view === "week") {
            return (
                <WeekGrid
                    dates={weekDates(date)}
                    rows={rows}
                    items={items}
                    roomCount={Math.max(schedule.rooms.length, columns.length)}
                    openMinutes={toMinutes(schedule.open)}
                    closeMinutes={toMinutes(schedule.close)}
                    now={now}
                    selectedCode={selectedCode}
                    minColumnWidth={isPhone ? 112 : 88}
                    onOpen={select}
                    onBook={({ date: day, minutes }) => setBookDraft({ date: day, minutes })}
                    onPickDay={(day) => {
                        setDate(day);
                        setView("day");
                    }}
                />
            );
        }
        return (
            <DayGrid
                date={date}
                rows={rows}
                columns={visibleColumns}
                items={items}
                now={now}
                selectedCode={selectedCode}
                minColumnWidth={visibleColumns.length === 1 ? 0 : isPhone ? 136 : 150}
                roomCount={schedule.rooms.length}
                openMinutes={toMinutes(schedule.open)}
                closeMinutes={toMinutes(schedule.close)}
                onOpen={select}
                onBook={({ date: day, minutes, seat }) => setBookDraft({ date: day, minutes, seat })}
            />
        );
    };

    return (
        <div className="min-w-0 space-y-3">
            <ScheduleToolbar
                view={view}
                date={date}
                today={today}
                from={from}
                to={to}
                counts={counts}
                refreshing={query.isFetching}
                onViewChange={changeView}
                onDateChange={changeDate}
                onRefresh={() => void query.refetch()}
                onBook={() => setBookDraft({ date: date < today ? today : date })}
            />

            {view !== "list" ? <ScheduleLegend /> : null}

            {view === "day" && columns.length > 1 ? (
                <RoomPicker columns={columns} value={roomFilter} onChange={setRoomFilter} />
            ) : null}

            {query.isError && schedule ? (
                <p role="alert" className="flex flex-wrap items-center gap-2 rounded-xl border border-[#FFD4E1] bg-white px-4 py-2.5 text-sm text-[#BE123C]">
                    {loadError} Đang hiện dữ liệu lần tải trước.
                    <button type="button" onClick={() => void query.refetch()} className="font-semibold underline">
                        Thử lại
                    </button>
                </p>
            ) : null}

            <div className={`grid items-start gap-3.5 ${showPanel ? "lg:grid-cols-[minmax(0,1fr)_320px]" : ""}`}>
                <div className={`min-w-0 motion-safe:transition-opacity ${!fresh && schedule ? "opacity-60" : ""}`} aria-busy={!fresh}>
                    {board()}
                </div>
                {showPanel ? (
                    <AppointmentDetailPanel
                        item={selected}
                        now={now}
                        busy={saving}
                        related={related}
                        onSelect={select}
                        onAction={onAction}
                        onClose={closeDetail}
                    />
                ) : null}
            </div>

            {!showPanel ? (
                <AppointmentDetailSheet
                    item={selected}
                    now={now}
                    busy={saving}
                    related={related}
                    suspended={childDialogOpen}
                    onSelect={select}
                    onAction={onAction}
                    onClose={closeDetail}
                />
            ) : null}

            <StaffBookDialog draft={bookDraft} now={now} onClose={() => setBookDraft(null)} onCreated={onCreated} />

            <ConfirmDialog
                open={Boolean(outcome)}
                title={outcome ? OUTCOME_COPY[outcome.action].title : ""}
                description={
                    outcome
                        ? `${outcome.item.code} · ${appointmentWhen(outcome.item.startsAt, outcome.item.endsAt)} · ${outcome.item.customerName}. Sau khi chốt, khách thấy trạng thái này trong trang lịch hẹn và không đổi lại được.`
                        : undefined
                }
                confirmLabel={outcome ? OUTCOME_COPY[outcome.action].button : "Xác nhận"}
                cancelLabel="Quay lại"
                danger={outcome?.action === "no_show"}
                isLoading={saving}
                onConfirm={() => {
                    if (!outcome) return;
                    runAction(outcome.item, { action: outcome.action }, OUTCOME_COPY[outcome.action].done, () => setOutcome(null), false);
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
                    runAction(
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
                    runAction(cancelling, { action: "cancel", reason }, `Đã huỷ lịch ${cancelling.code}.`, () => setCancelling(null), true);
                }}
            />
        </div>
    );
}

/** Chọn phòng trên điện thoại (chế độ Ngày): segmented "Tất cả" + tên phòng; nhiều phòng thì dạng dropdown. */
function RoomPicker({
    columns,
    value,
    onChange,
}: {
    columns: { seat: number; name: string }[];
    value: RoomFilter;
    onChange: (value: RoomFilter) => void;
}) {
    // Hai phòng: nút bấm cạnh nhau; nhiều hơn (tên dài không đủ chỗ trên điện thoại): dropdown.
    if (columns.length > 2) {
        return (
            <label className="block sm:hidden">
                <span className="sr-only">Chọn phòng tư vấn</span>
                <select
                    value={String(value)}
                    onChange={(event) => onChange(event.target.value === "all" ? "all" : Number(event.target.value))}
                    className="h-11 w-full rounded-[10px] border border-[#F3DCE4] bg-white px-3 text-sm font-semibold text-[#2B1B24] outline-none focus-visible:ring-2 focus-visible:ring-[#B14063]">
                    <option value="all">Tất cả phòng ({columns.length})</option>
                    {columns.map((column) => (
                        <option key={column.seat} value={column.seat}>
                            {column.name}
                        </option>
                    ))}
                </select>
            </label>
        );
    }
    const options: { value: RoomFilter; label: string }[] = [
        { value: "all", label: "Tất cả" },
        ...columns.map((column) => ({ value: column.seat as RoomFilter, label: column.name })),
    ];
    return (
        <div role="group" aria-label="Chọn phòng tư vấn" className="flex overflow-hidden rounded-[10px] border border-[#F3DCE4] bg-white sm:hidden">
            {options.map((option) => (
                <button
                    key={String(option.value)}
                    type="button"
                    aria-pressed={value === option.value}
                    onClick={() => onChange(option.value)}
                    className={`h-10 min-w-0 flex-1 truncate px-2 text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#B14063] ${
                        value === option.value ? "bg-[#B14063] font-bold text-white" : "text-[#2B1B24]"
                    }`}>
                    {option.label}
                </button>
            ))}
        </div>
    );
}

/** Khung chờ đúng kích thước lưới (cột giờ 64px, dòng tiêu đề 56px, ô 64/72px). */
function ScheduleSkeleton({ view }: { view: ScheduleView }) {
    const cols = view === "week" ? 7 : 2;
    return (
        <div
            aria-busy="true"
            aria-label="Đang tải lịch"
            className="overflow-hidden rounded-[14px] border border-[#F3DCE4] bg-white [--row-h:64px] sm:[--row-h:72px]">
            <div className="h-14 border-b border-[#F3DCE4] bg-[#FFF4F7]" />
            {Array.from({ length: 10 }, (_, row) => (
                <div key={row} className="grid" style={{ gridTemplateColumns: `64px repeat(${cols}, minmax(0, 1fr))` }}>
                    <div className="h-[var(--row-h)] border-t border-[#F8E6EC] pr-2 pt-2">
                        <span className="ml-auto block h-3 w-9 rounded bg-[#F6EDF1] motion-safe:animate-pulse" />
                    </div>
                    {Array.from({ length: cols }, (_, col) => (
                        <div key={col} className="h-[var(--row-h)] border-l border-t border-[#F3DCE4] border-t-[#F8E6EC] p-1">
                            {(row + col) % 3 === 0 ? <span className="block h-full rounded-lg bg-[#FBF1F5] motion-safe:animate-pulse" /> : null}
                        </div>
                    ))}
                </div>
            ))}
        </div>
    );
}
