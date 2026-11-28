"use client";

import { useEffect } from "react";
import { fetchMe } from "../services/authService";
import { claimGuestSkinAnalyses } from "../services/skinService";
import { useAuthStore } from "../stores/authStore";
import { useCartStore } from "../stores/cartStore";

export default function AuthHydrator() {
    const hydrateAuth = useAuthStore((state) => state.hydrate);
    const setUser = useAuthStore((state) => state.setUser);
    const setSessionChecked = useAuthStore((state) => state.setSessionChecked);
    const hydrateCart = useCartStore((state) => state.hydrate);
    const refreshCart = useCartStore((state) => state.refresh);
    // Chỉ tài khoản khách hàng mới có bản phân tích da để nhận.
    const userId = useAuthStore((state) =>
        state.user?.role === "customer" ? state.user._id : undefined,
    );

    useEffect(() => {
        hydrateAuth();
        hydrateCart();

        void fetchMe()
            .then((data) => {
                if (data?.user) {
                    setUser(data.user);
                } else {
                    setUser(null);
                }
            })
            .catch(() => {
                setUser(null);
            })
            .finally(() => {
                setSessionChecked();
                void refreshCart();
            });
    }, [hydrateAuth, hydrateCart, refreshCart, setUser, setSessionChecked]);

    // Vừa đăng nhập (mật khẩu hoặc Google): nhận các bản phân tích da đã làm lúc còn là khách.
    useEffect(() => {
        if (userId) void claimGuestSkinAnalyses(userId);
    }, [userId]);

    return null;
}
