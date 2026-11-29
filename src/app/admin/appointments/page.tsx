import StaffSchedule from "../../../components/staff/schedule/StaffSchedule";
import { SCHEDULE_VIEWS, type ScheduleView } from "../../../components/staff/schedule/scheduleModel";
import { isValidDate, vietnamToday } from "../../../lib/bookingTime";

// Lịch hẹn tư vấn của nhân viên (/staff/appointments?view=day|week|list&date=YYYY-MM-DD).
// Khung trang là server component (đọc và kiểm tra tham số URL); lưới lịch tương tác là client component.

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";

export default async function StaffAppointmentsPage({ searchParams }: { searchParams: SearchParams }) {
    const params = await searchParams;
    const rawView = first(params.view);
    const rawDate = first(params.date);
    const view: ScheduleView = (SCHEDULE_VIEWS as readonly string[]).includes(rawView) ? (rawView as ScheduleView) : "day";
    const date = isValidDate(rawDate) ? rawDate : vietnamToday();

    return (
        <div className="min-w-0 space-y-4">
            <div>
                <h1 className="text-[26px] font-bold text-[#2B1B24]">Lịch hẹn tư vấn</h1>
                <p className="mt-1 text-sm text-[#6E5D65]">
                    Lịch đặt trên website, qua trợ lý AI hay do nhân viên tạo đều hiện ở đây. Bấm vào một ô để xem chi tiết và thao
                    tác; bấm ô trống để đặt hộ khách.
                </p>
            </div>
            <StaffSchedule initialView={view} initialDate={date} />
        </div>
    );
}
