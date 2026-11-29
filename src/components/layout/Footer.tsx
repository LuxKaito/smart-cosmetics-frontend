"use client";

import { ChevronDown, Clock, Mail, MapPin, Phone } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { ALL_PRODUCTS_HREF } from "../../lib/catalogLinks";
import { useId, useState, type ReactNode } from "react";
import { useShopInfo } from "../../hooks/useShopInfo";
import { fillThreshold, toTelHref } from "../../services/shopService";
import { SHOP_SOCIAL_KEYS } from "../../types/settings";
import { HIGHLIGHT_ICONS, SOCIAL_LINKS } from "./shopIcons";

// Chỉ link tới route có thật trong src/app.
const LINK_COLUMNS: Array<{ title: string; links: Array<{ href: string; label: string }> }> = [
    {
        title: "Chăm sóc khách hàng",
        links: [
            { href: "/policies/returns", label: "Chính sách đổi trả" },
            { href: "/account/orders", label: "Đơn hàng của tôi" },
            { href: "/account/vouchers", label: "Voucher của tôi" },
            { href: "/account/appointments", label: "Lịch hẹn tư vấn" },
        ],
    },
    {
        title: "Về LuxBerry",
        links: [
            { href: "/stores", label: "Hệ thống cửa hàng" },
            { href: ALL_PRODUCTS_HREF, label: "Tất cả sản phẩm" },
            { href: "/news", label: "Tin tức LuxBerry" },
            { href: "/reviews", label: "Góc làm đẹp" },
        ],
    },
    {
        title: "Hỗ trợ",
        links: [
            { href: "/skin", label: "Phân tích da" },
            { href: "/chatbot", label: "Trợ lý LuxBerry" },
            { href: "/favorites", label: "Sản phẩm yêu thích" },
            { href: "/account", label: "Tài khoản" },
        ],
    },
];

export default function Footer() {
    // Thông tin cửa hàng, dải cam kết, mạng xã hội lấy từ GET /shop (admin sửa ở Cài đặt);
    // đang tải hoặc API lỗi thì ẩn phần tương ứng, không hiện số cũ.
    const { data: shopInfo } = useShopInfo();
    const shop = shopInfo?.shop;
    const threshold = shopInfo?.shipping.freeShippingThreshold ?? 0;
    const highlights = shop?.highlights ?? [];
    const socials = shop
        ? SHOP_SOCIAL_KEYS.flatMap((key) => {
              const href = shop.socials[key];
              return href ? [{ key, href, ...SOCIAL_LINKS[key] }] : [];
          })
        : [];
    const telHref = shop?.hotline ? toTelHref(shop.hotline) : "";
    const year = new Date().getFullYear();

    return (
        <footer data-site-footer className="mt-12 border-t border-[#FFD4E1] bg-[#FFF5F8] text-[#2B1B24]">
            {highlights.length > 0 ? (
                <div className="border-b border-[#FFE3EC] bg-white">
                    <ul
                        className="mx-auto flex w-[min(1280px,calc(100%-30px))] snap-x snap-mandatory gap-3 overflow-x-auto py-4 [scrollbar-width:none] md:grid md:snap-none md:gap-4 md:overflow-visible [&::-webkit-scrollbar]:hidden"
                        style={{ gridTemplateColumns: `repeat(${highlights.length}, minmax(0, 1fr))` }}
                        aria-label="Cam kết dịch vụ">
                        {highlights.map((item, index) => {
                            const Icon = HIGHLIGHT_ICONS[item.icon];
                            return (
                                <li
                                    key={`${item.icon}-${index}`}
                                    className="flex min-w-[220px] shrink-0 snap-start items-center gap-3 md:min-w-0">
                                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#FFF0F5] text-[#F06C98] ring-1 ring-[#FFD4E1]">
                                        <Icon size={22} strokeWidth={1.8} aria-hidden="true" />
                                    </span>
                                    <span className="min-w-0">
                                        <strong className="block text-sm font-bold leading-snug">
                                            {fillThreshold(item.title, threshold)}
                                        </strong>
                                        {item.subtitle ? (
                                            <span className="block text-[13px] leading-snug text-[#7A6A70]">
                                                {fillThreshold(item.subtitle, threshold)}
                                            </span>
                                        ) : null}
                                    </span>
                                </li>
                            );
                        })}
                    </ul>
                </div>
            ) : null}

            <div className="mx-auto grid w-[min(1280px,calc(100%-30px))] gap-x-8 gap-y-2 py-7 md:grid-cols-[minmax(0,1.5fr)_repeat(3,minmax(0,1fr))] md:gap-y-6">
                <section className="mb-4 md:mb-0" aria-label="Thông tin cửa hàng">
                    <Link href="/" aria-label="Về trang chủ" className="inline-block">
                        <Image
                            src="/Logo_LuxBerry.png"
                            alt="LuxBerry"
                            width={240}
                            height={66}
                            sizes="146px"
                            className="h-10 w-auto"
                        />
                    </Link>
                    {shop?.name ? <p className="mt-3 text-base font-bold">{shop.name}</p> : null}
                    <ul className="mt-2 space-y-1.5 text-[13px] leading-relaxed text-[#5B5260]">
                        {shop?.address ? (
                            <FooterContact icon={MapPin}>{shop.address}</FooterContact>
                        ) : null}
                        {shop?.hotline ? (
                            <FooterContact icon={Phone}>
                                {telHref ? (
                                    <a href={telHref} className="font-semibold text-[#2B1B24] hover:text-[#D84478]">
                                        {shop.hotline}
                                    </a>
                                ) : (
                                    shop.hotline
                                )}
                            </FooterContact>
                        ) : null}
                        {shop?.email ? (
                            <FooterContact icon={Mail}>
                                <a href={`mailto:${shop.email}`} className="break-all hover:text-[#D84478]">
                                    {shop.email}
                                </a>
                            </FooterContact>
                        ) : null}
                        {shop?.openingHours ? (
                            <FooterContact icon={Clock}>{shop.openingHours}</FooterContact>
                        ) : null}
                    </ul>
                    {socials.length > 0 ? (
                        <ul className="mt-3 flex flex-wrap gap-2" aria-label="Mạng xã hội">
                            {socials.map(({ key, href, label, icon: Icon }) => (
                                <li key={key}>
                                    <a
                                        href={href}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        aria-label={label}
                                        title={label}
                                        className="grid h-9 w-9 place-items-center rounded-full bg-white text-[#D84478] ring-1 ring-[#FFD4E1] transition-colors hover:bg-[#F999B7] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F999B7]">
                                        <Icon size={18} aria-hidden="true" />
                                    </a>
                                </li>
                            ))}
                        </ul>
                    ) : null}
                </section>

                {LINK_COLUMNS.map((column) => (
                    <FooterLinkColumn key={column.title} {...column} />
                ))}
            </div>

            <div className="border-t border-[#FFE3EC]">
                <p className="mx-auto w-[min(1280px,calc(100%-30px))] py-3 text-center text-xs text-[#7A6A70]">
                    © {year} {shop?.name || "LuxBerry"}. Bảo lưu mọi quyền.
                </p>
            </div>
        </footer>
    );
}

