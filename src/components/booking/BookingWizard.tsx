"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode, type Ref } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
    CalendarDays,
    CalendarPlus,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    Clock3,
    Info,
    ListChecks,
    LogIn,
    MapPin,
    Sparkles,
    UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { bookingQueryKeys, useBookingServices, useBookingSlots } from "../../hooks/useBooking";
import { useShopInfo } from "../../hooks/useShopInfo";
import {
    appointmentWhen,
    googleCalendarUrl,
    isValidDate,
    longDateLabel,
    shiftDate,
    TIME_PATTERN,
    vietnamToday,
    vnTimeOf,
} from "../../lib/bookingTime";
import {
    bookingErrorMessage,
    bookingErrorOf,
    bookingService,
    isSlotGoneError,
} from "../../services/bookingService";
import { useAuthStore } from "../../stores/authStore";
import LoginPromptButton from "../auth/LoginPromptButton";
import { useLoginPromptOnGuest, useRequireLogin } from "../auth/LoginPromptProvider";
import { APPOINTMENT_NOTE_MAX, type Appointment, type BookingService, type BookingSlot } from "../../types/booking";
import BookingDatePicker from "./BookingDatePicker";
import BookingProgress from "./BookingProgress";
import BookingSlotGrid, { ownAppointmentAt } from "./BookingSlotGrid";

// Trang đặt lịch tư vấn /appointments/new: 4 bước (dịch vụ → ngày → giờ → xác nhận), mọi lựa chọn nằm trên URL
// (?service=&date=&time=) để Back và chia sẻ link được; đặt xong chuyển sang ?booked=<mã lịch>
// (thêm &existing=1 khi khách gửi lại đúng lịch đã có: backend trả lịch cũ, không tạo lịch mới).

type Selection = { service?: string; date?: string; time?: string };

const buildQuery = (selection: Selection) => {
    const params = new URLSearchParams();
    if (selection.service) params.set("service", selection.service);
    if (selection.date) params.set("date", selection.date);
    if (selection.time) params.set("time", selection.time);
    return params.toString();
};

/** 120 → "2 giờ", 90 → "90 phút", 1440 → "1 ngày". */
const formatLead = (minutes: number) => {
    if (minutes >= 1440 && minutes % 1440 === 0) return `${minutes / 1440} ngày`;
    if (minutes >= 60 && minutes % 60 === 0) return `${minutes / 60} giờ`;
    return `${minutes} phút`;
};

