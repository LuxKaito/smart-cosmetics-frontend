import { apiRequest } from "../lib/apiClient";
import { API_PREFIX, SERVER_API_PREFIX, serverApiHeaders } from "../lib/config";
import type { Voucher } from "../types/voucher";

const normalizeVoucher = (voucher: Voucher): Voucher => ({
    ...(voucher || {}),
    code: String(voucher?.code || "").toUpperCase(),
    discountValue: Number(voucher?.discountValue || 0),
    minOrderValue: Number(voucher?.minOrderValue || 0),
    maxDiscount:
        voucher?.maxDiscount === null || voucher?.maxDiscount === undefined
            ? null
            : Number(voucher.maxDiscount),
    usageLimit: Number(voucher?.usageLimit || 0),
    usedCount: Number(voucher?.usedCount || 0),
    missingAmount: Number(voucher?.missingAmount || 0),
    discountAmount: Number(voucher?.discountAmount || 0),
});

export async function fetchPublicVouchers(limit = 12): Promise<Voucher[]> {
    const data = await apiRequest<{ items?: Voucher[] }>({
        url: "/vouchers",
        params: { limit },
    });
    return (data.items || []).map(normalizeVoucher);
}

/**
 * Voucher công khai gọi bằng fetch (server component của trang chủ), cùng dạng với `fetchPublicVouchers` để dùng chung
 * khoá React Query `["public-vouchers"]`. `revalidate` (giây) cho phép server giữ kết quả trong Data Cache của Next.
 * Lỗi thì ném ra (nơi gọi bỏ qua và để trình duyệt tự tải lại).
 */
export async function requestPublicVouchers(limit = 12, revalidate?: number): Promise<Voucher[]> {
    const prefix = typeof window === "undefined" ? SERVER_API_PREFIX : API_PREFIX;
    const response = await fetch(`${prefix}/vouchers?limit=${limit}`, {
        headers: { Accept: "application/json", ...serverApiHeaders() },
        ...(revalidate !== undefined ? { next: { revalidate } } : { cache: "no-store" as const }),
        signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error(`Không tải được voucher (${response.status}).`);
    const body = (await response.json().catch(() => null)) as
        | { success?: boolean; data?: { items?: Voucher[] } }
        | null;
    if (!body || body.success === false) throw new Error("Phản hồi voucher không hợp lệ.");
    return (body.data?.items || []).map(normalizeVoucher);
}

export async function fetchMyVouchers(): Promise<Voucher[]> {
    const data = await apiRequest<{ items?: Voucher[] }>({
        url: "/vouchers/my",
    });
    return (data.items || []).map(normalizeVoucher);
}

export async function saveVoucher(code: string): Promise<Voucher> {
    const data = await apiRequest<{ voucher: Voucher; saved: boolean }>({
        url: `/vouchers/${encodeURIComponent(code)}/save`,
        method: "POST",
    });
    return normalizeVoucher(data.voucher);
}

