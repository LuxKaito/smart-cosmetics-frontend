import StaffSchedule from "../../../components/staff/schedule/StaffSchedule";
import { SCHEDULE_VIEWS, type ScheduleView } from "../../../components/staff/schedule/scheduleModel";
import { isValidDate, vietnamToday } from "../../../lib/bookingTime";

// Lịch hẹn tư vấn (/admin/appointments?view=day|week|list&date=YYYY-MM-DD; /staff/appointments cũ chuyển 308 về đây).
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
        // Tiêu đề và hướng dẫn ngắn nằm ở dải đầu khung quản trị (`adminNav.ts`).
        <div className="min-w-0 space-y-4">
            <StaffSchedule initialView={view} initialDate={date} />
        </div>
    );
}
