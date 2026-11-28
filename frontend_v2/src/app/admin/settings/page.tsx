import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import SettingsForm from "../../../components/admin/settings/SettingsForm";
import { SERVER_API_PREFIX } from "../../../lib/config";
import type { User } from "../../../types/auth";

// Quyền của trang, cùng tên với PERMISSION.SETTINGS_MANAGE ở backend (BFF cũng kiểm tra lại ở /admin/settings).
const SETTINGS_PERMISSION = "settings.manage";

export const metadata: Metadata = { title: "Cài đặt cửa hàng" };

// Layout /admin đã chặn người không phải admin; trang này kiểm thêm quyền settings.manage giống cách layout đọc /auth/me.
async function resolveSettingsUser(): Promise<User | null> {
    const cookieStore = await cookies();
    const response = await fetch(`${SERVER_API_PREFIX}/auth/me`, {
        method: "GET",
        headers: {
            cookie: cookieStore.toString(),
        },
        cache: "no-store",
    }).catch(() => null);

    if (!response?.ok) return null;

    const payload = (await response.json().catch(() => null)) as
        | {
              success?: boolean;
              data?: { user?: User };
          }
        | null;

    if (!payload?.success || !payload.data?.user) return null;
    return payload.data.user;
}

export default async function AdminSettingsPage() {
    const user = await resolveSettingsUser();
    if (!user) redirect("/login?redirect=/admin/settings");
    if (!user.permissions?.includes(SETTINGS_PERMISSION)) redirect("/login?error=forbidden");

    return <SettingsForm />;
}
