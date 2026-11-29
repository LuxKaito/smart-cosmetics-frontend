/**
 * "Ghi nhớ đăng nhập" chỉ nhớ EMAIL để điền sẵn lần sau. Mật khẩu không bao giờ lưu trong localStorage hay cookie: việc
 * lưu mật khẩu để trình quản lý mật khẩu của trình duyệt lo (ô email `autocomplete="username"`, ô mật khẩu
 * `autocomplete="current-password"`).
 */
const STORAGE_KEY = "luxberry.rememberedEmail";

export function readRememberedEmail(): string {
    if (typeof window === "undefined") return "";
    try {
        return window.localStorage.getItem(STORAGE_KEY) ?? "";
    } catch {
        // Trình duyệt chặn localStorage (chế độ riêng tư, chính sách công ty): coi như chưa nhớ gì.
        return "";
    }
}

/** Nhớ email khi người dùng chọn ghi nhớ; bỏ chọn thì xoá email đã nhớ (máy dùng chung). */
export function saveRememberedEmail(email: string | null): void {
    if (typeof window === "undefined") return;
    try {
        if (email) window.localStorage.setItem(STORAGE_KEY, email);
        else window.localStorage.removeItem(STORAGE_KEY);
    } catch {
        // Không lưu được thì thôi: đăng nhập vẫn thành công.
    }
}
