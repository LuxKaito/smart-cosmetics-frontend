# Safe editing workflow

## Trước khi sửa

1. Đọc `README.md`, sau đó chỉ mở `PAGE_MAP.md`, `COMPONENT_MAP.md` hoặc `STYLING_RULES.md` phù hợp với tác vụ.
2. Tìm route/chuỗi hiển thị/class bằng `rg`; mở file đã xác định trực tiếp thay vì quét toàn `frontend`.
3. Kiểm tra component cha/con và đúng service, hook, store, type hoặc CSS đang tác động. Với CSS, kiểm tra `legacy.css` và `palette.css` cùng thứ tự import.
4. Nếu route/component không có trong bản đồ, xác minh source trước; cập nhật bản đồ khi phát hiện cấu trúc đã đổi.

## Chọn điểm bắt đầu

| Yêu cầu | Điểm bắt đầu |
| --- | --- |
| Header, navigation, danh mục, Mega Menu | `components/layout/Header.tsx`, `components/ui/CategorySidebar.tsx`, styles tương ứng |
| Banner, Deal hot, danh mục nổi bật trang chủ | `app/page.tsx` (tải sẵn), `components/layout/HomePage.tsx`, `components/home/*`, component `components/ui/*` |
| Danh sách/chi tiết sản phẩm | `app/products/*`, `components/ui/ProductSection.tsx`, `ProductCard.tsx`, `services/productService.ts` |
| Tài khoản/đăng nhập | route tương ứng trong `app/`, `components/account/*`, `components/auth/*`, `services/authService.ts`, auth store |
| Giỏ hàng/checkout/đơn | `app/cart`, `app/checkout`, `components/orders/*`, service/store/type tương ứng |
| Review/tin/chính sách | `app/reviews`, `app/news`, `app/policies/*` (thân chung `components/editorial/PolicyPage.tsx`), `components/editorial/*` |
| Admin/staff | `app/admin/*` (một khung cho cả hai vai trò), `components/admin/adminNav.ts` (menu, quyền, tiêu đề trang), route `layout.tsx`, component/service cùng domain |
| Chatbot | `app/chatbot/ChatbotWidget.tsx`, `hooks/useChatbot.ts`, `services/chatbotService.ts` |

## Khi sửa và hoàn tất

- Thay đổi nhỏ nhất trong phạm vi yêu cầu; không đổi cấu trúc, nghiệp vụ, giao diện hoặc chức năng lân cận nếu không cần.
- Sau sửa, xem lại diff/file liên quan và kiểm tra lỗi type/lint phù hợp. Các lệnh có sẵn: `npm run lint`, `npm run build` từ thư mục gốc của repo. `package.json` chưa khai báo test script.
- Docker frontend dùng image build, không mount source vào container. Sau khi sửa source muốn cập nhật container production: chạy `docker compose build frontend` rồi `docker compose up -d --no-deps frontend` từ thư mục gốc của repo.
- Chỉ cập nhật tài liệu khi route, thư mục, component hoặc quan hệ/luồng quan trọng thay đổi; thay đổi màu/font/CSS cục bộ không cần ghi log.
