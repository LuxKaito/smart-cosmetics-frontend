"use client";

import type { ReactNode } from "react";
import { type LoginReason, useRequireLogin } from "./LoginPromptProvider";

export default function LoginPromptButton({
    reason,
    className,
    children = "Đăng nhập",
}: {
    reason: LoginReason;
    className?: string;
    children?: ReactNode;
}) {
    const requireLogin = useRequireLogin();

    return (
        <button type="button" className={className} onClick={() => requireLogin(reason)}>
            {children}
        </button>
    );
}
