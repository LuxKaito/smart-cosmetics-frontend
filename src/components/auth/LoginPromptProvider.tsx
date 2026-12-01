"use client";

import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";
import { useModalDialog } from "../../hooks/useModalDialog";
import { canOptimizeImage } from "../../lib/images";
import { uiImage } from "../../lib/media/uiImage";
import { safeRedirectPath } from "../../lib/safeRedirect";
import { useAuthStore } from "../../stores/authStore";

const FLASH_SALE_CAT = uiImage("/mascots/flash-sale-cat.png");

/** Các chức năng cần tài khoản; mỗi chức năng có một câu giải thích riêng để khách hiểu vì sao nên đăng nhập. */
export type LoginReason =
    | "favorites" | "review" | "booking" | "appointmentHistory" | "voucher"
    | "checkout" | "orders" | "chat" | "skin" | "account" | "admin";

export interface LoginPromptContent {
    /** Mặc định "Thành viên LuxBerry". */
    title?: string;
    message: string;
}

export interface RequireLoginOptions {
    /** Trang muốn quay lại sau khi đăng nhập; mặc định là URL hiện tại. */
    redirectTo?: string;
}

/**
 * Trả về true khi đã có người dùng trong store. Nếu chưa, mở hộp ngay và trả về false.
 * Nếu phiên đang được kiểm tra và sau đó xác nhận đã đăng nhập, hộp sẽ tự đóng.
 */
export type RequireLogin = (reason: LoginReason | LoginPromptContent, options?: RequireLoginOptions) => boolean;

const DEFAULT_TITLE = "Thành viên LuxBerry";

const REASON_MESSAGES: Record<LoginReason, string> = {
    favorites: "Đăng nhập để lưu sản phẩm yêu thích và xem lại trên mọi thiết bị.",
    review: "Đăng nhập để viết đánh giá cho sản phẩm bạn đã mua.",
    booking: "Đăng nhập để xác nhận lịch hẹn tư vấn, lựa chọn của bạn vẫn được giữ nguyên.",
    appointmentHistory: "Đăng nhập để xem và quản lý các lịch hẹn tư vấn của bạn.",
    voucher: "Đăng nhập để lưu voucher và dùng ngay khi thanh toán.",
    checkout: "Đăng nhập để thanh toán nhanh hơn, giỏ hàng của bạn vẫn được giữ nguyên.",
    orders: "Đăng nhập để xem và theo dõi các đơn hàng của bạn.",
    chat: "Đăng nhập để trợ lý xem đơn hàng, lịch hẹn và nhớ loại da của bạn.",
    skin: "Đăng nhập để lưu kết quả phân tích da vào tài khoản và xem lại trong lịch sử.",
    account: "Đăng nhập để quản lý thông tin, đơn hàng, voucher và lịch hẹn của bạn.",
    admin: "Đăng nhập bằng tài khoản quản trị hoặc nhân viên để tiếp tục.",
};

interface PromptState {
    pathname: string;
    title: string;
    message: string;
    redirect: string;
}

const LoginPromptContext = createContext<RequireLogin | null>(null);

/** Link đăng nhập / đăng ký kèm trang quay lại; trang chủ thì không cần tham số. */
const authHref = (base: "/login" | "/register", redirect: string) =>
    redirect === "/" ? base : `${base}?redirect=${encodeURIComponent(redirect)}`;

/**
 * Hộp "mời đăng nhập" dùng chung: chức năng cần tài khoản (yêu thích, lưu voucher, đánh giá, đặt lịch…) hiện lời
 * giải thích hợp với chức năng đó và để khách tự chọn Đăng nhập / Đăng ký, thay vì đẩy thẳng sang trang đăng nhập.
 * Gắn một lần ở AppProviders; context chỉ chứa hàm `requireLogin` (ổn định) để mở hộp không làm các thẻ sản phẩm
 * dựng lại.
 */
export default function LoginPromptProvider({ children }: { children: ReactNode }) {
    const [prompt, setPrompt] = useState<PromptState | null>(null);
    const [mounted, setMounted] = useState(false);
    const pathname = usePathname();
    const isLoggedIn = useAuthStore((state) => Boolean(state.user));

    useEffect(() => setMounted(true), []);

    const requireLogin = useCallback<RequireLogin>((reason, options) => {
        // Đọc store lúc bấm, không qua closure: hàm này giữ nguyên suốt đời provider.
        if (useAuthStore.getState().user) return true;
        const content = typeof reason === "string" ? { message: REASON_MESSAGES[reason] } : reason;
        const { pathname, search, hash } = window.location;
        setPrompt({
            pathname,
            title: content.title || DEFAULT_TITLE,
            message: content.message,
            // Chỉ nhận đường dẫn nội bộ; giá trị lạ thì quay về trang chủ.
            redirect: safeRedirectPath(options?.redirectTo ?? `${pathname}${search}${hash}`, "/"),
        });
        return false;
    }, []);

    // Đổi trang (Back, bấm link trong hộp) hoặc vừa đăng nhập xong (/auth/me trả về sau cú bấm): hộp không còn cần.
    useEffect(() => {
        setPrompt((current) => current?.pathname === pathname ? current : null);
        // Đã rời trang lúc bấm Đăng xuất: quay lại trang đó thì lại được mời đăng nhập như thường.
        const { signOutFrom, setSignOutFrom } = useAuthStore.getState();
        if (signOutFrom && signOutFrom !== pathname) setSignOutFrom(null);
    }, [pathname]);
    useEffect(() => {
        if (isLoggedIn) setPrompt(null);
    }, [isLoggedIn]);

    return (
        <LoginPromptContext.Provider value={requireLogin}>
            {children}
            {mounted
                ? createPortal(
                      <LoginPromptDialog
                          prompt={!isLoggedIn && prompt?.pathname === pathname ? prompt : null}
                          onClose={() => setPrompt(null)}
                      />,
                      document.body,
                  )
                : null}
        </LoginPromptContext.Provider>
    );
}