function FooterContact({
    icon: Icon,
    children,
}: {
    icon: typeof MapPin;
    children: ReactNode;
}) {
    return (
        <li className="flex items-start gap-2">
            <Icon size={15} className="mt-[3px] shrink-0 text-[#F06C98]" aria-hidden="true" />
            <span className="min-w-0">{children}</span>
        </li>
    );
}

/** Cột link: luôn mở trên desktop; mobile là accordion (bấm tiêu đề để mở / đóng). */
function FooterLinkColumn({
    title,
    links,
}: {
    title: string;
    links: Array<{ href: string; label: string }>;
}) {
    const [open, setOpen] = useState(false);
    const listId = useId();

    return (
        <nav aria-label={title} className="border-t border-[#FFE3EC] md:border-0">
            {/* Desktop: tiêu đề thường. Mobile: nút mở / đóng (phần tử còn lại bị display:none nên trình đọc màn hình bỏ qua). */}
            <h3 className="m-0 hidden text-sm font-bold uppercase tracking-wide text-[#2B1B24] md:block">{title}</h3>
            <h3 className="m-0 text-sm font-bold uppercase tracking-wide text-[#2B1B24] md:hidden">
                <button
                    type="button"
                    className="flex w-full items-center justify-between py-3 text-left uppercase"
                    aria-expanded={open}
                    aria-controls={listId}
                    onClick={() => setOpen((value) => !value)}>
                    {title}
                    <ChevronDown
                        size={18}
                        aria-hidden="true"
                        className={`transition-transform ${open ? "rotate-180" : ""}`}
                    />
                </button>
            </h3>
            <ul
                id={listId}
                className={`${open ? "block" : "hidden"} space-y-2 pb-3 text-[13px] text-[#5B5260] md:mt-3 md:block md:pb-0`}>
                {links.map((link) => (
                    <li key={link.href}>
                        <Link href={link.href} className="hover:text-[#D84478]">
                            {link.label}
                        </Link>
                    </li>
                ))}
            </ul>
        </nav>
    );
}
