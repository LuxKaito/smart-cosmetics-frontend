import type { Metadata } from "next";
import SettingsForm from "../../../components/admin/settings/SettingsForm";

export const metadata: Metadata = { title: "Cài đặt cửa hàng" };

// Quyền `settings.manage` do khung /admin chặn (`adminNav.ts` + `AdminPageGuard`): thiếu quyền thì hiện "Bạn không có
// quyền xem mục này" thay vì đẩy về trang đăng nhập; BFF cũng kiểm lại quyền ở /admin/settings.
export default function AdminSettingsPage() {
    return <SettingsForm />;
}
