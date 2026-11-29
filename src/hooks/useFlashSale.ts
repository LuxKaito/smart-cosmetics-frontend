"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";
import { isFlashWindowOpen, toTimeMs } from "../lib/flashSale";
import {
    getServerOffset,
    scheduleAtServerTime,
    serverNow,
    subscribeServerOffset,
} from "../lib/serverClock";
import {
    FLASH_SALE_CURRENT_QUERY_KEY,
    FLASH_SALE_STALE_TIME_MS,
    fetchCurrentFlashSale,
} from "../services/flashSaleService";
import type { CurrentFlashSale, CurrentFlashSaleResult, FlashInfo } from "../types/flashSale";

/** Khi đang chạy: tải lại mỗi phút để thanh "Đã bán x/y" không cũ quá lâu. */
const ACTIVE_REFRESH_MS = 60_000;

/** Mốc mà đợt đổi trạng thái: UPCOMING → giờ bắt đầu, ACTIVE → giờ kết thúc. */
export const flashSaleTargetIso = (sale: CurrentFlashSale) =>
    sale.status === "UPCOMING" ? sale.starts_at : sale.ends_at;

/**
 * Dữ liệu đã qua mốc mà API vẫn trả đợt cũ (cache 15 giây của backend): hỏi lại thưa dần, quá 10 phút thì thôi
 * (khối đã tự ẩn / tự đổi nhãn theo đồng hồ, không cần hỏi mãi).
 */
const staleRetryInterval = (data: CurrentFlashSaleResult | undefined): number | false => {
    const sale = data?.sale;
    if (!sale) return false;
    const target = toTimeMs(flashSaleTargetIso(sale));
    const elapsed = serverNow() - target;
    if (!Number.isFinite(elapsed) || elapsed < 0) return sale.status === "ACTIVE" ? ACTIVE_REFRESH_MS : false;
    if (elapsed < 30_000) return 5_000;
    if (elapsed < 120_000) return 15_000;
    if (elapsed < 600_000) return 60_000;
    return false;
};

/**
 * Đợt flash sale hiện tại (`GET /flash-sales/current`), dùng chung một khoá cho cả trang.
 * - `live`: khối trang chủ, hỏi lại định kỳ và khi quay lại tab.
 * - Không `live`: chỉ cần độ lệch đồng hồ (nhãn thẻ, dải trang chi tiết); không tự hỏi lại.
 */
export function useCurrentFlashSale({ enabled = true, live = false }: { enabled?: boolean; live?: boolean } = {}) {
    return useQuery({
        queryKey: FLASH_SALE_CURRENT_QUERY_KEY,
        queryFn: fetchCurrentFlashSale,
        enabled,
        staleTime: live ? FLASH_SALE_STALE_TIME_MS : 5 * 60_000,
        // API chưa có (404) hay lỗi mạng: thử lại một lần rồi để trang chủ về "Deal hot".
        retry: 1,
        refetchOnWindowFocus: live,
        refetchInterval: live ? (query) => staleRetryInterval(query.state.data) : false,
    });
}

/** Độ lệch đồng hồ hiện tại; component dựng lại khi lần đo sau lệch đáng kể so với lần trước. */
export function useServerOffset(): number {
    return useSyncExternalStore(subscribeServerOffset, getServerOffset, () => 0);
}

/**
 * Giờ máy chủ, cập nhật đúng đầu mỗi giây. null trước khi gắn vào DOM: trang chi tiết dựng ở server, giờ ở server và
 * trình duyệt khác nhau nên không được render số giây lúc hydrate.
 */
export function useServerNow(enabled = true): number | null {
    const offset = useServerOffset();
    const [now, setNow] = useState<number | null>(null);

    useEffect(() => {
        if (!enabled) return;
        let timer: ReturnType<typeof setTimeout> | undefined;
        const tick = () => {
            const current = serverNow();
            setNow(current);
            // Tính lại từ mốc tuyệt đối mỗi lần (không trừ dần), nên tab bị trình duyệt hãm timer vẫn đúng giờ.
            timer = setTimeout(tick, 1000 - (current % 1000) + 10);
        };
        tick();
        return () => {
            if (timer !== undefined) clearTimeout(timer);
        };
    }, [enabled, offset]);

    return enabled ? now : null;
}

/**
 * Đợt của dòng còn trong khung giờ không, không cần tick mỗi giây: hẹn một timer tới `ends_at` (theo đồng hồ đã chỉnh
 * lệch). Lần render đầu tin trạng thái backend gửi (khớp HTML dựng ở server), sau khi gắn vào DOM mới so giờ.
 */
export function useFlashWindowOpen(info: FlashInfo | null | undefined): boolean {
    const offset = useServerOffset();
    const [closed, setClosed] = useState(false);
    const status = info?.status;
    const startsAt = info?.starts_at;
    const endsAt = info?.ends_at;

    useEffect(() => {
        if (status !== "ACTIVE" || !endsAt) return;
        const snapshot = { status, starts_at: startsAt ?? "", ends_at: endsAt } as FlashInfo;
        setClosed(!isFlashWindowOpen(snapshot, serverNow()));
        const end = toTimeMs(endsAt);
        if (!Number.isFinite(end)) return;
        return scheduleAtServerTime(end, () => setClosed(true));
    }, [status, startsAt, endsAt, offset]);

    return status === "ACTIVE" && !closed;
}
