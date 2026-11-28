"use client";

import Header from "../../components/layout/Header";
import Footer from "../../components/layout/Footer";
import SkinStudio from "../../components/skin/SkinStudio";
import BookingPromo from "../../components/booking/BookingPromo";

// Trang "Phân tích da". Toàn bộ luồng (ảnh -> câu hỏi -> kết quả -> routine) và khối lịch sử nằm trong SkinStudio;
// khách chưa đăng nhập vẫn dùng được vì BFF tự cấp danh tính khách qua cookie.
export default function SkinPage() {
    return (
        <div className="min-h-screen bg-[#FFF7FA] text-[#2B1B24]">
            <Header />
            <main className="mx-auto max-w-5xl px-4 py-8">
                <section className="max-w-2xl">
                    <p className="text-sm font-bold uppercase tracking-[0.12em] text-[#F999B7]">
                        Soi da bằng AI
                    </p>
                    <h1 className="mt-2 text-3xl font-bold text-[#2B1B24]">
                        Phân tích da
                    </h1>
                    <p className="mt-2 text-sm leading-relaxed text-[#7A6A70]">
                        Chọn hoặc chụp ảnh khuôn mặt, trả lời vài câu hỏi rồi
                        nhận kết quả về loại da, các vấn đề cần lưu ý và routine
                        sáng, tối hợp với bạn.
                    </p>
                </section>
                <div className="mt-6">
                    <SkinStudio />
                </div>
                <div className="mt-8">
                    <BookingPromo
                        title="Muốn chuyên viên xem da trực tiếp?"
                        description="Kết quả AI chỉ để tham khảo. Đặt lịch tư vấn tại cửa hàng để được soi da và gợi ý routine 1:1."
                    />
                </div>
            </main>
            <Footer />
        </div>
    );
}
