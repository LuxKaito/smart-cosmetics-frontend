import { z } from "zod";

/** Luật mật khẩu của tài khoản (khớp BFF: `PASSWORD_MIN_LENGTH`, `PASSWORD_MAX_LENGTH` trong auth.dto.ts). */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 72;

/** Trường mật khẩu mới dùng chung cho trang đăng ký và trang đặt lại mật khẩu. */
export const newPasswordField = z
    .string()
    .min(PASSWORD_MIN_LENGTH, `Mật khẩu tối thiểu ${PASSWORD_MIN_LENGTH} ký tự.`)
    .max(PASSWORD_MAX_LENGTH, `Mật khẩu tối đa ${PASSWORD_MAX_LENGTH} ký tự.`);

export type PasswordStrength = {
    /** 0: chưa nhập, 1: yếu, 2: trung bình, 3: khá, 4: mạnh. */
    level: 0 | 1 | 2 | 3 | 4;
    label: string;
    hint: string;
};

/**
 * Độ mạnh để gợi ý cho người dùng, không chặn gửi form (luật bắt buộc chỉ là độ dài). Cộng điểm cho độ dài
 * và cho từng loại ký tự: chữ thường, chữ hoa, chữ số, ký tự đặc biệt.
 */
export function passwordStrength(value: string): PasswordStrength {
    if (!value) return { level: 0, label: "", hint: "" };
    if (value.length < PASSWORD_MIN_LENGTH) {
        return {
            level: 1,
            label: "Yếu",
            hint: `Cần ít nhất ${PASSWORD_MIN_LENGTH} ký tự.`,
        };
    }
    const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((re) =>
        re.test(value),
    ).length;
    const score = kinds + (value.length >= 12 ? 1 : 0);
    if (score <= 2) {
        return {
            level: 2,
            label: "Trung bình",
            hint: "Thêm chữ hoa, chữ số hoặc ký tự đặc biệt để mạnh hơn.",
        };
    }
    if (score === 3) {
        return {
            level: 3,
            label: "Khá",
            hint: "Dài từ 12 ký tự và đủ loại ký tự sẽ an toàn hơn.",
        };
    }
    return { level: 4, label: "Mạnh", hint: "Mật khẩu tốt." };
}
