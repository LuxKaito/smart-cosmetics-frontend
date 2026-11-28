"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { bookingService } from "../services/bookingService";
import { DATE_PATTERN } from "../lib/bookingTime";

/** Khoá cache dùng chung của lịch hẹn (đặt / đổi / huỷ xong thì làm mới các khoá này). */
export const bookingQueryKeys = {
    services: ["booking", "services"] as const,
    slots: (service: string, date: string) => ["booking", "slots", service, date] as const,
    slotsAll: ["booking", "slots"] as const,
    my: ["booking", "my"] as const,
    appointment: (code: string) => ["booking", "appointment", code] as const,
};

/** Dịch vụ tư vấn đang nhận đặt (công khai). */
export function useBookingServices() {
    return useQuery({
        queryKey: bookingQueryKeys.services,
        queryFn: bookingService.services,
        staleTime: 5 * 60_000,
    });
}

/** Khung giờ của một dịch vụ trong một ngày; giờ trống đổi nhanh nên chỉ coi là mới trong 30 giây. */
export function useBookingSlots(service: string, date: string, enabled = true) {
    return useQuery({
        queryKey: bookingQueryKeys.slots(service, date),
        queryFn: () => bookingService.slots(service, date),
        enabled: enabled && Boolean(service) && DATE_PATTERN.test(date),
        staleTime: 30_000,
        placeholderData: keepPreviousData,
        refetchOnWindowFocus: true,
    });
}