const displayName = (user: { name?: string; firstName?: string; lastName?: string; email?: string } | null) =>
    user?.name?.trim() || [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim() || user?.email || "";

/**
 * Chỉ dựng sau khi trình duyệt đã gắn trang: nội dung phụ thuộc URL, phiên đăng nhập và dữ liệu tải ở trình duyệt
 * (Header có thể nạp xong /shop trước khi khối Suspense này hydrate), dựng trên server sẽ lệch khi hydrate.
 */
export default function BookingWizard() {
    const [mounted, setMounted] = useState(false);
    useEffect(() => setMounted(true), []);
    return mounted ? <BookingWizardContent /> : <BookingWizardSkeleton />;
}

export function BookingWizardSkeleton() {
    return (
        <div className="mx-auto max-w-6xl px-4 py-10" aria-busy="true" aria-label="Đang tải trang đặt lịch">
            <div className="h-8 w-64 max-w-full rounded-lg bg-[#FBF1F5]" />
            <div className="mt-6 h-10 rounded-full bg-[#FBF1F5]" />
            <div className="mt-6 h-72 rounded-[24px] bg-white ring-1 ring-[#FFE3EC]" />
        </div>
    );
}

function BookingWizardContent() {
    const router = useRouter();
    const pathname = usePathname() || "/appointments/new";
    const searchParams = useSearchParams();
    const queryClient = useQueryClient();
    const serviceParam = searchParams.get("service") || "";
    const dateParam = searchParams.get("date") || "";
    const rawTime = searchParams.get("time") || "";
    const timeParam = TIME_PATTERN.test(rawTime) ? rawTime : "";
    const bookedParam = searchParams.get("booked") || "";
    const existingParam = searchParams.get("existing") === "1";

    const user = useAuthStore((state) => state.user);
    const sessionChecked = useAuthStore((state) => state.sessionChecked);
    const requireLogin = useRequireLogin();
    const { data: shopInfo, isError: shopError, refetch: refetchShop } = useShopInfo();
    const servicesQuery = useBookingServices();
    const services = useMemo(() => servicesQuery.data ?? [], [servicesQuery.data]);
    const isCustomer = !user || user.role === "customer" || !user.role;
    // Lịch của chính khách để đánh dấu "Lịch của bạn" trên lưới giờ. Chưa tải xong hoặc lỗi thì lưới chạy như cũ,
    // backend vẫn chặn đặt trùng.
    const myQuery = useQuery({
        queryKey: bookingQueryKeys.my,
        queryFn: bookingService.my,
        enabled: Boolean(user) && isCustomer && !bookedParam,
        staleTime: 30_000,
    });
    const myAppointments = user && isCustomer ? myQuery.data : undefined;

    const today = vietnamToday();
    const maxDaysAhead = shopInfo?.booking.maxDaysAhead ?? 0;
    const maxDate = maxDaysAhead ? shiftDate(today, maxDaysAhead) : "";
    const selectedService = services.find((service) => service.code === serviceParam) ?? null;
    // Chưa có cài đặt (maxDaysAhead) thì tạm tin ngày trên URL, kiểm lại khi cài đặt về.
    const dateValid = isValidDate(dateParam) && dateParam >= today && (!maxDate || dateParam <= maxDate);

    const slotsQuery = useBookingSlots(serviceParam, dateParam, Boolean(selectedService) && dateValid);
    const slotsFresh =
        Boolean(slotsQuery.data) && slotsQuery.data?.date === dateParam && !slotsQuery.isPlaceholderData;
    const timeSlot = useMemo<BookingSlot | null>(() => {
        if (!timeParam || !slotsFresh) return null;
        return slotsQuery.data?.slots.find((slot) => slot.available && vnTimeOf(slot.startsAt) === timeParam) ?? null;
    }, [slotsFresh, slotsQuery.data, timeParam]);
    // Giờ trên URL trùng lịch của chính khách thì không cho xác nhận (giống ô "Lịch của bạn" trên lưới).
    const ownAtTime = timeSlot ? ownAppointmentAt(timeSlot, myAppointments) : undefined;
    const selectedSlot = ownAtTime ? null : timeSlot;
    // Đặt xong, danh sách "my" tải lại có lịch vừa đặt: không coi đó là giờ trùng trong lúc chuyển sang ?booked.
    const justBookedRef = useRef(false);
    useEffect(() => {
        // Đã sang trang kết quả: "Đặt thêm một lịch khác" quay lại wizard thì kiểm URL như bình thường.
        if (bookedParam) justBookedRef.current = false;
    }, [bookedParam]);

    const [notice, setNotice] = useState("");
    const [note, setNote] = useState("");
    const [submitError, setSubmitError] = useState("");

    const navigate = useCallback(
        (selection: Selection, mode: "push" | "replace" = "push") => {
            const query = buildQuery(selection);
            const url = query ? `${pathname}?${query}` : pathname;
            // history API: Next đồng bộ useSearchParams ngay, không phải chờ server dựng lại trang; mỗi bước một mục lịch sử.
            if (mode === "push") window.history.pushState(null, "", url);
            else window.history.replaceState(null, "", url);
        },
        [pathname],
    );

    // Bỏ tham số không còn hợp lệ (link cũ, dịch vụ vừa tạm ngừng, ngày quá hạn, giờ vừa hết chỗ).
    useEffect(() => {
        if (bookedParam || justBookedRef.current) return;
        if (servicesQuery.isSuccess && serviceParam && !selectedService) {
            setNotice("Dịch vụ trong đường dẫn hiện không còn nhận lịch. Bạn chọn dịch vụ khác nhé.");
            navigate({ date: dateParam }, "replace");
            return;
        }
        if (selectedService && dateParam && (!isValidDate(dateParam) || dateParam < today || (maxDate && dateParam > maxDate))) {
            setNotice("Ngày trong đường dẫn nằm ngoài thời gian nhận đặt. Bạn chọn ngày khác nhé.");
            navigate({ service: serviceParam }, "replace");
            return;
        }
        if (timeParam && slotsFresh && !selectedSlot) {
            setNotice(
                ownAtTime
                    ? `Bạn đã có lịch ${ownAtTime.code} vào giờ này. Bạn chọn giờ khác nhé.`
                    : "Giờ bạn chọn vừa hết chỗ hoặc không còn nhận đặt. Bạn chọn giờ khác nhé.",
            );
            navigate({ service: serviceParam, date: dateParam }, "replace");
        }
    }, [
        bookedParam,
        servicesQuery.isSuccess,
        serviceParam,
        selectedService,
        dateParam,
        today,
        maxDate,
        timeParam,
        slotsFresh,
        selectedSlot,
        ownAtTime,
        navigate,
    ]);

    const step = !selectedService ? 1 : !dateValid ? 2 : !timeParam ? 3 : 4;

    useLoginPromptOnGuest(bookedParam ? "appointmentHistory" : "booking", Boolean(bookedParam) || step === 4);

    // Đổi bước: đưa tiêu điểm tới tiêu đề bước mới (bàn phím / trình đọc màn hình) và cuộn lên nếu đang khuất.
    const headingRef = useRef<HTMLHeadingElement>(null);
    const firstRender = useRef(true);
    useEffect(() => {
        if (firstRender.current) {
            firstRender.current = false;
            return;
        }
        const heading = headingRef.current;
        if (!heading) return;
        heading.focus({ preventScroll: true });
        const top = heading.getBoundingClientRect().top;
        if (top < 80 || top > window.innerHeight * 0.6) {
            const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            window.scrollTo({ top: window.scrollY + top - 96, behavior: reduce ? "auto" : "smooth" });
        }
    }, [step, bookedParam]);

    const selectService = (service: BookingService) => {
        setNotice("");
        navigate({ service: service.code, date: dateValid ? dateParam : undefined });
    };
    const selectDate = (date: string) => {
        setNotice("");
        navigate({ service: serviceParam, date });
    };
    const selectTime = (slot: BookingSlot) => {
        setNotice("");
        setSubmitError("");
        const selection = { service: serviceParam, date: dateParam, time: vnTimeOf(slot.startsAt) };
        // Khách chưa đăng nhập: mời đăng nhập ngay tại bước chọn giờ thay vì chuyển trang; đăng nhập xong quay lại
        // đúng bước xác nhận với giờ vừa chọn. Chưa hỏi xong /auth/me thì cứ đi tiếp, bước 4 tự xử lý.
        if (sessionChecked && !requireLogin("booking", { redirectTo: `${pathname}?${buildQuery(selection)}` })) return;
        navigate(selection);
    };
    const goToStep = (target: number) => {
        setNotice("");
        if (target === 1) navigate({ date: dateValid ? dateParam : undefined });
        else if (target === 2) navigate({ service: serviceParam });
        else if (target === 3) navigate({ service: serviceParam, date: dateParam });
    };

    const createMutation = useMutation({
        mutationFn: bookingService.create,
        onSuccess: (appointment) => {
            justBookedRef.current = true;
            const { alreadyBooked, ...stored } = appointment;
            queryClient.setQueryData(bookingQueryKeys.appointment(appointment.code), stored);
            void queryClient.invalidateQueries({ queryKey: bookingQueryKeys.my });
            void queryClient.invalidateQueries({ queryKey: bookingQueryKeys.slotsAll });
            setNote("");
            // Thay mục lịch sử: Back hoặc tải lại không gửi lại yêu cầu đặt.
            const existing = alreadyBooked ? "&existing=1" : "";
            router.replace(`${pathname}?booked=${encodeURIComponent(appointment.code)}${existing}`, { scroll: false });
        },
        onError: (error) => {
            const message = bookingErrorMessage(error, "Chưa đặt được lịch. Bạn thử lại nhé.");
            if (isSlotGoneError(error)) {
                // Khung vừa hết chỗ: tải lại lưới giờ và quay về bước chọn giờ.
                void queryClient.invalidateQueries({ queryKey: bookingQueryKeys.slots(serviceParam, dateParam) });
                setNotice(message);
                navigate({ service: serviceParam, date: dateParam }, "replace");
                toast.error(message);
                return;
            }
            if (bookingErrorOf(error).code === "SERVICE_NOT_FOUND") {
                void queryClient.invalidateQueries({ queryKey: bookingQueryKeys.services });
            }
            setSubmitError(message);
        },
    });

    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!selectedSlot || !selectedService || createMutation.isPending) return;
        setSubmitError("");
        const trimmed = note.trim();
        createMutation.mutate({
            serviceCode: selectedService.code,
            // Gửi nguyên chuỗi giờ của khung (có múi giờ), không tự dựng lại từ ngày + giờ.
            startsAt: selectedSlot.startsAt,
            ...(trimmed ? { note: trimmed } : {}),
        });
    };

    if (bookedParam) {
        if (!sessionChecked) return <BookingWizardSkeleton />;
        if (!user) {
            return (
                <LoginPromptButton reason="appointmentHistory" className="font-semibold text-[#B14063] underline">
                    Đăng nhập để xem lịch hẹn
                </LoginPromptButton>
            );
        }
        return <BookingSuccess code={bookedParam} services={services} existing={existingParam} />;
    }

    const leadMinutes = shopInfo?.booking.leadMinutes ?? 0;
    const shopLine = shopInfo ? [shopInfo.shop.name, shopInfo.shop.address].filter(Boolean).join(" · ") : "";

    return (
        <div className="mx-auto max-w-6xl px-4 pb-32 pt-6 md:pt-10 lg:pb-16" data-motion="off">
            <header className="max-w-2xl">
                <p className="text-sm font-bold uppercase tracking-[0.12em] text-[#F06C98]">Đặt lịch tư vấn</p>
                <h1 className="mt-2 text-2xl font-bold text-[#2B1B24] sm:text-3xl">Gặp chuyên viên tại cửa hàng</h1>
                <p className="mt-2 text-sm leading-relaxed text-[#7A6A70]">
                    Chọn dịch vụ, ngày và giờ còn trống. Bạn có thể đổi giờ hoặc huỷ trong mục Lịch hẹn tư vấn của tài khoản.
                </p>
            </header>

            <div className="mt-6">
                <BookingProgress current={step} onStepClick={goToStep} />
            </div>

            <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
                <section
                    aria-labelledby="booking-step-heading"
                    className="min-w-0 rounded-[24px] bg-white p-4 shadow-[0_10px_30px_rgba(249,153,183,0.12)] ring-1 ring-[#FFE3EC] sm:p-6">
                    {step === 1 ? (
                        <>
                            <StepHeading headingRef={headingRef} title="Chọn dịch vụ" hint="Chọn buổi tư vấn hợp với nhu cầu của bạn." />
                            {notice ? <Notice>{notice}</Notice> : null}
                            <ServiceCards
                                services={services}
                                loading={servicesQuery.isPending}
                                error={servicesQuery.isError ? bookingErrorMessage(servicesQuery.error, "Không tải được dịch vụ.") : ""}
                                onRetry={() => void servicesQuery.refetch()}
                                selected={serviceParam}
                                onSelect={selectService}
                            />
                        </>
                    ) : step === 2 ? (
                        <>
                            <StepHeading
                                headingRef={headingRef}
                                title="Chọn ngày"
                                hint={
                                    shopInfo
                                        ? `Cửa hàng nhận lịch từ ${shopInfo.booking.open} tới ${shopInfo.booking.close} mỗi ngày.`
                                        : undefined
                                }
                            />
                            {notice ? <Notice>{notice}</Notice> : null}
                            {maxDate ? (
                                <BookingDatePicker value={dateParam} onChange={selectDate} today={today} maxDate={maxDate} />
                            ) : shopError ? (
                                <RetryBox message="Chưa tải được lịch làm việc của cửa hàng." onRetry={() => void refetchShop()} />
                            ) : (
                                <div className="h-48 rounded-2xl bg-[#FBF1F5] motion-safe:animate-pulse" aria-busy="true" />
                            )}
                        </>
                    ) : step === 3 ? (
                        <>
                            <StepHeading headingRef={headingRef} title="Chọn giờ" />
                            <div className="mb-4 flex items-center gap-2 rounded-2xl bg-[#FFF5F8] p-2 ring-1 ring-[#FFE3EC]">
                                <button
                                    type="button"
                                    onClick={() => selectDate(shiftDate(dateParam, -1))}
                                    disabled={dateParam <= today}
                                    aria-label="Ngày trước"
                                    className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-[#574650] outline-none focus-visible:ring-2 focus-visible:ring-[#F06C98] disabled:opacity-30">
                                    <ChevronLeft size={18} aria-hidden="true" />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => goToStep(2)}
                                    className="min-w-0 flex-1 rounded-xl px-2 py-1 text-center outline-none focus-visible:ring-2 focus-visible:ring-[#F06C98]">
                                    <span className="block truncate text-sm font-bold text-[#2B1B24]">{longDateLabel(dateParam, today)}</span>
                                    <span className="block text-xs font-semibold text-[#D84478]">Đổi ngày</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => selectDate(shiftDate(dateParam, 1))}
                                    disabled={Boolean(maxDate) && dateParam >= maxDate}
                                    aria-label="Ngày sau"
                                    className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-[#574650] outline-none focus-visible:ring-2 focus-visible:ring-[#F06C98] disabled:opacity-30">
                                    <ChevronRight size={18} aria-hidden="true" />
                                </button>
                            </div>
                            <BookingSlotGrid
                                service={serviceParam}
                                date={dateParam}
                                today={today}
                                maxDate={maxDate || dateParam}
                                onSelect={selectTime}
                                onPickDate={selectDate}
                                notice={notice}
                                myAppointments={myAppointments}
                            />
                        </>
                    ) : (
                        <form id="booking-confirm" onSubmit={submit} noValidate>
                            <StepHeading headingRef={headingRef} title="Xác nhận lịch hẹn" hint="Kiểm tra lại thông tin trước khi đặt." />
                            {!selectedSlot ? (
                                <div className="h-40 rounded-2xl bg-[#FBF1F5] motion-safe:animate-pulse" aria-busy="true" />
                            ) : !user ? (
                                <div className="rounded-2xl border border-dashed border-[#FFD4E1] bg-[#FFF7FA] p-5 text-center">
                                    <LogIn className="mx-auto h-8 w-8 text-[#F06C98]" aria-hidden="true" />
                                    <p className="mt-2 text-sm text-[#574650]">
                                        Bạn cần đăng nhập để xác nhận. Lựa chọn của bạn được giữ nguyên.
                                    </p>
                                    <LoginPromptButton
                                        reason="booking"
                                        className="mt-3 inline-flex h-11 items-center rounded-xl bg-[#F06C98] px-5 text-sm font-bold text-white outline-none hover:bg-[#D84478] focus-visible:ring-2 focus-visible:ring-[#F06C98] focus-visible:ring-offset-2">
                                        Đăng nhập để đặt lịch
                                    </LoginPromptButton>
                                </div>
                            ) : (
                                <div className="space-y-5">
                                    <div className="rounded-2xl bg-[#FAF8F9] p-4">
                                        <p className="flex items-center gap-2 text-sm font-bold text-[#2B1B24]">
                                            <UserRound size={16} className="text-[#F06C98]" aria-hidden="true" /> Thông tin của bạn
                                        </p>
                                        <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-3">
                                            <InfoItem label="Họ tên" value={displayName(user) || "--"} />
                                            <InfoItem label="Email" value={user.email || "--"} />
                                            <InfoItem
                                                label="Số điện thoại"
                                                value={
                                                    user.phone ? (
                                                        user.phone
                                                    ) : (
                                                        <Link href="/account" className="font-semibold text-[#D84478] hover:underline">
                                                            Thêm số điện thoại
                                                        </Link>
                                                    )
                                                }
                                            />
                                        </dl>
                                        <p className="mt-2 text-xs text-[#7A6A70]">Lấy từ tài khoản; sửa ở trang Tài khoản của bạn.</p>
                                    </div>

                                    <div>
                                        <label htmlFor="booking-note" className="text-sm font-bold text-[#2B1B24]">
                                            Ghi chú cho chuyên viên <span className="font-normal text-[#7A6A70]">(không bắt buộc)</span>
                                        </label>
                                        <textarea
                                            id="booking-note"
                                            value={note}
                                            onChange={(event) => setNote(event.target.value)}
                                            maxLength={APPOINTMENT_NOTE_MAX}
                                            rows={3}
                                            disabled={createMutation.isPending}
                                            aria-describedby="booking-note-count"
                                            placeholder="Ví dụ: da mình hay nổi mụn vùng cằm, đang dùng retinol…"
                                            className="mt-2 w-full resize-none rounded-xl border border-[#EADDE2] px-3 py-2 text-sm text-[#2B1B24] outline-none focus:border-[#F06C98] focus-visible:ring-2 focus-visible:ring-[#FFD4E1] disabled:opacity-60"
                                        />
                                        <p id="booking-note-count" className="text-right text-xs text-[#7A6A70]">
                                            {note.length}/{APPOINTMENT_NOTE_MAX}
                                        </p>
                                    </div>

                                    {selectedService?.prepare.length ? <PrepareList items={selectedService.prepare} /> : null}

                                    {leadMinutes ? (
                                        <p className="text-xs leading-5 text-[#7A6A70]">
                                            Bạn đổi giờ hoặc huỷ được trước giờ hẹn ít nhất {formatLead(leadMinutes)}, trong mục Lịch hẹn tư vấn.
                                        </p>
                                    ) : null}

                                    {!isCustomer ? (
                                        <Notice>
                                            Chỉ tài khoản khách hàng mới đặt được lịch hẹn. Nhân viên vui lòng dùng trang Lịch hẹn của
                                            khu nhân viên.
                                        </Notice>
                                    ) : null}

                                    {submitError ? (
                                        <p role="alert" className="rounded-xl bg-[#FFF1F2] px-4 py-3 text-sm text-[#BE123C]">
                                            {submitError}
                                        </p>
                                    ) : null}

                                    <button
                                        type="submit"
                                        disabled={createMutation.isPending || !isCustomer}
                                        aria-busy={createMutation.isPending}
                                        className="hidden h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#F06C98] text-base font-bold text-white shadow-[0_8px_18px_rgba(240,108,152,0.28)] outline-none transition-colors hover:bg-[#D84478] focus-visible:ring-2 focus-visible:ring-[#F06C98] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-[#E6C9D3] disabled:shadow-none lg:flex">
                                        <CalendarPlus size={18} aria-hidden="true" />
                                        {createMutation.isPending ? "Đang đặt lịch…" : "Xác nhận đặt lịch"}
                                    </button>
                                </div>
                            )}
                        </form>
                    )}
                </section>

                <aside className="hidden lg:block" aria-label="Tóm tắt lịch hẹn">
                    <div className="sticky top-28 rounded-[24px] bg-white p-5 shadow-[0_10px_30px_rgba(249,153,183,0.12)] ring-1 ring-[#FFE3EC]">
                        <h2 className="text-base font-bold text-[#2B1B24]">Lịch hẹn của bạn</h2>
                        <SummaryList
                            service={selectedService}
                            date={dateValid ? dateParam : ""}
                            slot={selectedSlot}
                            today={today}
                            shopLine={shopLine}
                        />
                    </div>
                </aside>
            </div>

            {/* Thanh tóm tắt dưới đáy (mobile, tablet); nút trợ lý nổi được đẩy lên trên thanh này (palette.css). */}
            <div
                data-sticky-buy-bar
                data-booking-bar
                aria-hidden="false"
                data-motion="off"
                className="fixed inset-x-0 bottom-0 z-[1300] border-t border-[#FFE3EC] bg-white/95 px-4 pb-[max(10px,env(safe-area-inset-bottom))] pt-2.5 shadow-[0_-8px_24px_rgba(43,27,36,0.1)] backdrop-blur lg:hidden">
                <div className="mx-auto flex max-w-3xl items-center gap-3">
                    <div className="min-w-0 flex-1" aria-live="polite">
                        <p className="truncate text-sm font-bold text-[#2B1B24]">
                            {selectedService ? selectedService.name : "Chưa chọn dịch vụ"}
                        </p>
                        <p className="truncate text-xs text-[#7A6A70]">
                            {dateValid
                                ? `${selectedSlot ? `${vnTimeOf(selectedSlot.startsAt)} · ` : ""}${longDateLabel(dateParam, today)}`
                                : `Bước ${step}/4`}
                        </p>
                    </div>
                    {step === 4 && user && selectedSlot ? (
                        <button
                            type="submit"
                            form="booking-confirm"
                            disabled={createMutation.isPending || !isCustomer}
                            aria-busy={createMutation.isPending}
                            className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-[#F06C98] px-4 text-sm font-bold text-white outline-none focus-visible:ring-2 focus-visible:ring-[#F06C98] focus-visible:ring-offset-2 disabled:bg-[#E6C9D3]">
                            {createMutation.isPending ? "Đang đặt…" : "Xác nhận đặt lịch"}
                        </button>
                    ) : step > 1 ? (
                        <button
                            type="button"
                            onClick={() => goToStep(step - 1)}
                            className="h-11 shrink-0 rounded-xl border border-[#EADDE2] px-4 text-sm font-semibold text-[#574650] outline-none focus-visible:ring-2 focus-visible:ring-[#F06C98]">
                            Quay lại
                        </button>
                    ) : null}
                </div>
            </div>
        </div>
    );
}

