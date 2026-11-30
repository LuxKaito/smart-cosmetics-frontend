import { revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { SERVER_API_PREFIX, serverApiHeaders } from "../../../../lib/config";
import { CONTENT_CACHE_TAG } from "../../../../services/contentService";

export const runtime = "nodejs";

const REQUIRED_PERMISSION = "content.update";
const AUTH_TIMEOUT_MS = 5000;

type MeResponse = { success?: boolean; data?: { user?: { permissions?: unknown } } } | null;

/**
 * Làm mới ngay dữ liệu banner / bài viết mà server Next đang giữ trong Data Cache (fetch gắn tag `content`, xem
 * `contentService.getData`). Trang quản trị Nội dung gọi sau mỗi lần lưu / xoá / đổi thứ tự / ghim.
 * Chỉ người có quyền `content.update`: chuyển cookie của người gọi sang `GET /auth/me` của BFF (như layout `/admin`);
 * không đăng nhập (hoặc BFF không xác nhận được) → 401, thiếu quyền → 403.
 */
export async function POST(request: NextRequest) {
    const cookie = request.headers.get("cookie") ?? "";
    if (!cookie) return NextResponse.json({ revalidated: false, message: "Chưa đăng nhập." }, { status: 401 });

    const response = await fetch(`${SERVER_API_PREFIX}/auth/me`, {
        method: "GET",
        headers: { cookie, Accept: "application/json", ...serverApiHeaders() },
        cache: "no-store",
        signal: AbortSignal.timeout(AUTH_TIMEOUT_MS),
    }).catch(() => null);
    const payload = response?.ok ? ((await response.json().catch(() => null)) as MeResponse) : null;
    const user = payload?.success ? payload.data?.user : undefined;
    if (!user) return NextResponse.json({ revalidated: false, message: "Chưa đăng nhập." }, { status: 401 });

    const permissions = Array.isArray(user.permissions) ? user.permissions : [];
    if (!permissions.includes(REQUIRED_PERMISSION)) {
        return NextResponse.json({ revalidated: false, message: "Không có quyền cập nhật nội dung." }, { status: 403 });
    }

    // This is a Route Handler, so use revalidateTag with immediate expiration.
    revalidateTag(CONTENT_CACHE_TAG, { expire: 0 });
    return NextResponse.json({ revalidated: true });
}
