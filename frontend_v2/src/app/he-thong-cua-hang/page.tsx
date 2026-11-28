import Link from "next/link";
import {
    ChevronRight,
    Clock3,
    ExternalLink,
    Mail,
    MapPin,
    Phone,
    Store,
} from "lucide-react";
import Footer from "../../components/layout/Footer";
import Header from "../../components/layout/Header";
import {
    buildMapsEmbedUrl,
    buildMapsSearchUrl,
    fetchShopInfo,
    toTelHref,
} from "../../services/shopService";

// Thông tin cửa hàng lấy từ GET /shop lúc chạy (lúc build image không có BFF).
export const dynamic = "force-dynamic";

export default async function StoresPage() {
    // API lỗi thì ẩn các dòng liên hệ và bản đồ, không hiện số cũ.
    const shop = (await fetchShopInfo())?.shop;
    const address = shop?.address || "";
    const directionsUrl = shop?.mapsUrl || (address ? buildMapsSearchUrl(address) : "");
    // Link mapsUrl dạng tìm kiếm không nhúng được vào iframe nên bản đồ nhúng dựng theo địa chỉ.
    const mapEmbedUrl = address ? buildMapsEmbedUrl(address) : "";
    const telHref = shop?.hotline ? toTelHref(shop.hotline) : "";
    const storeName = shop?.name || "LuxBerry";

    return (
        <div className="min-h-screen bg-[#FFF9FB] text-[#2B1B24]">
            <Header />
            <main className="mx-auto max-w-6xl px-4 py-8">
                <nav className="flex items-center gap-1 text-sm text-[#8A747D]">
                    <Link href="/">Trang chủ</Link>
                    <ChevronRight className="h-4 w-4" />
                    <span>Hệ thống cửa hàng</span>
                </nav>

                <header className="mt-5">
                    <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#B14063]">
                        Ghé thăm LuxBerry
                    </p>
                    <h1 className="mt-2 text-3xl font-bold md:text-4xl">
                        Hệ thống cửa hàng LuxBerry
                    </h1>
                </header>

                <section className="mt-6 grid overflow-hidden rounded-[28px] border border-[#F4DEE6] bg-white shadow-[0_10px_28px_rgba(154,88,111,0.08)] lg:grid-cols-[0.9fr_1.1fr]">
                    <div className="p-6 md:p-8">
                        <div className="inline-flex rounded-2xl bg-[#FFF0F5] p-3 text-[#B14063]">
                            <Store className="h-7 w-7" />
                        </div>
                        <h2 className="mt-4 text-2xl font-bold">
                            {storeName}
                        </h2>
                        {shop ? (
                            <div className="mt-5 space-y-4 text-sm leading-6 text-[#6E5962]">
                                {address ? <StoreInfo icon={MapPin} text={address} /> : null}
                                {shop.hotline ? (
                                    <StoreInfo icon={Phone} text={`Hotline: ${shop.hotline}`} />
                                ) : null}
                                {shop.email ? (
                                    <StoreInfo icon={Mail} text={`Email: ${shop.email}`} />
                                ) : null}
                                {shop.openingHours ? (
                                    <StoreInfo
                                        icon={Clock3}
                                        text={`Giờ mở cửa: ${shop.openingHours}`}
                                    />
                                ) : null}
                            </div>
                        ) : (
                            <p className="mt-5 text-sm leading-6 text-[#6E5962]">
                                Chưa tải được thông tin cửa hàng. Bạn vui lòng thử lại sau.
                            </p>
                        )}
                        {directionsUrl || telHref ? (
                            <div className="mt-6 flex flex-wrap gap-3">
                                {directionsUrl ? (
                                    <a
                                        href={directionsUrl}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="inline-flex items-center gap-2 rounded-xl bg-[#F999B7] px-4 py-3 text-sm font-bold text-white">
                                        Xem chỉ đường
                                        <ExternalLink className="h-4 w-4" />
                                    </a>
                                ) : null}
                                {telHref ? (
                                    <a
                                        href={telHref}
                                        className="rounded-xl border border-[#F4C9D7] px-4 py-3 text-sm font-bold text-[#B14063]">
                                        Liên hệ ngay
                                    </a>
                                ) : null}
                            </div>
                        ) : null}
                    </div>

                    <div className="min-h-[360px] bg-[#FFF0F5]">
                        {mapEmbedUrl ? (
                            <iframe
                                title={`Bản đồ ${storeName}`}
                                src={mapEmbedUrl}
                                className="h-full min-h-[360px] w-full border-0"
                                loading="lazy"
                                referrerPolicy="no-referrer-when-downgrade"
                            />
                        ) : (
                            <div className="flex h-full min-h-[360px] items-center justify-center p-6 text-center text-sm text-[#8A747D]">
                                <MapPin className="mr-2 h-5 w-5 shrink-0 text-[#B14063]" />
                                Bản đồ sẽ hiện khi tải được địa chỉ cửa hàng.
                            </div>
                        )}
                    </div>
                </section>
            </main>
            <Footer />
        </div>
    );
}

function StoreInfo({
    icon: Icon,
    text,
}: {
    icon: typeof MapPin;
    text: string;
}) {
    return (
        <div className="flex gap-3">
            <Icon className="mt-1 h-4 w-4 shrink-0 text-[#B14063]" />
            <span>{text}</span>
        </div>
    );
}