// ---------- Các phần nhỏ ----------

function StepHeading({
    headingRef,
    title,
    hint,
}: {
    headingRef: Ref<HTMLHeadingElement>;
    title: string;
    hint?: string;
}) {
    return (
        <div className="mb-4">
            <h2
                id="booking-step-heading"
                ref={headingRef}
                tabIndex={-1}
                className="text-lg font-bold text-[#2B1B24] outline-none sm:text-xl">
                {title}
            </h2>
            {hint ? <p className="mt-1 text-sm text-[#7A6A70]">{hint}</p> : null}
        </div>
    );
}

function Notice({ children }: { children: ReactNode }) {
    if (!children) return null;
    return (
        <p role="alert" className="mb-4 rounded-xl bg-[#FFF1F2] px-4 py-3 text-sm text-[#BE123C]">
            {children}
        </p>
    );
}

function RetryBox({ message, onRetry }: { message: string; onRetry: () => void }) {
    return (
        <div role="alert" className="rounded-2xl border border-[#FFD4E1] bg-white p-5 text-sm text-[#BE123C]">
            <p>{message}</p>
            <button
                type="button"
                onClick={onRetry}
                className="mt-3 h-10 rounded-xl border border-[#F06C98] px-4 font-semibold text-[#B8325F] outline-none focus-visible:ring-2 focus-visible:ring-[#F06C98]">
                Thử lại
            </button>
        </div>
    );
}

