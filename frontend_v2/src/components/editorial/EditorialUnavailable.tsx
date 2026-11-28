import Link from "next/link";
import Footer from "../layout/Footer";
import Header from "../layout/Header";

// Trang chi tiết khi API nội dung lỗi (khác với không có bài: trường hợp đó trả 404 bằng notFound()).
export default function EditorialUnavailable({
    listingHref,
    listingLabel,
}: {
    listingHref: string;
    listingLabel: string;
}) {
    return (
        <div className="min-h-screen bg-[#FFF9FB] text-[#2B1B24]">
            <Header />
            <main className="mx-auto max-w-4xl px-4 py-16">
                <div
                    className="rounded-[28px] border border-[#FFD4E1] bg-white p-8 text-center shadow-[0_10px_28px_rgba(154,88,111,0.08)]"
                    role="alert">
                    <h1 className="text-2xl font-bold">Chưa tải được bài viết</h1>
                    <p className="mt-3 text-sm leading-7 text-[#7A6A70]">
                        Máy chủ nội dung đang bận hoặc mất kết nối. Vui lòng tải lại trang sau ít phút.
                    </p>
                    <Link
                        href={listingHref}
                        className="mt-6 inline-flex h-11 items-center rounded-xl bg-[#F999B7] px-5 text-sm font-semibold text-white">
                        Về {listingLabel}
                    </Link>
                </div>
            </main>
            <Footer />
        </div>
    );
}
