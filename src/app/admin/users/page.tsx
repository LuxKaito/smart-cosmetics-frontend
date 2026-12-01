"use client";

import { Suspense, useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { Edit3, KeyRound, LockKeyhole, Plus, ShieldCheck, Unlock, UserCog } from "lucide-react";
import { toast } from "sonner";
import AccountFormDrawer from "../../../components/admin/AccountFormDrawer";
import AdminPagination from "../../../components/admin/AdminPagination";
import ConfirmDialog from "../../../components/admin/ConfirmDialog";
import StatusBadge from "../../../components/admin/StatusBadge";
import UserRoleForm from "../../../components/admin/UserRoleForm";
import { KpiCard, KpiRow, count } from "../../../components/admin/dashboard/dashboardUi";
import IconActionButton, { RowActions } from "../../../components/admin/ui/IconActionButton";
import ListTable, { CELL_MAIN, CELL_SUB, ListError, ROW, TD, TH, TableMessageRow } from "../../../components/admin/ui/ListTable";
import ListToolbar, { ToolbarButton, ToolbarSelect } from "../../../components/admin/ui/ListToolbar";
import StatusTabs from "../../../components/admin/ui/StatusTabs";
import { pickAllowed, readLimit, useListParams, useSearchParamText } from "../../../hooks/useListParams";
import { getErrorMessage } from "../../../lib/errors";
import { ADMIN_DEPARTMENT_LABELS, adminUserService, type AdminUserQuery } from "../../../services/adminUserService";
import { requestPasswordReset } from "../../../services/authService";
import { useAuthStore } from "../../../stores/authStore";
import type { AdminAssignableRole, AdminDepartment, AdminUser, AdminUserPayload } from "../../../types/admin";
import type { Pagination } from "../../../types/api";

const emptyPagination: Pagination = { page: 1, limit: 10, total: 0, pages: 1 };
const TOAST_OPTIONS = { duration: 1000 };
// Thông báo đã gửi link hiện lâu hơn các thông báo khác: quản trị cần đọc kịp email đích.
const RESET_TOAST_OPTIONS = { duration: 4000 };
const QUERY_KEY = ["admin-users"] as const;
const TABLE_ID = "admin-users-table";
const STATUS_VALUES = ["active", "blocked"] as const;
const ROLE_VALUES = ["admin", "staff"] as const;

const formatDate = (value?: string) => {
    if (!value) return "--";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "--" : date.toLocaleDateString("vi-VN");
};

export default function AdminUsersPage() {
    return (
        <Suspense fallback={null}>
            <UsersList />
        </Suspense>
    );
}

/**
 * Tài khoản & phân quyền (quyền `user.get_all`): tab Tất cả / Hoạt động / Đã khoá có số đếm, thanh công cụ tìm + vai
 * trò trên URL (`?status=&role=&q=`). Hai thẻ số liệu là số quản trị viên và nhân viên (bấm để lọc theo vai trò).
 */
function UsersList() {
    const queryClient = useQueryClient();
    const params = useListParams();
    const [searchText, setSearchText] = useSearchParamText(params);
    const status = pickAllowed(params.get("status"), STATUS_VALUES);
    const role = pickAllowed(params.get("role"), ROLE_VALUES);
    const keyword = params.get("q").trim();
    const limit = readLimit(params.get("limit"));

    const [drawerOpen, setDrawerOpen] = useState(false);
    const [editingRoleUser, setEditingRoleUser] = useState<AdminUser | null>(null);
    const [blockTarget, setBlockTarget] = useState<AdminUser | null>(null);
    const [savingBlock, setSavingBlock] = useState(false);
    const [resetTarget, setResetTarget] = useState<AdminUser | null>(null);
    const [sendingReset, setSendingReset] = useState(false);
    // Người đang đăng nhập (AuthHydrator nạp từ /auth/me). Chưa biết là ai thì khoá nút gửi link ở mọi dòng để không
    // gửi nhầm cho chính mình: quản trị tự đổi mật khẩu qua "Đổi mật khẩu" ở menu tài khoản.
    const currentUser = useAuthStore((state) => state.user);
    const isSelf = (user: AdminUser) =>
        !currentUser ||
        Boolean(currentUser._id && user._id && currentUser._id === user._id) ||
        Boolean(currentUser.email && user.email && currentUser.email.toLowerCase() === user.email.toLowerCase());

    const query: AdminUserQuery = {
        page: params.page,
        limit,
        search: keyword || undefined,
        role: role || undefined,
        isBlocked: status ? status === "blocked" : undefined,
    };
    const list = useQuery({
        queryKey: [...QUERY_KEY, "list", query],
        queryFn: () => adminUserService.list(query),
        placeholderData: keepPreviousData,
    });
    const stats = list.data?.stats;
    const users = list.data?.items ?? [];
    const filtered = Boolean(keyword || role);
    const reload = () => queryClient.invalidateQueries({ queryKey: QUERY_KEY });

    const createAccount = async (payload: AdminUserPayload) => {
        try {
            await adminUserService.create(payload);
            toast.success("Đã thêm tài khoản.", TOAST_OPTIONS);
            await reload();
        } catch (requestError) {
            toast.error(requestError instanceof Error ? requestError.message : "Không tạo được tài khoản.", TOAST_OPTIONS);
            throw requestError;
        }
    };

    const toggleBlock = async () => {
        if (!blockTarget?._id || blockTarget.role === "admin") return;
        try {
            setSavingBlock(true);
            await adminUserService.setBlocked(blockTarget._id, !blockTarget.isBlocked);
            toast.success(blockTarget.isBlocked ? "Đã mở khóa tài khoản." : "Đã khóa tài khoản.", TOAST_OPTIONS);
            setBlockTarget(null);
            await reload();
        } catch (requestError) {
            toast.error(
                requestError instanceof Error ? requestError.message : "Không cập nhật được trạng thái tài khoản.",
                TOAST_OPTIONS,
            );
        } finally {
            setSavingBlock(false);
        }
    };

    // Dùng lại luồng quên mật khẩu công khai: người dùng tự đặt mật khẩu mới qua link, quản trị không biết mật khẩu.
    // Máy chủ luôn trả cùng một câu (kể cả khi vượt giới hạn gửi), nên thông báo thành công chỉ xác nhận đã gửi yêu cầu.
    const sendResetLink = async () => {
        const email = resetTarget?.email;
        if (!resetTarget || !email || resetTarget.isBlocked || isSelf(resetTarget)) return;
        try {
            setSendingReset(true);
            await requestPasswordReset({ email });
            toast.success(`Đã gửi email đặt lại mật khẩu tới ${email}.`, {
                ...RESET_TOAST_OPTIONS,
                description: "Link hết hạn sau 30 phút; gửi link mới thì link cũ hết hiệu lực.",
            });
            setResetTarget(null);
        } catch (requestError) {
            toast.error(
                requestError instanceof Error ? requestError.message : "Không gửi được email đặt lại mật khẩu.",
                RESET_TOAST_OPTIONS,
            );
        } finally {
            setSendingReset(false);
        }
    };

    const saveRole = async ({ role: nextRole, department }: { role: AdminAssignableRole; department: AdminDepartment | "" }) => {
        if (!editingRoleUser?._id) return;
        try {
            await adminUserService.assignRole(editingRoleUser._id, nextRole);
            await adminUserService.update(editingRoleUser._id, { department });
            toast.success("Đã cập nhật phân quyền.", TOAST_OPTIONS);
            setEditingRoleUser(null);
            await reload();
        } catch (requestError) {
            toast.error(requestError instanceof Error ? requestError.message : "Không cập nhật được phân quyền.", TOAST_OPTIONS);
            throw requestError;
        }
    };

    const resetDisabledReason = (user: AdminUser) => {
        if (isSelf(user)) {
            return currentUser ? 'Tài khoản của bạn: dùng "Đổi mật khẩu" ở menu tài khoản' : "Đang xác định tài khoản đăng nhập...";
        }
        return user.isBlocked ? "Tài khoản đã khóa: mở khóa trước khi gửi link đặt lại mật khẩu" : "";
    };

    return (
        <div className="min-w-0 space-y-5">
            {/* Tiêu đề và mô tả trang nằm ở dải đầu khung quản trị (`adminNav.ts`). */}
            <KpiRow columns={2}>
                <KpiCard
                    label="Quản trị viên"
                    value={stats ? count(stats.admins) : "--"}
                    icon={ShieldCheck}
                    tone="pink"
                    href="/admin/users?role=admin"
                    sub="Toàn quyền quản trị cửa hàng"
                />
                <KpiCard
                    label="Nhân viên"
                    value={stats ? count(stats.staff) : "--"}
                    icon={UserCog}
                    tone="sky"
                    href="/admin/users?role=staff"
                    sub="Xử lý đơn hàng, lịch hẹn, khách hàng"
                />
            </KpiRow>

            <StatusTabs
                tabs={[
                    { value: "", label: "Tất cả", count: stats?.total },
                    { value: "active", label: "Hoạt động", count: stats ? Math.max(0, stats.total - stats.blocked) : undefined },
                    { value: "blocked", label: "Đã khoá", count: stats?.blocked },
                ]}
                value={status}
                onChange={(value) => params.write({ status: value || null })}
                label="Lọc tài khoản theo trạng thái"
                controls={TABLE_ID}
                actions={
                    <ToolbarButton onClick={() => setDrawerOpen(true)}>
                        <Plus size={17} aria-hidden="true" />
                        Thêm tài khoản
                    </ToolbarButton>
                }
            />

            <ListToolbar
                search={{ value: searchText, onChange: setSearchText, placeholder: "Tìm tên, email, SĐT…", label: "Tìm tài khoản" }}
                filtered={filtered}
                onReset={() => {
                    setSearchText("");
                    params.write({ q: null, role: null });
                }}>
                <ToolbarSelect aria-label="Lọc theo vai trò" value={role} onChange={(event) => params.write({ role: event.target.value || null })}>
                    <option value="">Mọi vai trò</option>
                    <option value="admin">Quản trị viên</option>
                    <option value="staff">Nhân viên</option>
                </ToolbarSelect>
            </ListToolbar>

            {list.isError ? <ListError>{getErrorMessage(list.error, "Không tải được tài khoản.")}</ListError> : null}

            <ListTable
                id={TABLE_ID}
                label="Danh sách tài khoản"
                columns={["29%", "16%", "12%", "12%", "12%", 144]}
                busy={list.isFetching}
                head={
                    <tr>
                        <th className={TH}>Người dùng</th>
                        <th className={TH}>Vai trò</th>
                        <th className={TH}>Điện thoại</th>
                        <th className={TH}>Trạng thái</th>
                        <th className={TH}>Ngày tạo</th>
                        <th className={`${TH} text-right`}>
                            <span className="sr-only">Thao tác</span>
                        </th>
                    </tr>
                }
                footer={
                    <AdminPagination
                        pagination={list.data?.pagination ?? { ...emptyPagination, limit }}
                        onPageChange={params.setPage}
                        onLimitChange={(next) => params.write({ limit: next === 10 ? null : next })}
                    />
                }>
                {list.isPending ? (
                    <TableMessageRow colSpan={6}>Đang tải tài khoản...</TableMessageRow>
                ) : users.length ? (
                    users.map((user) => {
                        const isAdmin = user.role === "admin";
                        const resetReason = resetDisabledReason(user);
                        return (
                            <tr key={String(user._id || user.email)} className={ROW}>
                                <td className={TD}>
                                    <span className={CELL_MAIN} title={user.name || "--"}>
                                        {user.name || "--"}
                                    </span>
                                    <span className={CELL_SUB} title={user.email}>
                                        {user.email}
                                    </span>
                                </td>
                                <td className={TD}>
                                    {renderRole(user.role)}
                                    <span className={`${CELL_SUB} mt-1`}>{renderDepartment(user.department)}</span>
                                </td>
                                <td className={`${TD} truncate text-[#2B1B24]`}>{user.phone || "--"}</td>
                                <td className={TD}>
                                    {user.isBlocked ? <StatusBadge tone="red">Đã khóa</StatusBadge> : <StatusBadge tone="green">Hoạt động</StatusBadge>}
                                </td>
                                <td className={`${TD} whitespace-nowrap text-[#6B5A62]`}>{formatDate(user.createdAt)}</td>
                                <td className={TD}>
                                    <RowActions>
                                        <IconActionButton
                                            label="Sửa vai trò và phòng ban"
                                            icon={Edit3}
                                            disabled={isAdmin}
                                            disabledReason="Không sửa vai trò của quản trị viên"
                                            onClick={() => setEditingRoleUser(user)}
                                        />
                                        <IconActionButton
                                            label={`Gửi link đặt lại mật khẩu tới ${user.email}`}
                                            icon={KeyRound}
                                            disabled={Boolean(resetReason)}
                                            disabledReason={resetReason}
                                            onClick={() => setResetTarget(user)}
                                        />
                                        {user.isBlocked ? (
                                            <IconActionButton
                                                label="Mở khoá tài khoản"
                                                icon={Unlock}
                                                tone="success"
                                                disabled={isAdmin}
                                                disabledReason="Không khoá / mở khoá tài khoản quản trị viên"
                                                onClick={() => setBlockTarget(user)}
                                            />
                                        ) : (
                                            <IconActionButton
                                                label="Khoá tài khoản"
                                                icon={LockKeyhole}
                                                tone="danger"
                                                disabled={isAdmin}
                                                disabledReason="Không khoá được tài khoản quản trị viên"
                                                onClick={() => setBlockTarget(user)}
                                            />
                                        )}
                                    </RowActions>
                                </td>
                            </tr>
                        );
                    })
                ) : (
                    <TableMessageRow colSpan={6}>
                        {filtered || status ? "Không có tài khoản nào khớp bộ lọc." : "Chưa có tài khoản nào."}
                    </TableMessageRow>
                )}
            </ListTable>

            <AccountFormDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} onSubmit={createAccount} />
            <UserRoleForm open={Boolean(editingRoleUser)} user={editingRoleUser} onClose={() => setEditingRoleUser(null)} onSubmit={saveRole} />
            <ConfirmDialog
                open={Boolean(blockTarget)}
                title={blockTarget?.isBlocked ? "Mở khóa tài khoản" : "Khóa tài khoản"}
                description={`Bạn có chắc chắn muốn ${blockTarget?.isBlocked ? "mở khóa" : "khóa"} tài khoản "${blockTarget?.email || ""}"?`}
                confirmLabel={blockTarget?.isBlocked ? "Mở khóa" : "Khóa tài khoản"}
                danger={!blockTarget?.isBlocked}
                isLoading={savingBlock}
                onClose={() => setBlockTarget(null)}
                onConfirm={() => void toggleBlock()}
            />
            <ConfirmDialog
                open={Boolean(resetTarget)}
                title="Gửi link đặt lại mật khẩu"
                description={`Gửi email đặt lại mật khẩu tới ${resetTarget?.email || ""}? Người dùng tự đặt mật khẩu mới qua link trong email (hết hạn sau 30 phút).`}
                confirmLabel="Gửi email"
                isLoading={sendingReset}
                onClose={() => setResetTarget(null)}
                onConfirm={() => void sendResetLink()}
            />
        </div>
    );
}

function renderRole(role?: string) {
    if (role === "admin") return <StatusBadge tone="pink">Quản trị viên</StatusBadge>;
    if (role === "staff") return <StatusBadge tone="orange">Nhân viên</StatusBadge>;
    return <StatusBadge tone="gray">--</StatusBadge>;
}

function renderDepartment(department?: AdminDepartment | "") {
    if (!department) return "Chưa có phòng ban";
    return ADMIN_DEPARTMENT_LABELS[department] || department;
}
