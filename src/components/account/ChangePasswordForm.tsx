"use client";

import { useState, type FormEvent } from "react";
import { changePassword } from "../../services/authService";
import { getErrorMessage } from "../../lib/errors";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "../../lib/passwordRules";
import PasswordStrengthMeter from "../auth/PasswordStrengthMeter";

const emptyForm = { currentPassword: "", newPassword: "", confirmPassword: "" };

/**
 * Form đổi mật khẩu dùng chung cho khách (/account/change-password) và khung quản trị của quản trị viên lẫn nhân viên
 * (/admin/account/password; /staff/account/password cũ chuyển 308 về đó). `POST /auth/change-password` chạy cho mọi vai trò: máy chủ đăng xuất các phiên khác và
 * cấp cookie mới cho thiết bị này, nên người dùng vẫn ở lại trang sau khi đổi.
 */
export default function ChangePasswordForm({ className = "max-w-2xl" }: { className?: string }) {
    const [form, setForm] = useState(emptyForm);
    const [isSaving, setIsSaving] = useState(false);
    const [status, setStatus] = useState<{
        type: "error" | "success" | "";
        message: string;
    }>({ type: "", message: "" });

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        // Luật độ dài khớp BFF (passwordRules.ts); ô nhập đã có minLength/maxLength, kiểm lại để báo lỗi rõ bằng lời.
        if (form.newPassword.length < PASSWORD_MIN_LENGTH || form.newPassword.length > PASSWORD_MAX_LENGTH) {
            setStatus({
                type: "error",
                message: `Mật khẩu mới cần từ ${PASSWORD_MIN_LENGTH} đến ${PASSWORD_MAX_LENGTH} ký tự.`,
            });
            return;
        }
        if (form.newPassword === form.currentPassword) {
            setStatus({ type: "error", message: "Mật khẩu mới phải khác mật khẩu hiện tại." });
            return;
        }
        if (form.newPassword !== form.confirmPassword) {
            setStatus({
                type: "error",
                message: "Mật khẩu nhập lại chưa khớp.",
            });
            return;
        }

        setIsSaving(true);
        setStatus({ type: "", message: "" });
        try {
            await changePassword({
                currentPassword: form.currentPassword,
                newPassword: form.newPassword,
            });
            setForm(emptyForm);
            setStatus({
                type: "success",
                message:
                    "Đổi mật khẩu thành công. Các thiết bị khác đã được đăng xuất; thiết bị này vẫn giữ đăng nhập với phiên mới.",
            });
        } catch (error) {
            setStatus({
                type: "error",
                message: getErrorMessage(error, "Đổi mật khẩu thất bại."),
            });
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <form className={`${className} space-y-5`} onSubmit={handleSubmit}>
            <PasswordField
                label="Mật khẩu hiện tại"
                value={form.currentPassword}
                autoComplete="current-password"
                onChange={(value) =>
                    setForm((current) => ({
                        ...current,
                        currentPassword: value,
                    }))
                }
            />
            <div>
                <PasswordField
                    label="Mật khẩu mới"
                    value={form.newPassword}
                    onChange={(value) =>
                        setForm((current) => ({
                            ...current,
                            newPassword: value,
                        }))
                    }
                    minLength={PASSWORD_MIN_LENGTH}
                    maxLength={PASSWORD_MAX_LENGTH}
                />
                <PasswordStrengthMeter value={form.newPassword} />
            </div>
            <PasswordField
                label="Nhập lại mật khẩu mới"
                value={form.confirmPassword}
                onChange={(value) =>
                    setForm((current) => ({
                        ...current,
                        confirmPassword: value,
                    }))
                }
                minLength={PASSWORD_MIN_LENGTH}
                maxLength={PASSWORD_MAX_LENGTH}
            />
            <p className="text-xs text-[#7A6A70]">
                Mật khẩu mới cần từ {PASSWORD_MIN_LENGTH} đến {PASSWORD_MAX_LENGTH} ký tự và khác mật khẩu hiện tại. Sau
                khi đổi, mọi thiết bị khác đang đăng nhập tài khoản này sẽ bị đăng xuất.
            </p>
            {status.message ? (
                <div
                    role={status.type === "error" ? "alert" : "status"}
                    className={`rounded-xl border px-4 py-3 text-sm ${
                        status.type === "error"
                            ? "border-rose-200 bg-rose-50 text-rose-700"
                            : "border-emerald-200 bg-emerald-50 text-emerald-700"
                    }`}>
                    {status.message}
                </div>
            ) : null}
            <button
                type="submit"
                disabled={isSaving}
                className="rounded-xl bg-[#F999B7] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#ee86a7] disabled:cursor-not-allowed disabled:opacity-60">
                {isSaving ? "Đang cập nhật..." : "Đổi mật khẩu"}
            </button>
        </form>
    );
}

function PasswordField({
    label,
    value,
    onChange,
    minLength,
    maxLength,
    autoComplete = "new-password",
}: {
    label: string;
    value: string;
    onChange: (value: string) => void;
    minLength?: number;
    maxLength?: number;
    autoComplete?: string;
}) {
    return (
        <label className="block">
            <span className="mb-2 block text-sm font-semibold text-[#4A3540]">
                {label}
            </span>
            <input
                type="password"
                value={value}
                onChange={(event) => onChange(event.target.value)}
                required
                minLength={minLength}
                maxLength={maxLength}
                autoComplete={autoComplete}
                className="account-input"
            />
        </label>
    );
}
