"use client";

import { useEffect, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ApiError } from "../../../lib/errors";
import { DATE_PATTERN } from "../../../lib/bookingTime";
import { staffBookingService } from "../../../services/bookingService";

/** Khoá cache lịch nhân viên: `['staff-schedule', from, to]`; mọi thao tác xong làm mới cả nhánh `STAFF_SCHEDULE_KEY`. */
export const STAFF_SCHEDULE_KEY = ["staff-schedule"] as const;
export const staffScheduleKey = (from: string, to: string) => ["staff-schedule", from, to] as const;

/**
 * Lịch của cửa hàng trong một khoảng ngày (tối đa 7 ngày). Tự tải lại mỗi 60 giây và khi quay lại cửa sổ
 * (khách vừa đặt qua web / trợ lý AI, đồng nghiệp vừa chốt); đổi ngày thì giữ dữ liệu cũ tới khi có dữ liệu mới.
 */
export function useStaffSchedule(from: string, to: string, enabled = true) {
    return useQuery({
        queryKey: staffScheduleKey(from, to),
        queryFn: () => staffBookingService.schedule(from, to),
        enabled: enabled && DATE_PATTERN.test(from) && DATE_PATTERN.test(to),
        staleTime: 30_000,
        refetchInterval: 60_000,
        refetchOnWindowFocus: true,
        placeholderData: keepPreviousData,
        retry: (count, error) => !(error instanceof ApiError && (error.status === 401 || error.status === 403)) && count < 1,
    });
}

/** Mốc "bây giờ" (ms), cập nhật mỗi phút: vạch giờ hiện tại, nút Hoàn thành / Không đến, ô đã qua. */
export function useNow(intervalMs = 60_000) {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        const timer = window.setInterval(() => setNow(Date.now()), intervalMs);
        return () => window.clearInterval(timer);
    }, [intervalMs]);
    return now;
}

/** Truy vấn media phía client (false khi render trên server / lần đầu). */
export function useMediaQuery(query: string) {
    const [matches, setMatches] = useState(false);
    useEffect(() => {
        const media = window.matchMedia(query);
        const update = () => setMatches(media.matches);
        update();
        media.addEventListener("change", update);
        return () => media.removeEventListener("change", update);
    }, [query]);
    return matches;
}
