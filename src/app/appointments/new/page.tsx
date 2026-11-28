import type { Metadata } from "next";
import { Suspense } from "react";
import Header from "../../../components/layout/Header";
import Footer from "../../../components/layout/Footer";
import BookingWizard, { BookingWizardSkeleton } from "../../../components/booking/BookingWizard";

export const metadata: Metadata = {
    title: "Đặt lịch tư vấn",
    description: "Đặt lịch soi da và tư vấn chăm sóc da trực tiếp với chuyên viên tại cửa hàng.",
};

// Trang đặt lịch: phần tương tác (đọc ?service=&date=&time= bằng useSearchParams) nằm trong Suspense.
export default function BookingPage() {
    return (
        <div className="min-h-screen bg-[#FFF7FA] text-[#2B1B24]">
            <Header />
            <main>
                <Suspense fallback={<BookingWizardSkeleton />}>
                    <BookingWizard />
                </Suspense>
            </main>
            <Footer />
        </div>
    );
}
