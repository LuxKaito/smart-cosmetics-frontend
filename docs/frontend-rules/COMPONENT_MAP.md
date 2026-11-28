# Component map

Đường dẫn bắt đầu bằng `src/` tính từ `frontend_v2/`; tên ngắn `components/...` trong các bảng cũng tương ứng `frontend_v2/src/components/...`. Trong một ô liệt kê nhiều file, tên sau dấu phẩy thuộc cùng thư mục với file đầu. Route gọi component nào được liệt kê trong `PAGE_MAP.md`.

## Luồng chính

```text
src/app/layout.tsx
├─ AppProviders ─ AuthHydrator, TanStack Query, Toaster
├─ SiteMotion ─ GSAP theo route/viewport và tôn trọng reduced motion
├─ ChatbotWidget ─ bọc ChatShell: nút nổi → khung nhỏ → toàn màn hình; tự ẩn ở /admin, /staff, /chatbot
└─ page route
   └─ / → HomePage
      ├─ Header → CategorySidebar → MegaMenu (hàm nội bộ trong CategorySidebar.tsx)
      ├─ HeroBanners, CategoryIcons, CouponRow, FlashDeals, HotProductsSection, BestSellerSection, BrandStrip
      ├─ ComprehensiveCareSection → ProductCard; category/subcategory-filtered products from productService
      ├─ EditorialSection → EditorialCard
      └─ Footer
```

`HomePage` dùng `useHomeData`, `productService` và `voucherService`. `FlashDeals`, `ProductSection` và trang yêu thích dùng chung `ProductCard` ở các luồng tương ứng. `Header` đọc auth/cart store và chứa dropdown danh mục; không phải mọi route đều dùng storefront Header (admin/staff có header riêng).

## Storefront và layout

| File | Vai trò/quan hệ |
| --- | --- |
| `src/components/layout/HomePage.tsx` | Ghép các section trang chủ; tải sản phẩm và voucher công khai. |
| `src/components/layout/Header.tsx` | Header storefront, tìm kiếm, tài khoản/giỏ hàng và điều hướng; render `CategorySidebar`. Hotline và ngưỡng miễn phí giao trên thanh chạy lấy từ `useShopInfo` (lỗi thì ẩn hotline, câu miễn phí giao không có số). |
| `src/components/ui/CategorySidebar.tsx` | Danh mục cha và Mega Menu; `MegaMenu` được định nghĩa nội bộ tại file này. |
| `src/components/layout/Footer.tsx` | Footer storefront (client component); địa chỉ, hotline, email từ `useShopInfo`, lỗi thì ẩn. |
| `src/components/layout/SiteMotion.tsx` | Animation GSAP cho nội dung khi cuộn/chuyển route. |
| `src/components/ui/HeroBanners.tsx` | Banner HERO/PROMO từ API; vị trí không có banner thì ẩn. |
| `src/components/ui/CategoryIcons.tsx` | Nhóm lối tắt danh mục dạng icon. |
| `src/components/ui/CouponRow.tsx` | Hàng voucher; nhận voucher qua props và đọc trạng thái auth. |
| `src/components/ui/FlashDeals.tsx` | Carousel sản phẩm; có thể bật/tắt tiêu đề, đồng hồ và biến thể trình bày; dùng `ProductCard`. |
| `src/components/ui/HotProductsSection.tsx` | Section “LUXBERRY CÓ GÌ HOT?”; nhóm sản phẩm theo danh mục từ `HomePage`, phân trang động và dùng `ProductCard` ở chế độ dữ liệu thật. |
| `src/components/ui/BestSellerSection.tsx` | Section “TOP SẢN PHẨM BÁN CHẠY”; lọc sản phẩm theo danh mục, dùng banner chiến dịch và tái sử dụng `ProductCard` với dữ liệu từ `HomePage`. |
| `src/components/ui/ProductCard.tsx` | Thẻ sản phẩm; chỉ hiện số liệu thật từ API (`rating`, `review_count`, `soldCount`, ẩn khi 0 hoặc thiếu); `enrichProducts` chỉ thêm dòng mô tả/dung tích suy từ tên; `realDataOnly` điều khiển badge, ảnh, chữ hero. |
| `src/components/ui/ProductSection.tsx` | Khu vực danh sách/lọc sản phẩm; bộ lọc thương hiệu, loại da nhận qua props (`ProductFilterOption[]` từ `/products/filters`); dùng `ProductCard`. |
| `src/components/ui/CartRecommendations.tsx` | Dãy gợi ý cuối trang giỏ hàng; lấy sản phẩm theo danh mục và lượt bán từ `productService`, hiển thị bằng `ProductCard`. |
| `src/components/ui/BrandStrip.tsx` | Thương hiệu nổi bật từ banner `BRAND` của API; không có thì ẩn. |
| `src/components/ui/ComprehensiveCareSection.tsx` | Section “CHĂM SÓC TOÀN DIỆN” ngay sau BrandStrip; lọc nhóm danh mục và trang sản phẩm từ `productService`, tái dùng `ProductCard`. |
| `src/data/hotProductGroups.ts` | Cấu hình nhóm danh mục, đường dẫn “Xem thêm” và đường dẫn banner cho HotProductsSection. |
| `src/components/ui/QuickSection.tsx` | Carousel ngang cho các mục nhanh nhận qua props; hiện không được `HomePage` import. |
| `src/components/ui/NewsSection.tsx` | Section “Bí quyết chăm sóc da” nhận danh sách tin qua props; hiện không được `HomePage` import và link `/news` sẽ redirect. |
| `src/components/ui/TactileButton.tsx` | Nút có hiệu ứng nhấn, dùng Framer Motion. |