/** `const requireLogin = useRequireLogin(); if (!requireLogin("favorites")) return;` */
export function useRequireLogin(): RequireLogin {
    const requireLogin = useContext(LoginPromptContext);
    if (!requireLogin) throw new Error("useRequireLogin phải nằm trong LoginPromptProvider (AppProviders).");
    return requireLogin;
}

export function useLoginPromptOnGuest(reason: LoginReason, enabled = true) {
    const pathname = usePathname();
    const user = useAuthStore((state) => state.user);
    const sessionChecked = useAuthStore((state) => state.sessionChecked);
    // Vừa bấm Đăng xuất ở trang này và đang về trang chủ: người dùng đã bị xoá nhưng không cần mời đăng nhập.
    const leavingAfterSignOut = useAuthStore((state) => state.signOutFrom === pathname);
    const requireLogin = useRequireLogin();
    const isGuest = sessionChecked && !user && !leavingAfterSignOut;

    useEffect(() => {
        if (enabled && isGuest) requireLogin(reason);
    }, [enabled, isGuest, pathname, reason, requireLogin]);

    return { user, sessionChecked };
}

function LoginPromptDialog({ prompt, onClose }: { prompt: PromptState | null; onClose: () => void }) {
    const dialogRef = useRef<HTMLDivElement>(null);
    const titleId = useId();
    const messageId = useId();
    const reduceMotion = useReducedMotion();
    const open = Boolean(prompt);
    // Esc, giữ tiêu điểm trong hộp, khoá cuộn trang và trả tiêu điểm về nút vừa bấm khi đóng.
    useModalDialog(open, onClose, dialogRef);

    // Giảm chuyển động: chỉ mờ dần, không trượt / phóng.
    const cardMotion = reduceMotion
        ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
        : {
              initial: { opacity: 0, y: 24, scale: 0.97 },
              animate: { opacity: 1, y: 0, scale: 1 },
              exit: { opacity: 0, y: 16, scale: 0.98 },
          };

    return (
        <AnimatePresence>
            {prompt ? (
                <motion.div
                    key="login-prompt"
                    className="fixed inset-0 z-[1600] grid place-items-center bg-[#2B1B24]/45 p-4 max-[480px]:place-items-end max-[480px]:p-0"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: reduceMotion ? 0.12 : 0.18 }}
                    onClick={onClose}>
                    <motion.div
                        ref={dialogRef}
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby={titleId}
                        aria-describedby={messageId}
                        tabIndex={-1}
                        onClick={(event) => event.stopPropagation()}
                        {...cardMotion}
                        transition={{ duration: reduceMotion ? 0.12 : 0.22, ease: [0.22, 1, 0.36, 1] }}
                        className="relative w-full max-w-[380px] rounded-[24px] bg-white px-6 pb-6 pt-5 text-center shadow-[0_28px_80px_rgba(43,27,36,0.25)] outline-none max-[480px]:max-w-none max-[480px]:rounded-b-none max-[480px]:pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label="Đóng"
                            className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full text-[#7A6A70] outline-none transition-colors hover:bg-[#FFF7FA] hover:text-[#2B1B24] focus-visible:ring-2 focus-visible:ring-[#F999B7]">
                            <X size={18} aria-hidden="true" />
                        </button>

                        <div className="mx-auto grid h-24 w-24 place-items-center rounded-full bg-[#FFF7FA]">
                            {/* Linh vật mèo vẫy tay của khối Deal hot; chỉ tải khi hộp mở. */}
                            <Image
                                src={FLASH_SALE_CAT}
                                alt=""
                                width={1312}
                                height={1199}
                                sizes="88px"
                                className="h-auto w-[88px]"
                                unoptimized={!canOptimizeImage(FLASH_SALE_CAT)}
                            />
                        </div>

                        <h2 id={titleId} className="mt-3 text-xl font-extrabold text-[#B14063]">
                            {prompt.title}
                        </h2>
                        <p id={messageId} className="mx-auto mt-2 max-w-[300px] text-sm leading-6 text-[#7A6A70]">
                            {prompt.message}
                        </p>

                        <div className="mt-6 grid grid-cols-2 gap-3">
                            <Link
                                href={authHref("/register", prompt.redirect)}
                                onClick={onClose}
                                className="inline-flex h-11 items-center justify-center rounded-xl border-2 border-[#F999B7] bg-white text-sm font-bold text-[#B14063] outline-none transition-colors hover:bg-[#FFF7FA] focus-visible:ring-2 focus-visible:ring-[#F999B7] focus-visible:ring-offset-2">
                                Đăng ký
                            </Link>
                            <Link
                                href={authHref("/login", prompt.redirect)}
                                onClick={onClose}
                                data-autofocus
                                className="inline-flex h-11 items-center justify-center rounded-xl bg-gradient-to-r from-[#F06C98] to-[#B14063] text-sm font-bold text-white shadow-[0_8px_20px_rgba(177,64,99,0.28)] outline-none transition-[filter] hover:brightness-105 focus-visible:ring-2 focus-visible:ring-[#B14063] focus-visible:ring-offset-2">
                                Đăng nhập
                            </Link>
                        </div>
                    </motion.div>
                </motion.div>
            ) : null}
        </AnimatePresence>
    );
}