function InfoItem({ label, value }: { label: string; value: ReactNode }) {
    return (
        <div className="min-w-0">
            <dt className="text-xs text-[#7A6A70]">{label}</dt>
            <dd className="truncate font-semibold text-[#2B1B24]">{value}</dd>
        </div>
    );
}

function PrepareList({ items }: { items: string[] }) {
    return (
        <div className="rounded-2xl bg-[#FFF5F8] p-4 ring-1 ring-[#FFE3EC]">
            <p className="flex items-center gap-2 text-sm font-bold text-[#2B1B24]">
                <ListChecks size={16} className="text-[#F06C98]" aria-hidden="true" /> Bạn nhớ chuẩn bị
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-[#574650]">
                {items.map((item) => (
                    <li key={item}>{item}</li>
                ))}
            </ul>
        </div>
    );
}

function ServiceCards({
    services,
    loading,
    error,
    onRetry,
    selected,
    onSelect,
}: {
    services: BookingService[];
    loading: boolean;
    error: string;
    onRetry: () => void;
    selected: string;
    onSelect: (service: BookingService) => void;
}) {
    if (loading) {
        return (
            <div className="grid gap-3 sm:grid-cols-2" aria-busy="true" aria-label="Đang tải dịch vụ">
                {[0, 1].map((index) => (
                    <div key={index} className="h-44 rounded-2xl bg-[#FBF1F5] motion-safe:animate-pulse" />
                ))}
            </div>
        );
    }
    if (error) return <RetryBox message={error} onRetry={onRetry} />;
    if (!services.length) {
        return (
            <p className="rounded-2xl border border-dashed border-[#FFD4E1] bg-[#FFF7FA] p-6 text-center text-sm text-[#7A6A70]">
                Cửa hàng tạm thời chưa nhận lịch tư vấn. Bạn quay lại sau nhé.
            </p>
        );
    }
    return (
        <div className="grid gap-3 sm:grid-cols-2" role="group" aria-label="Dịch vụ tư vấn">
            {services.map((service) => {
                const isSelected = service.code === selected;
                return (
                    <button
                        key={service.code}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => onSelect(service)}
                        className={`group flex h-full flex-col rounded-2xl border p-4 text-left outline-none transition-[border-color,box-shadow] focus-visible:ring-2 focus-visible:ring-[#F06C98] focus-visible:ring-offset-2 ${
                            isSelected
                                ? "border-[#F06C98] bg-[#FFF5F8] shadow-[0_8px_20px_rgba(240,108,152,0.18)]"
                                : "border-[#EADDE2] bg-white hover:border-[#F999B7] hover:shadow-[0_8px_20px_rgba(240,108,152,0.12)]"
                        }`}>
                        <span className="flex items-start justify-between gap-3">
                            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#FFE3EC] text-[#D84478]">
                                <Sparkles size={20} aria-hidden="true" />
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-bold text-[#B8325F] ring-1 ring-[#FFD4E1]">
                                <Clock3 size={13} aria-hidden="true" /> {service.minutes} phút
                            </span>
                        </span>
                        <span className="mt-3 text-base font-bold leading-snug text-[#2B1B24]">{service.name}</span>
                        {service.description ? (
                            <span className="mt-1.5 text-sm leading-6 text-[#5F5056]">{service.description}</span>
                        ) : null}
                        {service.prepare.length ? (
                            <span className="mt-3 border-t border-dashed border-[#F4DEE6] pt-3 text-xs leading-5 text-[#7A6A70]">
                                <strong className="font-semibold text-[#574650]">Chuẩn bị: </strong>
                                {service.prepare.join(" · ")}
                            </span>
                        ) : null}
                        <span
                            className={`mt-auto pt-4 text-sm font-bold ${isSelected ? "text-[#D84478]" : "text-[#B8325F] group-hover:text-[#D84478]"}`}>
                            {isSelected ? "Đã chọn" : "Chọn dịch vụ này →"}
                        </span>
                    </button>
                );
            })}
        </div>
    );
}

function SummaryList({
    service,
    date,
    slot,
    today,
    shopLine,
}: {
    service: BookingService | null;
    date: string;
    slot: BookingSlot | null;
    today: string;
    shopLine: string;
}) {
    const rows: { icon: typeof Sparkles; label: string; value: string }[] = [
        { icon: Sparkles, label: "Dịch vụ", value: service ? `${service.name} (${service.minutes} phút)` : "" },
        { icon: CalendarDays, label: "Ngày", value: date ? longDateLabel(date, today) : "" },
        {
            icon: Clock3,
            label: "Giờ",
            value: slot ? `${vnTimeOf(slot.startsAt)}${slot.endsAt ? ` – ${vnTimeOf(slot.endsAt)}` : ""}` : "",
        },
        { icon: MapPin, label: "Địa điểm", value: shopLine },
    ];
    return (
        <dl className="mt-4 space-y-3">
            {rows.map(({ icon: Icon, label, value }) =>
                label === "Địa điểm" && !value ? null : (
                    <div key={label} className="flex items-start gap-3">
                        <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#FFF0F5] text-[#F06C98]">
                            <Icon size={16} aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                            <dt className="text-xs text-[#7A6A70]">{label}</dt>
                            <dd className={`text-sm ${value ? "font-semibold text-[#2B1B24]" : "italic text-[#B5A9AE]"}`}>
                                {value || "Chưa chọn"}
                            </dd>
                        </div>
                    </div>
                ),
            )}
        </dl>
    );
}

/** `existing`: khách gửi lại đúng lịch đã có, backend không tạo lịch mới và không gửi email lần nữa. */
function BookingSuccess({ code, services, existing }: { code: string; services: BookingService[]; existing: boolean }) {
    const { data: shopInfo } = useShopInfo();
    const appointmentQuery = useQuery({
        queryKey: bookingQueryKeys.appointment(code),
        queryFn: () => bookingService.get(code),
        staleTime: 60_000,
        retry: false,
    });
    const appointment: Appointment | undefined = appointmentQuery.data;
    const prepare = services.find((service) => service.code === appointment?.serviceCode)?.prepare ?? [];
    const location = shopInfo ? [shopInfo.shop.name, shopInfo.shop.address].filter(Boolean).join(", ") : "";
    const headingRef = useRef<HTMLHeadingElement>(null);
    useEffect(() => {
        headingRef.current?.focus({ preventScroll: true });
    }, []);

    const calendarHref = appointment
        ? googleCalendarUrl({
              title: `${appointment.serviceName} – ${shopInfo?.shop.name || "Lịch hẹn tư vấn"}`,
              startsAt: appointment.startsAt,
              endsAt: appointment.endsAt || appointment.startsAt,
              details: `Mã lịch hẹn: ${appointment.code}${appointment.note ? `\nGhi chú: ${appointment.note}` : ""}`,
              location,
          })
        : "";

    return (
        <div className="mx-auto max-w-2xl px-4 py-10 md:py-14">
            <section className="rounded-[28px] bg-white p-6 text-center shadow-[0_10px_30px_rgba(249,153,183,0.15)] ring-1 ring-[#FFE3EC] sm:p-8">
                {existing ? (
                    <Info className="mx-auto h-14 w-14 text-[#F06C98]" aria-hidden="true" />
                ) : (
                    <CheckCircle2
                        className="mx-auto h-14 w-14 text-[#F06C98] motion-safe:animate-in motion-safe:zoom-in-50 motion-safe:duration-500"
                        aria-hidden="true"
                    />
                )}
                <h1 ref={headingRef} tabIndex={-1} className="mt-3 text-2xl font-bold text-[#2B1B24] outline-none">
                    {existing ? "Bạn đã có lịch hẹn này" : "Đặt lịch thành công"}
                </h1>
                {existing ? (
                    <p className="mt-2 text-sm text-[#574650]">
                        Bạn đã đặt đúng dịch vụ và giờ này trước đó, nên LuxBerry giữ nguyên lịch cũ, không tạo thêm lịch và
                        không gửi thêm email.
                    </p>
                ) : null}
                <p className="mt-2 text-sm text-[#7A6A70]">Mã lịch hẹn của bạn</p>
                <p className="mt-1 inline-block rounded-2xl bg-[#FFF0F5] px-5 py-2 font-mono text-xl font-bold tracking-wider text-[#B8325F] ring-1 ring-[#FFD4E1]">
                    {code}
                </p>

                {appointment ? (
                    <dl className="mt-6 space-y-3 rounded-2xl bg-[#FAF8F9] p-4 text-left text-sm">
                        <SuccessRow icon={Sparkles} label="Dịch vụ" value={`${appointment.serviceName} (${appointment.durationMinutes} phút)`} />
                        <SuccessRow icon={Clock3} label="Thời gian" value={appointmentWhen(appointment.startsAt, appointment.endsAt)} />
                        {location ? <SuccessRow icon={MapPin} label="Địa điểm" value={location} /> : null}
                    </dl>
                ) : appointmentQuery.isPending ? (
                    <div className="mt-6 h-28 rounded-2xl bg-[#FBF1F5] motion-safe:animate-pulse" aria-busy="true" />
                ) : null}

                {appointment?.customerEmail && !existing ? (
                    <p className="mt-4 text-sm text-[#574650]">
                        Thư xác nhận sẽ được gửi tới <strong>{appointment.customerEmail}</strong>.
                    </p>
                ) : null}

                {prepare.length ? (
                    <div className="mt-4 text-left">
                        <PrepareList items={prepare} />
                    </div>
                ) : null}

                <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
                    {calendarHref ? (
                        <a
                            href={calendarHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#F06C98] px-5 text-sm font-bold text-white shadow-[0_8px_18px_rgba(240,108,152,0.28)] outline-none hover:bg-[#D84478] focus-visible:ring-2 focus-visible:ring-[#F06C98] focus-visible:ring-offset-2">
                            <CalendarPlus size={18} aria-hidden="true" /> Thêm vào Google Calendar
                        </a>
                    ) : null}
                    <Link
                        href="/account/appointments"
                        className="inline-flex h-12 items-center justify-center rounded-xl border-2 border-[#F06C98] px-5 text-sm font-bold text-[#B8325F] outline-none hover:bg-[#FFF0F5] focus-visible:ring-2 focus-visible:ring-[#F06C98] focus-visible:ring-offset-2">
                        Xem lịch hẹn
                    </Link>
                </div>
                <Link href="/appointments/new" className="mt-4 inline-block text-sm font-semibold text-[#7A6A70] hover:text-[#D84478] hover:underline">
                    Đặt thêm một lịch khác
                </Link>
            </section>
        </div>
    );
}

function SuccessRow({ icon: Icon, label, value }: { icon: typeof Sparkles; label: string; value: string }) {
    return (
        <div className="flex items-start gap-3">
            <Icon size={16} className="mt-0.5 shrink-0 text-[#F06C98]" aria-hidden="true" />
            <div className="min-w-0">
                <dt className="text-xs text-[#7A6A70]">{label}</dt>
                <dd className="font-semibold text-[#2B1B24]">{value}</dd>
            </div>
        </div>
    );
}
