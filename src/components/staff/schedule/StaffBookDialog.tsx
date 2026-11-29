"use client";

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ban, Search, UserRound, X } from "lucide-react";
import { useBookingServices } from "../../../hooks/useBooking";
import { useModalDialog } from "../../../hooks/useModalDialog";
import { DATE_PATTERN, isValidDate, longDateLabel, vietnamToday } from "../../../lib/bookingTime";
import { ApiError } from "../../../lib/errors";
import { isStaffSlotError, staffBookingService, staffCreateErrorMessage } from "../../../services/bookingService";
import { staffCustomerService } from "../../../services/staffCustomerService";
import { APPOINTMENT_NOTE_MAX, type StaffAppointment } from "../../../types/booking";
import type { StaffCustomer } from "../../../types/staff";
import { formatMinutes, freeStarts, vnIso } from "./scheduleModel";
import { STAFF_SCHEDULE_KEY, useStaffSchedule } from "./useStaffSchedule";

// Hộp "Đặt hộ khách": nhân viên đặt lịch cho khách gọi điện / ghé cửa hàng (khách phải có tài khoản).
// Giờ trống tính từ CHÍNH lịch nhân viên (phòng × khung còn rảnh suốt thời lượng dịch vụ, bỏ qua thời gian đặt trước tối
// thiểu, không lấy giờ đã qua); không gọi `/appointments/slots` (route đó áp hạn đặt trước của khách). Server quyết cuối cùng.

export interface BookDraft {
    date: string;
    /** Giờ bắt đầu (phút trong ngày) khi mở từ ô trống. */
    minutes?: number;
    /** Phòng (ghế) khi mở từ ô trống của chế độ Ngày. */
    seat?: number;
}

const schema = z.object({
    customerCode: z.string().regex(/^KH\d+$/, "Chọn khách hàng từ danh sách tìm kiếm."),
    serviceCode: z.string().min(1, "Chọn dịch vụ."),
    date: z.string().refine((value) => DATE_PATTERN.test(value) && isValidDate(value), "Chọn ngày hẹn."),
    seat: z.number().int().min(0),
    startsAt: z.string().min(1, "Chọn giờ hẹn."),
    note: z.string().max(APPOINTMENT_NOTE_MAX, `Ghi chú tối đa ${APPOINTMENT_NOTE_MAX} ký tự.`),
});
type FormValues = z.infer<typeof schema>;

const SEARCH_DEBOUNCE_MS = 300;

const customerLine = (customer: StaffCustomer) =>
    [customer.customerCode, customer.phone, customer.email].filter(Boolean).join(" · ");

interface StaffBookDialogProps {
    draft: BookDraft | null;
    now: number;
    onClose: () => void;
    onCreated: (appointment: StaffAppointment) => void;
}