## Nội dung editorial, account, auth và order

| Nhóm/file | Vai trò |
| --- | --- |
| `components/editorial/EditorialSection.tsx` | Section review/tin trang chủ; dùng `EditorialCard`. |
| `components/editorial/EditorialListingPage.tsx` | Danh sách bài (server): bài nổi bật + `EditorialArticleGrid`; trạng thái lỗi/rỗng rõ ràng. |
| `components/editorial/EditorialArticleGrid.tsx` | Lưới bài + nút "Xem thêm" (client, `fetchPostPage`). |
| `components/editorial/EditorialDetailPage.tsx` | Chi tiết bài: ảnh bìa + slogan; bài HTML lọc lại bằng `postHtml.ts` rồi hiển thị, bài TEXT dùng bộ dựng theo dòng cũ. |
| `components/editorial/EditorialUnavailable.tsx` | Trang chi tiết khi API nội dung lỗi. |
| `components/editorial/editorialPages.ts` | Nạp dữ liệu (React `cache`) và metadata cho 4 route bài viết. |
| `components/editorial/postHtml.ts` | Lọc HTML bài viết lúc hiển thị (sanitize-html, cùng allow-list với catalog). |
| `components/admin/ContentPostForm.tsx` | Form bài viết: react-hook-form + zod, `RichTextEditor`, slug tự sinh, ảnh bìa, SEO; nạp bài qua `GET /admin/content/posts/:id`. |
| `components/admin/ContentBannerForm.tsx` | Form banner: react-hook-form + zod, kiểm tra liên kết. |
| `components/admin/content/RichTextEditor.tsx` | Trình soạn Tiptap 3 (đậm, nghiêng, H2/H3, danh sách, trích dẫn, liên kết, chèn ảnh). |
| `components/admin/content/contentFormUtils.ts` | Slug, kiểm tra liên kết, `useDialogBehavior` (Esc, khoá cuộn, cảnh báo chưa lưu). |
| `components/admin/ImageUploadField.tsx` | Ô ảnh: tải lên (JPG/PNG/WEBP/GIF ≤ 5 MB), dán URL, xoá ảnh. |
| `components/editorial/EditorialCard.tsx` | Thẻ bài editorial. |
| `components/account/AccountLayout.tsx` | Khung tài khoản, điều hướng, kiểm tra phiên; dùng Header/Footer và cart store. |
| `components/account/ProfilePage.tsx` | Thông tin cá nhân. |
| `components/account/AddressBookPage.tsx` | Sổ địa chỉ. |
| `components/account/MyVouchersPage.tsx` | Voucher của tài khoản. |
| `components/account/ChangePasswordPage.tsx` | Đổi mật khẩu. |
| `components/account/MyAppointmentsPage.tsx` | Lịch hẹn tư vấn của khách (đọc `/ai/appointments` qua BFF); export `AppointmentStatusBadge` cho trang chi tiết. |
| `components/auth/GoogleSignInButton.tsx` | Nút đăng nhập Google. |
| `components/orders/OrderHistoryPage.tsx`, `OrderHistoryList.tsx` | Trang/danh sách lịch sử đơn; danh sách có trạng thái tải. |
| `components/orders/OrderDetailPage.tsx`, `OrderDetail.tsx` | Trang và nội dung chi tiết đơn. |
| `components/orders/OrderStatusBadge.tsx` | Badge trạng thái đơn dùng chung cho khách, nhân viên, admin (nhận `failureReason` để hiện "Hết hạn thanh toán"). |
| `components/orders/OrderStatusTimeline.tsx` | Lịch sử trạng thái thật từ `statusHistory` (giờ, người đổi, lý do). |
| `components/orders/OrderReasonDialog.tsx` | Hộp thoại nhập lý do (role=dialog, Esc, giữ tiêu điểm, khoá cuộn, portal). |
| `components/orders/OrderCancelNotice.tsx` | Lý do hủy và cảnh báo `refundRequired`. |
| `components/orders/orderStatus.ts` | Nguồn duy nhất: nhãn/màu trạng thái đơn, thanh toán, phương thức; bảng thao tác nhân viên (`getStaffOrderActions`), `canCancelOrder` của khách, `isPaymentExpired`; timeline từ `statusHistory`. Khớp `order-state.util.ts`/`order.enum.ts` của backend. Không phải React component. |
| `src/app/chatbot/ChatbotWidget.tsx` | Lớp bọc mỏng của `ChatShell` (giữ tên cũ cho root layout và trang `/chatbot`). |
| `components/chatbot/ChatShell.tsx` | Trợ lý LuxBerry 3 trạng thái (closed/compact/full) dùng một instance `useChatbot` nên phóng to/thu nhỏ không mất lượt đang trả lời; thanh bên (hội thoại, Phân tích da, Đơn hàng, Lịch hẹn, Trợ lý nhớ gì), gửi ảnh tìm sản phẩm; nghe sự kiện `openChat` (`lib/chatEvents.ts`). |
| `components/chatbot/ChatParts.tsx` | Phần dùng chung: avatar, `ProductRail` (hàng ngang / lưới), `ConfirmCard`, định dạng giá/giờ. Link thẻ luôn là `/products/SP…` của cửa hàng. |
| `components/chatbot/IdentityBar.tsx` | Hiện chatbot đang chat với ai (`GET /ai/auth/me` qua BFF); khách vãng lai có link đăng nhập. |
| `components/chatbot/MemoryDialog.tsx` | Xem/xoá điều trợ lý ghi nhớ về khách (`/ai/memory`). |

