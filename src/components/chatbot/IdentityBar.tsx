"use client";

import { useEffect, useState } from "react";
import LoginPromptButton from "../auth/LoginPromptButton";
import { LogIn, UserRoundCheck } from "lucide-react";
import { useAuthStore } from "../../stores/authStore";
import {
    fetchChatIdentity,
    type ChatIdentity,
} from "../../services/chatAccountService";

type IdentityState =
    | { status: "checking" }
    | { status: "ready"; identity: ChatIdentity }
    | { status: "error" };

/**
 * Cho khách thấy trợ lý đang trò chuyện với ai. Lấy từ chính chatbot (GET /ai/auth/me qua BFF), không đoán từ
 * trình duyệt: đây là danh tính chatbot thật sự dùng để đọc đơn hàng, lịch hẹn và trí nhớ.
 */
export function useChatIdentity(): IdentityState {
    const user = useAuthStore((state) => state.user);
    const sessionChecked = useAuthStore((state) => state.sessionChecked);
    const userKey = user?._id || user?.email || "guest";
    const isLoggedIn = Boolean(user);
    const [state, setState] = useState<IdentityState>({ status: "checking" });

    useEffect(() => {
        if (!sessionChecked) return;
        // Chưa đăng nhập (hoặc vừa đăng xuất) thì là khách vãng lai. Không hỏi chatbot lúc này: logoutUser xoá
        // trạng thái trên trình duyệt trước khi gọi /auth/logout, nên cookie phiên cũ có thể vẫn còn trong tích tắc.
        if (!isLoggedIn) {
            setState({
                status: "ready",
                identity: { customerId: null, fullName: null, isGuest: true },
            });
            return;
        }
        let alive = true;
        setState({ status: "checking" });
        fetchChatIdentity()
            .then((identity) => {
                if (alive) setState({ status: "ready", identity });
            })
            .catch(() => {
                if (alive) setState({ status: "error" });
            });
        return () => {
            alive = false;
        };
    }, [sessionChecked, userKey, isLoggedIn]);

    return state;
}

export default function IdentityBar({ state, inline = false }: { state: IdentityState; inline?: boolean }) {
    const isLoggedIn = useAuthStore((state) => Boolean(state.user));

    let content;
    if (state.status === "checking") {
        content = <span>Đang kiểm tra tài khoản…</span>;
    } else if (state.status === "error") {
        content = <span>Chưa kết nối được trợ lý. Bạn vẫn có thể thử gửi tin nhắn.</span>;
    } else if (!state.identity.isGuest) {
        content = (
            <span className="flex min-w-0 items-center gap-1.5">
                <UserRoundCheck className="h-3.5 w-3.5 shrink-0 text-[#F999B7]" aria-hidden="true" />
                <span className="truncate">
                    {inline ? "" : "Đang trò chuyện bằng tài khoản "}
                    <strong className="font-semibold text-[#2B1B24]">
                        {state.identity.fullName || state.identity.customerId}
                    </strong>
                </span>
            </span>
        );
    } else if (isLoggedIn) {
        // Tài khoản nhân viên / quản trị không có mã khách: trợ lý trả lời như với khách vãng lai.
        content = (
            <span>{inline ? "Chế độ khách" : "Tài khoản này không phải tài khoản khách hàng, trợ lý trả lời như với khách vãng lai."}</span>
        );
    } else {
        content = (
            <span className="flex flex-wrap items-center gap-x-1.5">
                <span>{inline ? "Chế độ khách" : "Bạn đang chat với tư cách khách."}</span>
                <LoginPromptButton
                    reason="chat"
                    className="inline-flex items-center gap-1 font-semibold text-[#B14063] hover:underline">
                    {inline ? null : <LogIn className="h-3.5 w-3.5" aria-hidden="true" />}
                    Đăng nhập
                </LoginPromptButton>
                {inline ? null : <span>để trợ lý xem đơn hàng và lịch hẹn của bạn.</span>}
            </span>
        );
    }

    return (
        <div
            className={inline
                ? "mt-1 text-xs leading-snug text-[#70606A]"
                : "shrink-0 border-b border-[#FFD4E1]/70 bg-white px-4 py-2 text-[11px] leading-4 text-[#7A6A70]"}
            aria-live="polite"
            data-testid="chat-identity">
            {content}
        </div>
    );
}
