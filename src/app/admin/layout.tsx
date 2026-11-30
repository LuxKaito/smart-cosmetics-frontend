import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import AdminLayout from "../../components/admin/AdminLayout";
import AdminSessionFallback from "../../components/admin/AdminSessionFallback";
import ProtectedPage from "../../components/auth/ProtectedPage";
import { SERVER_API_PREFIX, serverApiHeaders } from "../../lib/config";
import type { User } from "../../types/auth";

async function resolveAdminUser(): Promise<User | null> {
    const cookieStore = await cookies();
    const response = await fetch(`${SERVER_API_PREFIX}/auth/me`, {
        method: "GET",
        headers: {
            cookie: cookieStore.toString(),
            ...serverApiHeaders(),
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

export default async function AdminRootLayout({
    children,
}: {
    children: ReactNode;
}) {
    const user = await resolveAdminUser();
    if (!user) {
        return (
            <ProtectedPage reason="admin">
                <AdminSessionFallback />
            </ProtectedPage>
        );
    }
    // Một khung cho quản trị viên và nhân viên; module nào hiện là do quyền (`permissions`) quyết định, xem `adminNav.ts`.
    if (user.role !== "admin" && user.role !== "staff") redirect("/login?error=forbidden");

    return <AdminLayout currentUser={user}>{children}</AdminLayout>;
}