## Admin và staff

| Nhóm/file | Vai trò |
| --- | --- |
| `components/admin/AdminLayout.tsx`, `AdminHeader.tsx`, `AdminSidebar.tsx` | Khung quản trị phía client sau khi `src/app/admin/layout.tsx` xác thực quyền. `AdminLayout` truyền `currentUser.permissions` cho `AdminSidebar`; mục có `permission` ("Cài đặt" cần `settings.manage`) chỉ hiện khi có quyền. |
| `components/admin/AdminFilterBar.tsx`, `AdminPagination.tsx` | Bộ lọc và phân trang dùng trên màn quản trị/nhân viên. |
| `components/admin/DataTable.tsx` | Bảng dữ liệu generic; `AdminDataTable.tsx` chỉ re-export component/type từ file này. |
| `components/admin/AccountTable.tsx`, `AccountFormDrawer.tsx`, `UserRoleForm.tsx` | Bảng, drawer tài khoản và form vai trò. |
| `components/admin/ProductForm.tsx` | Form sản phẩm: thương hiệu, danh mục cấp 1–4 chọn từ `/admin/products/options` hoặc nhập mới; tồn kho nhập khi tạo, cộng/trừ khi sửa. |
| `components/admin/VoucherForm.tsx` | Form voucher. |
| `components/admin/settings/SettingsForm.tsx` | Form cài đặt cửa hàng (react-hook-form + zod theo luật DTO backend: open < close, slot 15/30/45/60...); chỉ gửi trường đã đổi, lỗi 400 gắn theo trường, cảnh báo rời trang khi chưa lưu, "Cập nhật lần cuối … bởi …", `websiteUrl` chỉ đọc; lưu xong làm mới `SHOP_INFO_QUERY_KEY`. |
| `components/admin/ConfirmDialog.tsx`, `StatusBadge.tsx`, `OrderStatusSelect.tsx` | Xác nhận, trạng thái; `OrderStatusSelect` là ô chọn thao tác (prop `onAction`) theo bảng chuyển trạng thái. |
| `components/admin/StatCard.tsx`, `AdminStatCard.tsx`, `StatisticCard.tsx`, `DonutChart.tsx`, `RevenueChart.tsx` | Thẻ số liệu và biểu đồ; các file là component riêng, kiểm tra import trước khi thay thế lẫn nhau. |
| `components/admin/AdminPagination.tsx` và `components/staff/StaffPagination.tsx` | Phân trang theo hai biến thể riêng. |
| `components/staff/StaffLayout.tsx`, `StaffHeader.tsx`, `StaffSidebar.tsx` | Khung nhân viên; route layout xác thực vai trò trước khi render. Menu: Dashboard, đơn hàng, lịch hẹn tư vấn, khách hàng. Admin thấy thêm "Về trang quản trị" và nhãn "Quản trị viên"; `AdminSidebar` có "Đơn hàng" (/staff/orders) và "Khu nhân viên" (/staff). |
| `components/staff/StaffStatCard.tsx` | Thẻ số liệu của trang tổng quan staff. |
| `components/staff/StaffOrderStatusBadge.tsx` | Bọc mỏng quanh `OrderStatusBadge`. |
| `components/staff/StaffOrderReasonDialog.tsx` | Từ chối (`/reject`) / hủy (`/cancel`) đơn, bắt buộc lý do. |

