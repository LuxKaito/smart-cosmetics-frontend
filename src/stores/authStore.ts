import { create } from "zustand";
import type { User } from "../types/auth";
import {
    clearAuthStorage,
    getStoredUser,
    setStoredUser,
} from "../utils/authStorage";

interface AuthState {
    user: User | null;
    hydrated: boolean;
    /** true khi AuthHydrator đã hỏi xong /auth/me: lúc đó user = null mới thật sự là "chưa đăng nhập". */
    sessionChecked: boolean;
    /**
     * Trang khách đang đứng lúc bấm Đăng xuất (null khi không đăng xuất). Đăng xuất xoá người dùng ngay, trước khi
     * điều hướng về trang chủ xong: trang cần đăng nhập vừa rời đi không được tự mở hộp mời đăng nhập.
     */
    signOutFrom: string | null;
    setSignOutFrom: (pathname: string | null) => void;
    setSessionChecked: () => void;
    hydrate: () => void;
    setUser: (user: User | null) => void;
    clear: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
    user: null,
    hydrated: false,
    sessionChecked: false,
    signOutFrom: null,
    setSignOutFrom: (signOutFrom) => set({ signOutFrom }),
    setSessionChecked: () => set({ sessionChecked: true }),
    hydrate: () => {
        const user = getStoredUser();
        set({ user, hydrated: true });
    },
    setUser: (user) => {
        setStoredUser(user);
        set({ user });
    },
    clear: () => {
        clearAuthStorage();
        set({ user: null });
    },
}));
