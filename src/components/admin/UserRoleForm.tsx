"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { AdminAssignableRole, AdminDepartment, AdminUser } from "../../types/admin";
import AdminFormModal, { AdminFormCancelButton, AdminFormFooter } from "./ui/AdminFormModal";

interface UserRoleFormProps {
    open: boolean;
    user?: AdminUser | null;
    onClose: () => void;
    onSubmit: (payload: { role: AdminAssignableRole; department: AdminDepartment | "" }) => Promise<void> | void;
}

const departmentOptions: Array<{ value: AdminDepartment; label: string }> = [
    { value: "sales", label: "Sales" },
    { value: "warehouse", label: "Warehouse" },
    { value: "support", label: "Support" },
    { value: "marketing", label: "Marketing" },
];

// Vai trò / phòng ban hiện tại của tài khoản, như form hiện lúc mở.
const initialRoleOf = (user?: AdminUser | null): AdminAssignableRole => (user?.role === "admin" ? "admin" : "staff");
const initialDepartmentOf = (user?: AdminUser | null) => (user?.department as AdminDepartment | "") || "sales";

export default function UserRoleForm({ open, user, onClose, onSubmit }: UserRoleFormProps) {
    const [role, setRole] = useState<AdminAssignableRole>("staff");
    const [department, setDepartment] = useState<AdminDepartment | "">("sales");
    const [submitting, setSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState("");

    useEffect(() => {
        if (!open) return;
        setRole(initialRoleOf(user));
        setDepartment(initialDepartmentOf(user));
        setSubmitError("");
    }, [open, user]);

    const dirty = role !== initialRoleOf(user) || department !== initialDepartmentOf(user);

    if (!open) return null;

    const submit = async () => {
        try {
            setSubmitting(true);
            setSubmitError("");
            await onSubmit({ role, department });
            onClose();
        } catch (requestError) {
            setSubmitError(
                requestError instanceof Error
                    ? requestError.message
                    : "Không cập nhật được phân quyền.",
            );
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <AdminFormModal
            open={open}
            title="Sửa tài khoản"
            description={<p className="truncate">{user?.name || user?.email || "Tài khoản"}</p>}
            dirty={dirty}
            busy={submitting}
            onClose={onClose}
            closeButton
            className="max-h-[92vh] max-w-[680px] rounded-[22px]">
                <form
                    className="mt-6 grid gap-4"
                    onSubmit={(event) => {
                        event.preventDefault();
                        void submit();
                    }}>
                    <Field label="Vai trò">
                        <select
                            value={role}
                            onChange={(event) => setRole(event.target.value as AdminAssignableRole)}
                            className="admin-input">
                            {/* Tài khoản đang khoá không nâng lên quản trị viên được (backend: BLOCKED_ADMIN_NOT_ALLOWED). */}
                            <option value="admin" disabled={user?.isBlocked === true && user?.role !== "admin"}>
                                Admin
                            </option>
                            <option value="staff">Nhân viên</option>
                        </select>
                        {user?.isBlocked && user?.role !== "admin" ? (
                            <span className="mt-1 block text-xs text-[#7A6A70]">
                                Mở khóa tài khoản trước khi nâng lên quản trị viên.
                            </span>
                        ) : null}
                    </Field>

                    <Field label="Phòng ban">
                        <select
                            value={department || "sales"}
                            onChange={(event) => setDepartment(event.target.value as AdminDepartment)}
                            className="admin-input">
                            {departmentOptions.map((option) => (
                                <option key={option.value} value={option.value}>
                                    {option.label}
                                </option>
                            ))}
                        </select>
                    </Field>

                    {submitError ? (
                        <p className="rounded-xl bg-[#FFE7EE] px-4 py-3 text-sm text-[#E11D48]">
                            {submitError}
                        </p>
                    ) : null}

                    <AdminFormFooter>
                        <AdminFormCancelButton className="h-11 min-w-[120px] rounded-xl border border-[#F1E7EC] bg-white px-5 text-sm font-semibold text-[#2B1B24] disabled:opacity-60" />
                        <button
                            type="submit"
                            disabled={submitting}
                            className="h-11 min-w-[120px] rounded-xl bg-[#F999B7] px-5 text-sm font-semibold text-white disabled:opacity-65">
                            {submitting ? "Đang lưu..." : "Lưu thay đổi"}
                        </button>
                    </AdminFormFooter>
                </form>
        </AdminFormModal>
    );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
    return (
        <label className="block">
            <span className="mb-2 block text-sm font-semibold text-[#2B1B24]">{label}</span>
            {children}
        </label>
    );
}