## API, hook, store và dữ liệu liên quan

- Hook: `src/hooks/useHomeData.ts` (dữ liệu tĩnh trang chủ), `useChatbot.ts` (state/luồng chat), `useShopInfo.ts` (thông tin cửa hàng `GET /shop`, React Query, staleTime 5 phút).
- Store: `src/stores/authStore.ts`, `cartStore.ts` (Zustand).
- Client chung: `src/lib/apiClient.ts`; cấu hình URL: `src/lib/config.ts`; lỗi: `src/lib/errors.ts`; giá: `src/lib/pricing.ts`.
- Service theo miền: `authService`, `productService`, `cartService`, `orderService`, `favoriteService`, `voucherService`, `reviewService`, `contentService` (bài viết, banner công khai), `locationService`, `chatbotService`, `chatAccountService` (danh tính chatbot, trí nhớ, lịch hẹn), `visionService` (tìm sản phẩm bằng ảnh), `skinService`, `adminService`, `adminProductService`, `adminOverviewService`, `adminUserService`, `adminVoucherService`, `adminContentService`, `adminPaymentService`, `adminSettingsService` (`GET/PUT /admin/settings`), `shopService` (`GET /shop`: `requestShopInfo` cho client, `fetchShopInfo` bọc `cache()` cho server), `mediaService` (tải ảnh lên BFF), `adminShared`, `staffService`, `staffCustomerService`, `staffOrderService`, `staffAppointmentService` (lịch hẹn tư vấn của nhân viên qua `/staff/appointments` của BFF), `staffShared` trong `src/services/`.
- Phần lớn REST service dùng `apiClient`; `contentService` gọi `fetch` với `cache: "no-store"` (cả phía server); `chatbotService`, `chatAccountService`, `visionService`, `skinService` gọi `fetch` tới `${API}/ai/*` của BFF (kèm cookie phiên, BFF tự gắn token chatbot), layout admin/staff dùng server `fetch`, còn `locationService` gọi `/api/address` để route handler proxy Vietmap.
- Dữ liệu tĩnh: `src/data/homeData.ts`, `editorialContent.ts`. `luxberryBlogs.json`, `luxberryReviews.json` không còn hiển thị (chỉ lệnh `catalog:seed-content` của backend đọc).