export default function StaffBookDialog({ draft, now, onClose, onCreated }: StaffBookDialogProps) {
    const open = Boolean(draft);
    const dialogRef = useRef<HTMLDivElement>(null);
    const titleId = useId();
    const listId = useId();
    const queryClient = useQueryClient();
    const today = vietnamToday(new Date(now));

    const [customer, setCustomer] = useState<StaffCustomer | null>(null);
    const [term, setTerm] = useState("");
    const [debounced, setDebounced] = useState("");
    const [activeOption, setActiveOption] = useState(0);
    const [serverError, setServerError] = useState("");

    const {
        control,
        register,
        handleSubmit,
        reset,
        setValue,
        watch,
        formState: { errors },
    } = useForm<FormValues>({
        resolver: zodResolver(schema),
        defaultValues: { customerCode: "", serviceCode: "", date: today, seat: 0, startsAt: "", note: "" },
    });

    useEffect(() => {
        if (!draft) return;
        reset({
            customerCode: "",
            serviceCode: "",
            date: draft.date,
            seat: draft.seat ?? 0,
            startsAt: draft.minutes !== undefined ? vnIso(draft.date, draft.minutes) : "",
            note: "",
        });
        setCustomer(null);
        setTerm("");
        setDebounced("");
        setServerError("");
    }, [draft, reset]);

    useEffect(() => {
        const timer = window.setTimeout(() => setDebounced(term.trim()), SEARCH_DEBOUNCE_MS);
        return () => window.clearTimeout(timer);
    }, [term]);

    const searchQuery = useQuery({
        queryKey: ["staff-customer-search", debounced],
        queryFn: () => staffCustomerService.list({ search: debounced, limit: 8 }),
        enabled: open && !customer && debounced.length >= 2,
        staleTime: 30_000,
        retry: false,
    });
    const results = useMemo(() => searchQuery.data?.items ?? [], [searchQuery.data]);
    useEffect(() => setActiveOption(0), [results]);

    const servicesQuery = useBookingServices();
    const services = servicesQuery.data ?? [];

    const date = watch("date");
    const serviceCode = watch("serviceCode");
    const seat = watch("seat");
    const startsAt = watch("startsAt");
    const service = services.find((item) => item.code === serviceCode) ?? null;
    const validDate = DATE_PATTERN.test(date) && isValidDate(date);

    const scheduleQuery = useStaffSchedule(date, date, open && validDate);
    const schedule = scheduleQuery.data?.from === date ? scheduleQuery.data : undefined;
    const rooms = schedule?.schedule.rooms ?? [];

    const starts = useMemo(() => {
        if (!schedule || !service) return [];
        return freeStarts({
            schedule: schedule.schedule,
            items: schedule.items,
            date,
            durationMinutes: service.minutes,
            now,
            seat: seat || undefined,
            customerCode: customer?.customerCode || undefined,
        });
    }, [schedule, service, date, now, seat, customer]);
    const selectedStart = starts.find((item) => item.startsAt === startsAt) ?? null;
    const startProblem =
        startsAt && service && schedule
            ? !selectedStart
                ? "Giờ đã chọn không nằm trong khung nhận lịch của dịch vụ này (kết thúc sau giờ đóng). Chọn giờ khác."
                : selectedStart.blocked === "past"
                  ? "Giờ đã chọn đã qua. Chọn giờ khác."
                  : selectedStart.blocked === "full"
                    ? seat
                        ? "Phòng đã chọn không còn trống suốt thời lượng dịch vụ. Chọn giờ khác hoặc phòng khác."
                        : "Khung giờ này đã kín phòng. Chọn giờ khác."
                    : selectedStart.blocked === "customer"
                      ? "Khách đã có một lịch khác trùng giờ này."
                      : ""
            : "";

    const createMutation = useMutation({
        mutationFn: staffBookingService.create,
        onSuccess: (created) => {
            void queryClient.invalidateQueries({ queryKey: STAFF_SCHEDULE_KEY });
            onCreated(created);
        },
        onError: (error) => {
            setServerError(staffCreateErrorMessage(error));
            // Chỗ vừa bị chiếm / giờ không còn hợp lệ: tải lại lịch để lưới giờ trống trong hộp cập nhật, giữ hộp mở.
            if (isStaffSlotError(error)) void queryClient.invalidateQueries({ queryKey: STAFF_SCHEDULE_KEY });
        },
    });
    const submitting = createMutation.isPending;

    useModalDialog(open, () => {
        if (!submitting) onClose();
    }, dialogRef);

    if (!draft || typeof document === "undefined") return null;

    const pickCustomer = (item: StaffCustomer) => {
        if (item.isBlocked || !item.customerCode) return;
        setCustomer(item);
        setValue("customerCode", item.customerCode, { shouldValidate: true });
        setServerError("");
    };

    const onSearchKey = (event: KeyboardEvent<HTMLInputElement>) => {
        if (!results.length) return;
        if (event.key === "ArrowDown") {
            event.preventDefault();
            setActiveOption((index) => Math.min(index + 1, results.length - 1));
        } else if (event.key === "ArrowUp") {
            event.preventDefault();
            setActiveOption((index) => Math.max(index - 1, 0));
        } else if (event.key === "Enter") {
            event.preventDefault();
            const item = results[activeOption];
            if (item) pickCustomer(item);
        }
    };

    const onSubmit = handleSubmit((values) => {
        if (startProblem) {
            setServerError(startProblem);
            return;
        }
        setServerError("");
        createMutation.mutate({
            customerCode: values.customerCode,
            serviceCode: values.serviceCode,
            startsAt: values.startsAt,
            seat: values.seat || undefined,
            note: values.note.trim() || undefined,
        });
    });

    const searchForbidden = searchQuery.error instanceof ApiError && searchQuery.error.status === 403;
    const label = "mb-1.5 block text-sm font-bold text-[#2B1B24]";
    const input =
        "h-11 w-full rounded-xl border border-[#EADDE2] bg-white px-3 text-sm text-[#2B1B24] outline-none focus:border-[#F2A6BF] focus-visible:ring-2 focus-visible:ring-[#FFD4E1]";
    const fieldError = (message?: string) => (message ? <p className="mt-1 text-xs text-[#BE123C]">{message}</p> : null);

    return createPortal(
        <div
            className="fixed inset-0 z-[1600] flex items-end justify-center bg-[#2B1B24]/40 sm:items-center sm:p-4"
            onClick={() => {
                if (!submitting) onClose();
            }}>
            <div
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                tabIndex={-1}
                onClick={(event) => event.stopPropagation()}
                className="flex max-h-[94vh] w-full max-w-2xl flex-col rounded-t-[24px] bg-white shadow-[0_28px_80px_rgba(43,27,36,0.25)] outline-none sm:rounded-[24px]">
                <header className="flex items-start justify-between gap-3 border-b border-[#FFE3EC] px-5 py-4">
                    <div className="min-w-0">
                        <h2 id={titleId} className="font-sans text-base font-bold text-[#2B1B24]">
                            Đặt hộ khách
                        </h2>
                        <p className="mt-1 text-sm text-[#6E5D65]">
                            Cho khách gọi điện hoặc ghé cửa hàng. Khách nhận email xác nhận như khi tự đặt.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={submitting}
                        aria-label="Đóng"
                        className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-[#6E5D65] outline-none hover:bg-[#FFF0F5] focus-visible:ring-2 focus-visible:ring-[#B14063] disabled:opacity-60">
                        <X className="h-5 w-5" aria-hidden="true" />
                    </button>
                </header>

                <form id="staff-book-form" onSubmit={onSubmit} noValidate className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4">
                    {/* Khách hàng */}
                    <div>
                        <p className={label} id={`${listId}-label`}>
                            Khách hàng <span className="text-[#BE123C]">*</span>
                        </p>
                        {customer ? (
                            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#F2A6BF] bg-[#FFF4F7] px-3 py-2.5">
                                <div className="flex min-w-0 items-center gap-2.5">
                                    <UserRound className="h-5 w-5 shrink-0 text-[#B14063]" aria-hidden="true" />
                                    <div className="min-w-0">
                                        <p className="truncate text-sm font-bold text-[#2B1B24]">{customer.name || customer.email}</p>
                                        <p className="truncate text-xs text-[#6E5D65]">{customerLine(customer)}</p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    data-autofocus
                                    onClick={() => {
                                        setCustomer(null);
                                        setValue("customerCode", "");
                                    }}
                                    className="shrink-0 rounded-lg border border-[#F3DCE4] bg-white px-3 py-1.5 text-xs font-semibold text-[#2B1B24] outline-none hover:bg-[#FFF0F5] focus-visible:ring-2 focus-visible:ring-[#B14063]">
                                    Đổi khách
                                </button>
                            </div>
                        ) : (
                            <div className="relative">
                                <Search className="pointer-events-none absolute left-3 top-3 h-5 w-5 text-[#B9A7AF]" aria-hidden="true" />
                                <input
                                    data-autofocus
                                    type="search"
                                    role="combobox"
                                    aria-expanded={results.length > 0}
                                    aria-controls={listId}
                                    aria-labelledby={`${listId}-label`}
                                    aria-autocomplete="list"
                                    aria-activedescendant={results[activeOption] ? `${listId}-${activeOption}` : undefined}
                                    value={term}
                                    onChange={(event) => setTerm(event.target.value)}
                                    onKeyDown={onSearchKey}
                                    placeholder="Tìm theo tên, số điện thoại, email hoặc mã KH"
                                    className={`${input} pl-10`}
                                />
                                {debounced.length >= 2 ? (
                                    <div className="mt-2 rounded-xl border border-[#F3DCE4]">
                                        {searchQuery.isFetching && !results.length ? (
                                            <p className="px-3 py-3 text-sm text-[#6E5D65]">Đang tìm khách…</p>
                                        ) : searchQuery.isError ? (
                                            <p className="px-3 py-3 text-sm text-[#BE123C]">
                                                {searchForbidden
                                                    ? "Tài khoản của bạn chưa có quyền xem danh sách khách hàng."
                                                    : "Không tìm được khách lúc này. Thử lại sau ít phút."}
                                            </p>
                                        ) : !results.length ? (
                                            <p className="px-3 py-3 text-sm text-[#6E5D65]">
                                                Không thấy khách nào. Khách cần có tài khoản LuxBerry để đặt hộ.
                                            </p>
                                        ) : (
                                            <ul id={listId} role="listbox" aria-labelledby={`${listId}-label`} className="max-h-60 divide-y divide-[#F8E6EC] overflow-y-auto">
                                                {results.map((item, index) => {
                                                    const disabled = Boolean(item.isBlocked) || !item.customerCode;
                                                    return (
                                                        <li
                                                            key={item._id || item.customerCode || item.email}
                                                            id={`${listId}-${index}`}
                                                            role="option"
                                                            aria-selected={index === activeOption}
                                                            aria-disabled={disabled}
                                                            onMouseDown={(event) => event.preventDefault()}
                                                            onClick={() => pickCustomer(item)}
                                                            className={`flex items-center justify-between gap-3 px-3 py-2.5 text-sm ${
                                                                disabled ? "cursor-not-allowed bg-[#FAF8F9] text-[#8A7E84]" : "cursor-pointer hover:bg-[#FFF4F7]"
                                                            } ${index === activeOption && !disabled ? "bg-[#FFF4F7]" : ""}`}>
                                                            <span className="min-w-0">
                                                                <span className="block truncate font-semibold">{item.name || item.email}</span>
                                                                <span className="block truncate text-xs text-[#6E5D65]">{customerLine(item)}</span>
                                                            </span>
                                                            {item.isBlocked ? (
                                                                <span className="flex shrink-0 items-center gap-1 rounded-md bg-[#F6F4F5] px-2 py-0.5 text-xs font-semibold text-[#6F6369]">
                                                                    <Ban size={12} aria-hidden="true" /> Đã khoá
                                                                </span>
                                                            ) : !item.customerCode ? (
                                                                <span className="shrink-0 text-xs text-[#6F6369]">Chưa có mã KH</span>
                                                            ) : null}
                                                        </li>
                                                    );
                                                })}
                                            </ul>
                                        )}
                                    </div>
                                ) : (
                                    <p className="mt-1 text-xs text-[#6E5D65]">Gõ ít nhất 2 ký tự để tìm.</p>
                                )}
                            </div>
                        )}
                        {fieldError(errors.customerCode?.message)}
                    </div>

                    {/* Dịch vụ, ngày, phòng */}
                    <div className="grid gap-4 sm:grid-cols-2">
                        <label className="block sm:col-span-2">
                            <span className={label}>
                                Dịch vụ <span className="text-[#BE123C]">*</span>
                            </span>
                            <select {...register("serviceCode")} className={input} disabled={servicesQuery.isPending}>
                                <option value="">{servicesQuery.isPending ? "Đang tải dịch vụ…" : "Chọn dịch vụ"}</option>
                                {services.map((item) => (
                                    <option key={item.code} value={item.code}>
                                        {item.name} · {item.minutes} phút
                                    </option>
                                ))}
                            </select>
                            {servicesQuery.isError ? fieldError("Không tải được danh sách dịch vụ.") : fieldError(errors.serviceCode?.message)}
                        </label>
                        <label className="block">
                            <span className={label}>
                                Ngày <span className="text-[#BE123C]">*</span>
                            </span>
                            <input
                                type="date"
                                min={today}
                                {...register("date", {
                                    onChange: () => setValue("startsAt", ""),
                                })}
                                className={input}
                            />
                            {fieldError(errors.date?.message)}
                        </label>
                        <Controller
                            control={control}
                            name="seat"
                            render={({ field }) => (
                                <label className="block">
                                    <span className={label}>Phòng</span>
                                    <select
                                        value={field.value}
                                        onChange={(event) => field.onChange(Number(event.target.value))}
                                        className={input}>
                                        <option value={0}>Phòng nào còn trống</option>
                                        {rooms.map((room, index) => (
                                            <option key={`${index}-${room}`} value={index + 1}>
                                                {room}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                            )}
                        />
                    </div>

                    {/* Giờ */}
                    <div>
                        <p className={label}>
                            Giờ hẹn <span className="text-[#BE123C]">*</span>
                            {validDate ? <span className="font-normal text-[#6E5D65]"> · {longDateLabel(date, today)}</span> : null}
                        </p>
                        {!service ? (
                            <p className="rounded-xl bg-[#FFF7FA] px-3 py-3 text-sm text-[#6E5D65]">Chọn dịch vụ để xem giờ còn trống.</p>
                        ) : scheduleQuery.isError && !schedule ? (
                            <p className="rounded-xl bg-[#FFF1F2] px-3 py-3 text-sm text-[#BE123C]">
                                Không tải được lịch ngày này.{" "}
                                <button type="button" onClick={() => void scheduleQuery.refetch()} className="font-semibold underline">
                                    Thử lại
                                </button>
                            </p>
                        ) : !schedule ? (
                            <div className="h-24 rounded-xl bg-[#FBF1F5] motion-safe:animate-pulse" aria-busy="true" />
                        ) : !starts.some((item) => !item.blocked) ? (
                            <p className="rounded-xl bg-[#FFF7FA] px-3 py-3 text-sm text-[#6E5D65]">
                                Không còn giờ trống{seat ? " ở phòng này" : ""} cho dịch vụ {service.minutes} phút trong ngày đã chọn.
                            </p>
                        ) : (
                            <div role="radiogroup" aria-label="Giờ hẹn" className="grid grid-cols-4 gap-2 sm:grid-cols-6">
                                {starts.map((item) => {
                                    const selected = item.startsAt === startsAt;
                                    const disabled = Boolean(item.blocked);
                                    const why =
                                        item.blocked === "past" ? "đã qua" : item.blocked === "full" ? "kín phòng" : item.blocked === "customer" ? "khách trùng lịch" : `còn ${item.freeSeats.length} phòng`;
                                    return (
                                        <button
                                            key={item.startsAt}
                                            type="button"
                                            role="radio"
                                            aria-checked={selected}
                                            aria-label={`${formatMinutes(item.minutes)}, ${why}`}
                                            disabled={disabled}
                                            title={why}
                                            onClick={() => {
                                                setValue("startsAt", item.startsAt, { shouldValidate: true });
                                                setServerError("");
                                            }}
                                            className={`h-10 rounded-lg border text-sm font-semibold tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-[#B14063] ${
                                                selected
                                                    ? "border-[#B14063] bg-[#B14063] text-white"
                                                    : disabled
                                                      ? "cursor-not-allowed border-[#EFE7EB] bg-[#FAF8F9] text-[#B3A6AC] line-through"
                                                      : "border-[#F3DCE4] bg-white text-[#2B1B24] hover:border-[#F2A6BF] hover:bg-[#FFF4F7]"
                                            }`}>
                                            {formatMinutes(item.minutes)}
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                        {fieldError(errors.startsAt?.message)}
                        {startProblem ? <p className="mt-2 text-xs text-[#B45309]">{startProblem}</p> : null}
                    </div>

                    <label className="block">
                        <span className={label}>
                            Ghi chú <span className="font-normal text-[#6E5D65]">(không bắt buộc)</span>
                        </span>
                        <textarea
                            {...register("note")}
                            rows={2}
                            maxLength={APPOINTMENT_NOTE_MAX}
                            placeholder="Ví dụ: khách gọi hotline, da nhạy cảm"
                            className="w-full resize-none rounded-xl border border-[#EADDE2] px-3 py-2 text-sm outline-none focus:border-[#F2A6BF] focus-visible:ring-2 focus-visible:ring-[#FFD4E1]"
                        />
                        <span className="block text-right text-xs text-[#6E5D65]">
                            {(watch("note") || "").length}/{APPOINTMENT_NOTE_MAX}
                        </span>
                        {fieldError(errors.note?.message)}
                    </label>

                    {serverError ? (
                        <p role="alert" className="rounded-xl bg-[#FFF1F2] px-4 py-3 text-sm text-[#BE123C]">
                            {serverError}
                        </p>
                    ) : null}
                </form>

                <footer className="flex flex-wrap items-center justify-end gap-3 border-t border-[#FFE3EC] px-5 py-4 pb-[max(16px,env(safe-area-inset-bottom))]">
                    <p className="mr-auto min-w-0 text-sm text-[#6E5D65]">
                        {selectedStart && !selectedStart.blocked ? (
                            <>
                                <strong className="text-[#2B1B24]">{formatMinutes(selectedStart.minutes)}</strong>
                                {service ? ` – ${formatMinutes(selectedStart.minutes + service.minutes)}` : ""}
                                {seat && rooms[seat - 1] ? ` · ${rooms[seat - 1]}` : ""}
                            </>
                        ) : (
                            "Chưa chọn giờ"
                        )}
                    </p>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={submitting}
                        className="h-11 rounded-xl border border-[#EADDE2] px-4 text-sm font-semibold text-[#2B1B24] outline-none focus-visible:ring-2 focus-visible:ring-[#B14063] disabled:opacity-60">
                        Quay lại
                    </button>
                    <button
                        type="submit"
                        form="staff-book-form"
                        disabled={submitting}
                        aria-busy={submitting}
                        className="h-11 rounded-xl bg-[#B14063] px-5 text-sm font-bold text-white outline-none hover:bg-[#9A3354] focus-visible:ring-2 focus-visible:ring-[#B14063] focus-visible:ring-offset-2 disabled:bg-[#E6C9D3]">
                        {submitting ? "Đang đặt…" : "Đặt lịch"}
                    </button>
                </footer>
            </div>
        </div>,
        document.body,
    );
}
