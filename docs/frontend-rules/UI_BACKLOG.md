# Giao diện chưa đồng bộ — danh sách chờ chốt

Cập nhật: 28/11/2026. Nguồn: rà code frontend (chưa kiểm tra trên điện thoại thật).

Cách đọc:
- **Mức**: Cao = người dùng bị nhầm hoặc chức năng hỏng; Vừa = nhìn thấy không thống nhất; Thấp = trùng lặp trong code, người dùng ít thấy.
- **Đề xuất** là hướng tôi khuyên; bạn chỉ cần ghi "đồng ý" hoặc chọn hướng khác ở cột **Chốt**.
- Đường dẫn file tính từ `src/`.

## A. Đã sửa trong đợt đồng bộ này (để đối chiếu)

| # | Vấn đề | Cách đã xử lý |
|---|---|---|
| H1 | Bài viết đã gỡ/xoá và banner đã tắt vẫn hiện (do dữ liệu tĩnh dự phòng) | API là nguồn duy nhất; bài không có → trang 404 |
| H2 | Thông báo (toast) chỉ hiện 1 giây | 4 giây, có màu theo loại |
| H3 | Tài khoản admin không có màn hình đơn hàng | Admin vào được khu `/staff`, có liên kết từ sidebar admin |
| H4 | Banner `BRAND` sửa trong admin không hiện | Dải thương hiệu đọc banner `BRAND` từ API |
| H5 | Không xoá được ảnh bìa bài viết | Form mới có nút xoá ảnh bìa |
| H6 | Nội dung bài viết bị đoán định dạng (dòng ngắn thành tiêu đề…) | Trình soạn Tiptap, lưu HTML đã lọc; bài cũ giữ cách hiển thị cũ |
| H7 | Cùng trạng thái đơn mà khách và nhân viên thấy nhãn khác nhau | Một nguồn nhãn chung cho khách, nhân viên, admin |
| H8 | Nút "Xem thêm" ở danh sách bài không làm gì | Tải trang tiếp theo thật |
| H9 | Mọi trang cùng một tiêu đề tab | Mẫu `%s | LuxBerry`, trang tin tức có tiêu đề và mô tả riêng |
| M9 | Biểu đồ doanh thu in "d" thay vì "đ" | Đã sửa |
| M14 | Câu kỹ thuật "Chưa có dữ liệu danh mục từ CSDL" hiện cho khách | Đổi thành câu dễ hiểu |
| M15 | Trang chi tiết bài không hiện ảnh bìa và slogan | Đã hiện |
| M16 (một phần) | Form bài viết/banner kiểm tra dữ liệu kiểu khác form sản phẩm | Form bài viết và banner chuyển sang react-hook-form + zod |
| L13 | Giới hạn ảnh tải lên lệch nhau (BFF 5 MB, media 10 MB) | Thống nhất 10 MB (BFF và media), chỉ jpeg/png/webp/gif |
| L12 | `COMPONENT_MAP.md` ghi `blogService` không tồn tại | Sửa tài liệu; PAGE_MAP bổ sung 5 route còn thiếu |

## B. Chờ chốt — giao diện

