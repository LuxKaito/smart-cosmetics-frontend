"use client";

import { ChevronDown, Clock, Mail, MapPin, Phone } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import Image from "next/image";
import Link from "next/link";
import { ALL_PRODUCTS_HREF } from "../../lib/catalogLinks";
import { useId, useState, type ReactNode } from "react";
import { useShopInfo } from "../../hooks/useShopInfo";
import { fetchProductCategories } from "../../services/productService";
import { toTelHref } from "../../services/shopService";
import { SHOP_SOCIAL_KEYS } from "../../types/settings";
import { SOCIAL_LINKS } from "./shopIcons";
import { type LoginReason, useRequireLogin } from "../auth/LoginPromptProvider";
import {
    fetchHomeBestSellers,
    HOME_STALE_TIME_MS,
    homeQueryKeys,
    rankSubcategories,
    selectFeaturedCategories,
} from "../home/homeQueries";

type FooterLink = { href: string; label: string; loginReason?: LoginReason };

// Chỉ link tới route có thật trong src/app.
const LINK_COLUMNS: Array<{ title: string; links: FooterLink[] }> = [
    {
        title: "Chăm sóc khách hàng",
        links: [
            { href: "/policies/returns", label: "Chính sách đổi trả" },
            { href: "/policies/privacy", label: "Chính sách bảo mật" },
            { href: "/account/orders", label: "Đơn hàng của tôi", loginReason: "orders" },
            { href: "/account/vouchers", label: "Voucher của tôi", loginReason: "voucher" },
            { href: "/account/appointments", label: "Lịch hẹn tư vấn", loginReason: "appointmentHistory" },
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
            { href: "/favorites", label: "Sản phẩm yêu thích", loginReason: "favorites" },
            { href: "/account", label: "Tài khoản", loginReason: "account" },
        ],
    },
];

export default function Footer({ featuredLinks }: { featuredLinks?: FooterLink[] }) {
    const { data: shopInfo, isPending } = useShopInfo();
    const shop = shopInfo?.shop;
    const curated = shop?.featuredCategories;
    const needsFallback = featuredLinks === undefined && !isPending && !curated?.length;
    const { data: categoryTree } = useQuery({
        queryKey: homeQueryKeys.categories,
        queryFn: fetchProductCategories,
        staleTime: HOME_STALE_TIME_MS,
        enabled: needsFallback,
    });
    const { data: bestSellers } = useQuery({
        queryKey: homeQueryKeys.bestSellers,
        queryFn: fetchHomeBestSellers,
        staleTime: HOME_STALE_TIME_MS,
        enabled: needsFallback,
    });
    const featured = featuredLinks ?? selectFeaturedCategories(
        curated,
        needsFallback && bestSellers ? rankSubcategories(bestSellers, categoryTree) : [],
        needsFallback ? categoryTree : undefined,
    );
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
            <div className="mx-auto grid w-[min(1320px,calc(100%-30px))] gap-x-6 gap-y-2 py-8 md:grid-cols-4 md:gap-y-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1.2fr)_minmax(0,1.2fr)_repeat(2,minmax(0,1fr))] xl:gap-x-8">
                <section className="mb-4 min-w-0 md:col-span-full md:mb-0 xl:col-span-1" aria-label="Thông tin cửa hàng">
                    <Link href="/" aria-label="Về trang chủ" className="inline-block max-w-full">
                        <Image
                            src="/Logo_LuxBerry.png"
                            alt="LuxBerry"
                            width={260}
                            height={72}
                            sizes="(min-width: 768px) 260px, 220px"
                            className="h-auto w-[220px] max-w-full md:w-[260px]"
                        />
                    </Link>
                    {shop?.name ? <p className="mt-3 text-lg font-bold">{shop.name}</p> : null}
                    <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-[#5B5260]">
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

                {featured.length > 0 && <FooterLinkColumn title="Danh mục nổi bật" links={featured} />}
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
    links: FooterLink[];
}) {
    const [open, setOpen] = useState(false);
    const listId = useId();
    const requireLogin = useRequireLogin();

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
                className={`${open ? "block" : "hidden"} space-y-2 pb-3 text-sm leading-snug text-[#5B5260] md:mt-3 md:block md:pb-0`}>
                {links.map((link) => (
                    <li key={link.href}>
                        <Link
                            href={link.href}
                            className="hover:text-[#D84478]"
                            onNavigate={(event) => {
                                if (link.loginReason && !requireLogin(link.loginReason, { redirectTo: link.href })) {
                                    event.preventDefault();
                                }
                            }}>
                            {link.label}
                        </Link>
                    </li>
                ))}
            </ul>
        </nav>
    );
}
