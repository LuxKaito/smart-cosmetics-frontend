import Link from "next/link";
import Footer from "../../../components/layout/Footer";
import Header from "../../../components/layout/Header";
import { ALL_PRODUCTS_HREF } from "../../../lib/catalogLinks";

export default function CollectionNotFound() {
    return (
        <div className="page-shell">
            <Header />
            <main className="main-content mx-auto w-[min(1240px,calc(100%-30px))] py-16">
                <div className="rounded-3xl border border-[#FFE3EC] bg-white p-10 text-center shadow-sm">
                    <h1 className="text-2xl font-bold text-[#2B1B24]">Không tìm thấy danh mục</h1>
                    <p className="mt-2 text-[#7A6A70]">Danh mục có thể đã đổi tên hoặc không còn tồn tại.</p>
                    <Link
                        href={ALL_PRODUCTS_HREF}
                        className="mt-5 inline-block rounded-full bg-[#F06C98] px-5 py-2 text-sm font-bold text-white hover:bg-[#D84478]">
                        Xem tất cả sản phẩm
                    </Link>
                </div>
            </main>
            <Footer />
        </div>
    );
}