| # | Mức | Vấn đề | Ở đâu | Đề xuất | Chốt |
|---|---|---|---|---|---|
| M1 | Vừa | Màu và hình dạng nhãn trạng thái đơn khác nhau giữa khu khách, nhân viên, admin | `components/orders/OrderStatusBadge.tsx`, `components/staff/StaffOrderStatusBadge.tsx`, `components/admin/StatusBadge.tsx` | Một component nhãn dùng chung (nhãn chữ đã thống nhất ở H7, còn màu/hình) | |
| M2 | Vừa | Hai kiểu ô nhập trong admin (ô lọc 48 px nền trắng; ô trong form 44 px nền hồng nhạt) | `app/globals.css` (`.admin-input`), các form trong `components/admin/` | Dùng một kiểu `.admin-input` cho cả form | |
| M3 | Vừa | Nút hồng chính có nhiều chiều cao khác nhau (h-12, py-2, py-3, h-11…) | `app/admin/*`, `components/admin/*`, `components/skin/SkinUi.tsx` | Một component `Button` với 2 cỡ: thường và nhỏ | |
| M4 | Vừa | Màu chữ báo lỗi lẫn lộn (#E11D48, #c25879, red-600, rose-700, #BE123C) | nhiều form | Một màu lỗi duy nhất (#E11D48) | |
| M5 | Vừa | Ba kiểu thông báo: toast, chữ đỏ trong trang, hộp `window.confirm` của trình duyệt | `account/AddressBookPage.tsx`, `chatbot/ChatShell.tsx`, `chatbot/MemoryDialog.tsx`, `skin/*` | Hỏi xác nhận bằng `ConfirmDialog`; kết quả thao tác bằng toast; lỗi ô nhập hiện ngay dưới ô | |
| M6 | Vừa | Hộp thoại admin không đóng bằng Esc, không giữ tiêu điểm, z-index lộn xộn | `components/admin/ConfirmDialog.tsx`, `ProductForm.tsx`, `VoucherForm.tsx`, `UserRoleForm.tsx`, `app/admin/payments/page.tsx` | Một khung hộp thoại dùng chung (đã có mẫu ở form bài viết mới). Kèm lỗi thấy khi chụp ảnh: lớp nền mờ của hộp thoại admin không phủ mép trên, header sticky (z-20) lộ ra một dải trắng | |
| M7 | Vừa | Bố cục admin và nhân viên khác nhau (độ rộng sidebar, chỗ nút đăng xuất, nhãn lẫn tiếng Anh "Dashboard Staff") | `components/admin/AdminSidebar.tsx`, `components/staff/StaffSidebar.tsx` | Cùng một khung; nhãn tiếng Việt | Đã làm (2026-11-29): một khung `/admin` cho cả hai vai trò, menu theo quyền |
| M8 | Vừa | Thẻ thống kê hai kiểu ngay trong khu nhân viên | `app/staff/page.tsx` vs các trang staff khác | Dùng `StatCard` của admin | Đã làm (2026-11-29): dashboard staff gộp vào `/admin` (thẻ `KpiCard`) |
| M10 | Vừa | Giá viết `1.000đ`, `1.000 đ`, hoặc "Liên hệ" | `cart`, `checkout`, `ProductCard`, các trang admin, chatbot | Một hàm định dạng giá chung: `1.000 ₫` hoặc `1.000đ` (bạn chọn một) | |
| M11 | Vừa | Định dạng ngày giờ khác nhau, chỉ một chỗ đặt múi giờ Việt Nam | đơn hàng, admin, chatbot, phân tích da | Một hàm định dạng ngày chung, múi giờ Asia/Ho_Chi_Minh | |
| M12 | Vừa | Route trùng không chuyển hướng: `/orders` và `/account/orders`; `/change-password` và `/account/change-password` | `app/orders`, `app/change-password` | Giữ bản trong `/account`, bản cũ chuyển hướng | |
| M13 | Vừa | Trang `verify-otp` còn ghi "SMART COSMETICS" (các trang khác là LuxBerry) | `app/verify-otp/page.tsx` | Đổi thành LuxBerry, hoặc bỏ trang nếu không còn dùng | Đã xoá route (29/11) |
| M16 (phần còn lại) | Vừa | Các form khác (địa chỉ, đổi mật khẩu…) vẫn dùng `useState` tự kiểm tra | `components/account/*` | Chuyển dần sang react-hook-form + zod | |
| M17 | Vừa | Điểm ngắt responsive rời rạc (~20 giá trị trong CSS cũ, Tailwind dùng 640/768/1024/1280). Chưa kiểm tra trên máy thật | `styles/legacy.css`, `styles/palette.css` | Kiểm tra trên điện thoại trước, rồi gom về điểm ngắt của Tailwind | |

## C. Chờ chốt — trong code (người dùng ít thấy)

| # | Vấn đề | Đề xuất | Chốt |
|---|---|---|---|
| L1 | 1551 mã màu viết cứng `[#hex]`, token `lux-*` của Tailwind không dùng | Thay dần khi sửa từng trang | |
| L2 | Giá trị token xung đột (`--lux-cream` #FFFFFF vs `lux.cream` #FFF7FA; `--bg` khai báo 2 lần) | Chốt bảng màu chuẩn, xoá bản trùng | |
| L3 | Các sắc hồng ngoài bảng màu (#F27098, #E85B89, #F784A8…) | Gom về #F999B7 và #B14063 | |
| L4 | Component chết hoặc trùng: `StatisticCard`, `AdminStatCard`, `DataTable`/`AdminDataTable`, `StaffPagination`, `QuickSection`, `NewsSection` | Xoá | Đã xoá |
| L5 | Bảng admin chép lại ở 9 trang | Một component bảng chung | |
| L6 | 13 hàm định dạng giá/ngày tự viết | Gộp vào `lib/` (đi cùng M10, M11) | |
| L7 | Lấy dữ liệu nửa React Query, nửa `useEffect` | Dùng React Query cho trang mới; đổi dần trang cũ | |
| L8 | Hàm chuẩn hoá (`isRecord`, `text`…) chép giữa các service | Gộp vào `services/adminShared.ts` | |
| L9 | Component `Field` chép trong từng form | Một `Field` chung | |
| L10 | Chỉ nút trong khu phân tích da có viền tiêu điểm bàn phím | Thêm `focus-visible` vào `Button` chung (đi cùng M3) | |
| L14 | Khách chưa đăng nhập: mỗi trang gọi `/auth/me` (401) rồi `/auth/refresh` (401) — thừa 2 lời gọi | Chỉ gọi khi có dấu hiệu đã đăng nhập (ví dụ cờ trong store) | |
| L15 | Khung chat gọi trí nhớ khi khách chưa đăng nhập → chatbot trả 401 `LOGIN_REQUIRED` (in đỏ trong console). Lịch hẹn không còn gọi qua chatbot (đọc `GET /appointments/my`) | Chỉ gọi khi đã đăng nhập | |
| L16 | Thiếu `favicon.ico` (404 ở mọi trang) | Thêm biểu tượng LuxBerry | Đã làm 29/11: `app/icon.png`, `app/apple-icon.png` |

## D. Chờ chốt — nghiệp vụ

| Vấn đề | Các hướng | Chốt |
|---|---|---|
| Mục "Flash sale" ở trang chủ có đồng hồ đếm ngược nhưng backend không có khái niệm flash sale | (1) giữ như trang trí; (2) đổi tên thành "Ưu đãi nổi bật", bỏ đồng hồ; (3) làm flash sale thật (giá theo khung giờ, giới hạn số lượng) | Đổi thành "Deal hot" (giảm giá thật, bỏ đồng hồ) — 29/11 |
| Thư viện ảnh: ảnh đã tải lên không có chỗ xem lại hay xoá | (1) để nguyên; (2) thêm trang liệt kê ảnh, xoá ảnh không còn dùng | |
| Khách đăng ký trước khi nối chatbot chưa có email nhận lịch hẹn bên chatbot (API `/ai/account/email` đã có) | (1) đồng bộ lại một lần toàn bộ khách cũ; (2) để khách tự xác nhận email khi đặt lịch | Hết áp dụng 29/11: lịch hẹn ở dịch vụ booking, thư gửi tới email tài khoản cửa hàng |
| Đổi vai trò và phòng ban người dùng đang là hai lần gọi riêng | (1) để nguyên; (2) gộp một lần gọi để không lệch khi một bên lỗi | |
| Câu báo cho khách khi huỷ đơn đã trả tiền: "Cửa hàng sẽ liên hệ để hoàn tiền cho bạn" (là một cam kết) | (1) giữ; (2) đổi câu khác, ví dụ kèm thời hạn hoàn tiền | |
| Khách nay thấy nhãn trạng thái giống nhân viên: "Đang xử lý" (trước là "Đang chuẩn bị hàng"), "Hoàn thành" (trước là "Giao hàng thành công"); dòng thời gian chỉ hiện bước đã xảy ra | (1) giữ nhãn chung; (2) cho khách nhãn riêng thân thiện hơn | |
| Trợ lý AI đọc nhãn đơn khác cửa hàng: CONFIRMED là "Đã xác nhận" (cửa hàng: "Đang xử lý"), "Đã huỷ" viết kiểu cũ | (1) đổi bảng nhãn của ai-bridge cho khớp (đơn cũ bên chatbot cần đồng bộ lại); (2) để nguyên | |
| Ngưỡng "sắp hết hàng" ở trang sản phẩm admin đổi từ 20 xuống 10 cho khớp backend và thẻ thống kê | (1) giữ 10; (2) quay lại 20 (phải đổi cả backend) | Backend nay đọc ngưỡng từ `/admin/settings` (Ngưỡng tồn kho, mặc định 10), nhưng nhãn ở `app/admin/products/page.tsx` vẫn viết cứng `LOW_STOCK_THRESHOLD = 10`: đổi Cài đặt thì nhãn lệch thẻ thống kê, cần đọc `inventory.lowStockThreshold` từ `GET /shop` |
| Thẻ sản phẩm không có thương hiệu không còn hiện chữ "TK Beauty" thay thế | (1) giữ (chỉ hiện "Chính hãng"); (2) hiện "LuxBerry" | |
| Form sản phẩm: không sửa được loại da; xoá danh mục cấp 3/4 khi sửa không có tác dụng | (1) để nguyên; (2) bổ sung sửa loại da và cho chuyển sản phẩm lên cấp danh mục cao hơn | |
