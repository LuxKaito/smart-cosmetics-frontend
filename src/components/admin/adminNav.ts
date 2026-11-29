import {
    Banknote,
    Box,
    CalendarClock,
    ClipboardList,
    ContactRound,
    LayoutDashboard,
    Newspaper,
    Settings,
    TicketPercent,
    UsersRound,
    Zap,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

/**
 * Một nguồn cho thanh bên, chặn trang theo quyền và tiêu đề ở dải đầu trang (khung `/admin`, dùng chung cho quản trị
 * viên và nhân viên). Quyền là quyền BFF thật sự đòi ở API mà trang gọi (`@Permissions` trong controller của
 * `apps/bff`, kiểm tra kiểu "đủ tất cả"), nên menu ẩn đúng mục mà API cũng sẽ chặn.
 */

export interface AdminPage {
    href: string;
    title: string;
    /** Mô tả ngắn hiện dưới tiêu đề ở dải đầu trang. */
    subtitle: string;
    /** Mô tả theo quyền của người xem (thay `subtitle`), vd Tổng quan không nhắc "doanh thu" với nhân viên. */
    subtitleFor?: (permissions: readonly string[]) => string;
    /** Quyền phải có ĐỦ để mở trang (bỏ trống: ai vào được khung quản trị cũng mở được). */
    need?: string[];
    /** Chỉ khớp đúng đường dẫn (Tổng quan), không khớp trang con. */
    exact?: boolean;
    /** Trang con (`/admin/orders/DH001`): tiêu đề và quyền riêng. */
    detail?: { title: string; subtitle: string; need?: string[] };
    /** Có thì hiện ở thanh bên. */
    nav?: { group: AdminNavGroupId; label?: string; icon: LucideIcon };
}

export type AdminNavGroupId = "overview" | "sales" | "catalog" | "content" | "system";

const GROUP_TITLES: Record<AdminNavGroupId, string> = {
    overview: "Tổng quan",
    sales: "Bán hàng",
    catalog: "Sản phẩm & khuyến mãi",
    content: "Nội dung",
    system: "Hệ thống",
};

const GROUP_ORDER: AdminNavGroupId[] = ["overview", "sales", "catalog", "content", "system"];

/** Thứ tự trong mảng là thứ tự trong menu (theo nhóm). */
export const ADMIN_PAGES: AdminPage[] = [
    {
        href: "/admin",
        title: "Tổng quan",
        subtitle: "Tình hình đơn hàng, lịch hẹn và doanh thu của cửa hàng",
        // Chỉ kể những khối người xem thấy (cùng quyền với các nhóm của trang Tổng quan).
        subtitleFor: (permissions) => {
            const parts = [
                permissions.includes("order.get_all") ? "đơn hàng" : "",
                permissions.includes("appointment.manage") ? "lịch hẹn" : "",
                permissions.includes("statistics.view") ? "doanh thu" : "",
            ].filter(Boolean);
            if (!parts.length) return "Số liệu cửa hàng theo quyền của tài khoản";
            const list = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} và ${parts[parts.length - 1]}` : parts[0];
            return `Tình hình ${list} của cửa hàng`;
        },
        exact: true,
        nav: { group: "overview", icon: LayoutDashboard },
    },
    {
        href: "/admin/orders",
        title: "Đơn hàng",
        subtitle: "Xác nhận, cập nhật trạng thái và theo dõi mọi đơn hàng",
        need: ["order.get_all"],
        detail: { title: "Chi tiết đơn hàng", subtitle: "Thông tin đơn, thanh toán và lịch sử trạng thái" },
        nav: { group: "sales", icon: ClipboardList },
    },
    {
        href: "/admin/appointments",
        title: "Lịch hẹn tư vấn",
        subtitle:
            "Lịch đặt trên website, qua trợ lý AI hay do nhân viên tạo đều hiện ở đây. Bấm một ô để xem chi tiết và thao tác; bấm ô trống để đặt hộ khách.",
        // API lịch nhân viên (`/staff/appointments`) đòi `appointment.manage` cho cả xem lẫn thao tác.
        need: ["appointment.manage"],
        nav: { group: "sales", icon: CalendarClock },
    },
    {
        href: "/admin/customers",
        title: "Khách hàng",
        subtitle: "Tra cứu thông tin và lịch sử mua hàng của khách",
        need: ["customer.get_all"],
        // Trang chi tiết gọi cả `GET /staff/customers/:id` lẫn `/:id/orders` (cần thêm quyền xem đơn).
        detail: {
            title: "Chi tiết khách hàng",
            subtitle: "Thông tin liên hệ và lịch sử mua hàng",
            need: ["customer.get_by_id", "order.get_all"],
        },
        nav: { group: "sales", icon: ContactRound },
    },
    {
        href: "/admin/payments",
        title: "Đối soát chuyển khoản",
        subtitle:
            "Khoản tiền SePay báo về mà hệ thống chưa tự ghi nhận hết: sai nội dung, đơn đã huỷ hoặc hết hạn, chuyển thiếu hoặc thừa. Tiền thừa và tiền của đơn đã huỷ được hoàn ở chi tiết đơn.",
        need: ["payment.reconcile"],
        nav: { group: "sales", icon: Banknote },
    },
    {
        href: "/admin/products",
        title: "Sản phẩm",
        subtitle: "Quản lý và theo dõi tất cả sản phẩm trong cửa hàng",
        // Danh sách sản phẩm quản trị (`GET /admin/products`) đòi `product.update`; không có quyền "xem" riêng.
        need: ["product.update"],
        nav: { group: "catalog", icon: Box },
    },
    {
        href: "/admin/vouchers",
        title: "Khuyến mãi",
        subtitle: "Quản lý voucher và chương trình giảm giá",
        need: ["voucher.get_all"],
        nav: { group: "catalog", icon: TicketPercent },
    },
    {
        href: "/admin/flash-sales",
        title: "Flash Sale",
        subtitle: "Đặt khung giờ, sản phẩm, giá flash và số suất. Trang chủ đếm ngược theo đúng giờ của đợt.",
        // BFF dùng chung nhóm quyền voucher cho flash sale.
        need: ["voucher.get_all"],
        nav: { group: "catalog", icon: Zap },
    },
    {
        href: "/admin/content",
        title: "Nội dung",
        subtitle: "Quản lý bài viết và banner hiển thị trên cửa hàng",
        need: ["content.update"],
        nav: { group: "content", icon: Newspaper },
    },
    {
        href: "/admin/users",
        title: "Tài khoản & phân quyền",
        subtitle: "Quản lý người dùng và phân quyền truy cập hệ thống",
        need: ["user.get_all"],
        nav: { group: "system", icon: UsersRound },
    },
    {
        href: "/admin/settings",
        title: "Cài đặt cửa hàng",
        subtitle:
            "Thông tin cửa hàng, giao hàng, thanh toán, lịch tư vấn, hạng thành viên và tồn kho dùng chung cho website, trợ lý AI và email.",
        need: ["settings.manage"],
        nav: { group: "system", label: "Cài đặt", icon: Settings },
    },
    {
        href: "/admin/account/password",
        title: "Đổi mật khẩu",
        subtitle: "Đổi mật khẩu đăng nhập của tài khoản. Dùng mật khẩu mạnh và không dùng lại ở dịch vụ khác.",
    },
];

/** Khớp theo ranh giới đoạn đường dẫn: `/admin/orders` khớp `/admin/orders/DH001` nhưng không khớp `/admin/ordersx`. */
const matches = (page: AdminPage, path: string) =>
    path === page.href || (!page.exact && path.startsWith(`${page.href}/`));

export const isNavActive = (page: AdminPage, path: string) => matches(page, path);

/** Trang khớp đường dẫn (khớp dài nhất), kèm cờ đang ở trang con. */
export function findAdminPage(path: string): { page: AdminPage; isDetail: boolean } | null {
    const page = ADMIN_PAGES.filter((item) => matches(item, path)).sort((a, b) => b.href.length - a.href.length)[0];
    return page ? { page, isDetail: path !== page.href } : null;
}

const hasAll = (permissions: readonly string[], need?: string[]) =>
    !need || need.every((permission) => permissions.includes(permission));

/** Tiêu đề + mô tả cho dải đầu trang (mô tả theo quyền khi trang có `subtitleFor`); đường dẫn lạ (404 trong khung) thì không có. */
export function adminPageHeading(path: string, permissions: readonly string[] = []): { title: string; subtitle: string } | null {
    const hit = findAdminPage(path);
    if (!hit) return null;
    if (hit.isDetail && hit.page.detail) return { title: hit.page.detail.title, subtitle: hit.page.detail.subtitle };
    const page = hit.page;
    return { title: page.title, subtitle: page.subtitleFor ? page.subtitleFor(permissions) : page.subtitle };
}

/** Người dùng có mở được trang ở `path` không (trang con cần quyền của trang cha cộng quyền riêng của trang con). */
export function canOpenAdminPage(permissions: readonly string[], path: string): boolean {
    const hit = findAdminPage(path);
    if (!hit) return true;
    if (!hasAll(permissions, hit.page.need)) return false;
    return !hit.isDetail || hasAll(permissions, hit.page.detail?.need);
}

export interface AdminNavItem {
    page: AdminPage;
    label: string;
    icon: LucideIcon;
}

export interface AdminNavGroup {
    id: AdminNavGroupId;
    title: string;
    items: AdminNavItem[];
}

/** Nhóm menu theo quyền: mục thiếu quyền bị ẩn, nhóm không còn mục nào thì ẩn luôn tiêu đề. */
export function visibleNavGroups(permissions: readonly string[]): AdminNavGroup[] {
    return GROUP_ORDER.map((id) => ({
        id,
        title: GROUP_TITLES[id],
        items: ADMIN_PAGES.filter((page) => page.nav?.group === id && hasAll(permissions, page.need)).map((page) => ({
            page,
            label: page.nav?.label ?? page.title,
            icon: page.nav!.icon,
        })),
    })).filter((group) => group.items.length > 0);
}

export const userCan = (permissions: readonly string[] | undefined, permission: string) =>
    Boolean(permissions?.includes(permission));
