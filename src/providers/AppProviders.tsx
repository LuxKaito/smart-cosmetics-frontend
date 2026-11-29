"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactNode, useState } from "react";
import { Toaster } from "sonner";
import LoginPromptProvider from "../components/auth/LoginPromptProvider";
import AuthHydrator from "./AuthHydrator";

interface AppProvidersProps {
    children: ReactNode;
}

export default function AppProviders({ children }: AppProvidersProps) {
    const [queryClient] = useState(
        () =>
            new QueryClient({
                defaultOptions: {
                    queries: {
                        staleTime: 30_000,
                        retry: 1,
                        refetchOnWindowFocus: false,
                    },
                },
            }),
    );

    return (
        <QueryClientProvider client={queryClient}>
            <AuthHydrator />
            {/* Hộp mời đăng nhập dùng chung cho các chức năng cần tài khoản (useRequireLogin). */}
            <LoginPromptProvider>{children}</LoginPromptProvider>
            <Toaster position="top-right" richColors duration={4000} />
        </QueryClientProvider>
    );
}
