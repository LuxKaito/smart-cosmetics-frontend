"use client";

import { passwordStrength } from "../../lib/passwordRules";

const BAR_COLORS = ["", "#e0457b", "#f5a35c", "#8fc46a", "#3fa66b"];

/** Thanh độ mạnh mật khẩu dưới ô "Mật khẩu" (trang đăng ký, trang đặt lại mật khẩu). */
export default function PasswordStrengthMeter({ value }: { value: string }) {
    const strength = passwordStrength(value);
    if (!strength.level) return null;
    return (
        <div className="mt-2" aria-live="polite">
            <div className="flex gap-1" aria-hidden="true">
                {[1, 2, 3, 4].map((step) => (
                    <span
                        key={step}
                        className="h-1.5 flex-1 rounded-full bg-[#FFD4E1] transition-colors"
                        style={
                            step <= strength.level
                                ? { backgroundColor: BAR_COLORS[strength.level] }
                                : undefined
                        }
                    />
                ))}
            </div>
            <p className="mt-1 text-xs text-[#7A6A70]">
                Độ mạnh:{" "}
                <span className="font-semibold text-[#2B1B24]">
                    {strength.label}
                </span>
                {strength.hint ? ` · ${strength.hint}` : null}
            </p>
        </div>
    );
}
