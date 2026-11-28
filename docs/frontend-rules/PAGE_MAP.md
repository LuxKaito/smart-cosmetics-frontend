# Page and route map

Next.js App Router: route tương ứng thư mục dưới `src/app/`. `[id]` và `[slug]` là dynamic segment. “Inline” nghĩa là UI/logic chính nằm ngay trong `page.tsx`, không phải component độc lập.

## Storefront và nội dung

| Route | File | Điểm vào chính |
| --- | --- | --- |
| `/` | `src/app/page.tsx` | Server component: `connection()` rồi tải sẵn danh mục, 100 SP bán chạy, banner, voucher, `/shop` (fetch có `revalidate`) vào `HydrationBoundary`. `HomePage` → Header, HeroBanners, Danh mục nổi bật, voucher; các khu dưới màn hình đầu (Deal hot, HOT, Sản phẩm mới về, Top bán chạy, thương hiệu, Chăm sóc toàn diện, Góc làm đẹp) tải lười qua `LazySection` + `dynamic()`; Footer. |
| `/products` | `src/app/products/page.tsx` | Client; Header/Footer + `ProductSection`. Bộ lọc nằm hết trên URL (`components/catalog/catalogQuery.ts`: `search`, `category`, `subcategory`, `brands` lặp lại, `skin_type`, `minPrice`, `maxPrice`, `sort`, `limit` 20/40/60, `page`; đọc cả `?brand=` cũ), đổi lọc bằng `history.pushState` nên Back được. React Query `placeholderData: keepPreviousData`; thương hiệu (kèm số lượng), loại da, `priceRange` từ `GET /products/filters`, danh mục từ `/products/categories`. |
| `/products/[id]` | `src/app/products/[id]/page.tsx`, `not-found.tsx` | Server component `force-dynamic` + `generateMetadata` (tên, mô tả, ảnh OG) qua `components/product-detail/productDetailData.ts` (`loadProduct`, React `cache`); 404 → `notFound()`. Phần tương tác ở `components/product-detail/*`: `ProductOverview` (gallery, voucher, giá, biến thể, giỏ hàng, yêu thích, thanh mua dính đáy mobile), `ProductDetailTabs` (thông tin / đánh giá), `RelatedProducts` (server, trong Suspense), `RecentlyViewed` (localStorage). |
| `/favorites` | `src/app/favorites/page.tsx` | Inline; Header/Footer, `ProductCard`, `favoriteService`, auth store. |
| `/cart` | `src/app/cart/page.tsx` | Giỏ hàng inline; Header/Footer, `CartRecommendations`, cart types/store/service liên quan. |
| `/checkout` | `src/app/checkout/page.tsx` | Checkout inline; Header/Footer, cart/auth/order helpers. |
| `/checkout/payment` | `src/app/checkout/payment/page.tsx` | Mã VietQR của đơn SEPAY (`?orderId=DH…`), đếm ngược hạn thanh toán; hết hạn = FAILED + PAYMENT_EXPIRED (đọc lý do từ chi tiết đơn). |
| `/checkout/success` | `src/app/checkout/success/page.tsx` | Kết quả thành công; tra đơn qua `orderService`. |
| `/orders` | `src/app/orders/page.tsx` | Trang cũ: `redirect('/account/orders')`. |
| `/address` | `src/app/address/page.tsx` | Alias chuyển hướng tới `/account/address`. |
| `/chinh-sach-doi-tra` | `src/app/chinh-sach-doi-tra/page.tsx` | Server component `force-dynamic`: nội dung là bài POLICY slug `chinh-sach-doi-tra` (`GET /content/posts/chinh-sach-doi-tra`, render bằng `EditorialArticleBody`); chưa có bài hoặc API lỗi thì hiện thông báo trung tính, không có nội dung viết sẵn. Mục "Liên hệ hỗ trợ" lấy hotline/email/giờ mở cửa từ `fetchShopInfo` (`GET /shop`), API lỗi thì ẩn mục. |
| `/he-thong-cua-hang` | `src/app/he-thong-cua-hang/page.tsx` | Trang hệ thống cửa hàng inline; Header/Footer. Server component `force-dynamic`: tên, địa chỉ, hotline, email, giờ mở cửa từ `fetchShopInfo`; "Xem chỉ đường" dùng `shop.mapsUrl`, bản đồ nhúng dựng theo địa chỉ; API lỗi thì ẩn các dòng liên hệ và bản đồ. |
| `/chatbot` | `src/app/chatbot/page.tsx` | Header/Footer + `ChatbotWidget` chế độ page (bố cục rộng có thanh bên); widget nổi từ root layout tự ẩn trên route này. |
| `/appointments/[id]` | `src/app/appointments/[id]/page.tsx` | Chi tiết một lịch hẹn tư vấn trong `AccountLayout`; là đường dẫn trong email xác nhận lịch hẹn chatbot gửi. |
| `/news` | `src/app/news/page.tsx` | Alias chuyển hướng tới `/tin-tuc-luxberry`. |
| `/tin-tuc-luxberry` | `src/app/tin-tuc-luxberry/page.tsx` | Render động; `EditorialListingPage` với trang đầu `GET /content/posts?category=NEWS` (lỗi → thông báo lỗi, không dùng bài tĩnh); "Xem thêm" tải trang sau (`EditorialArticleGrid`); `generateMetadata`. |
| `/tin-tuc-luxberry/[slug]` | `src/app/tin-tuc-luxberry/[slug]/page.tsx` | Render động; `EditorialDetailPage` từ `GET /content/posts/:slug`; 404 → `notFound()`, API lỗi → `EditorialUnavailable`; `generateMetadata` (tiêu đề, mô tả SEO, ảnh OG). |
| `/review-my-pham` | `src/app/review-my-pham/page.tsx` | Như `/tin-tuc-luxberry` với `category=REVIEW`. |
| `/review-my-pham/[slug]` | `src/app/review-my-pham/[slug]/page.tsx` | Như `/tin-tuc-luxberry/[slug]` với bài REVIEW. |
| `/skin` | `src/app/skin/page.tsx` | Phân tích da: `SkinStudio` (chụp/chọn 1–3 ảnh, câu hỏi, kết quả, lịch sử), `skinService` gọi `/ai/skin/*` của BFF. |
| `/skin/report/[id]` | `src/app/skin/report/[id]/page.tsx` | Báo cáo một lần phân tích da (`SkinReport`). |

## Auth và tài khoản

| Route | File | Điểm vào chính |
| --- | --- | --- |
| `/login` | `src/app/login/page.tsx` | Form inline, `GoogleSignInButton`, auth/cart services và stores. |
| `/register` | `src/app/register/page.tsx` | Form inline, `GoogleSignInButton`, `authService`. |
| `/verify-email` | `src/app/verify-email/page.tsx` | Xác minh email inline, dùng `authService`. |
| `/change-password` | `src/app/change-password/page.tsx` | Trang cũ: `redirect('/account/change-password')`. |
| `/account` | `src/app/account/page.tsx` | `ProfilePage` trong `AccountLayout`. |
| `/account/address` | `src/app/account/address/page.tsx` | `AddressBookPage` trong luồng account. |
| `/account/change-password` | `src/app/account/change-password/page.tsx` | `ChangePasswordPage` trong luồng account. |
| `/account/orders` | `src/app/account/orders/page.tsx` | `OrderHistoryPage`; hủy đơn qua `OrderReasonDialog` (lý do không bắt buộc). |
| `/account/orders/[id]` | `src/app/account/orders/[id]/page.tsx` | `OrderDetailPage`; hủy qua `OrderReasonDialog`, dòng thời gian từ `statusHistory`, `OrderCancelNotice`. |
| `/account/vouchers` | `src/app/account/vouchers/page.tsx` | `MyVouchersPage`. |
| `/account/appointments` | `src/app/account/appointments/page.tsx` | `MyAppointmentsPage`: lịch hẹn tư vấn khách đặt qua trợ lý; nút đặt/đổi/huỷ mở khung chat với câu soạn sẵn. |

## Admin và staff

`/admin/layout.tsx` xác thực user/role admin ở server rồi bọc bằng `AdminLayout`; `/staff/layout.tsx` làm tương tự cho staff **và admin** (admin có đủ quyền nhân viên). Các màn nghiệp vụ dưới đây chủ yếu nằm trực tiếp trong page file.

| Route | File | Điểm vào chính |
| --- | --- | --- |
| `/admin` | `src/app/admin/page.tsx` | Chuyển hướng tới `/admin/overview`; vẫn đi qua layout bảo vệ admin. |
| `/admin/content` | `src/app/admin/content/page.tsx` | Bài viết (tìm theo tiêu đề, lọc loại/trạng thái, "Xem trên trang") và banner; form `ContentPostForm` (Tiptap), `ContentBannerForm`, `adminContentService`. |
| `/admin/payments` | `src/app/admin/payments/page.tsx` | Khoản chuyển khoản SePay chưa khớp đơn; ghép đơn / bỏ qua / ghi đã hoàn tiền (`adminPaymentService`). |
| `/admin/overview` | `src/app/admin/overview/page.tsx` | Inline dashboard; `DonutChart`, `RevenueChart`, `StatCard`, `adminOverviewService`; cảnh báo `unavailable` (catalog, user-access); nhãn/màu trạng thái từ `orderStatus.ts`. |
| `/admin/settings` | `src/app/admin/settings/page.tsx` | Cài đặt cửa hàng; server kiểm quyền `settings.manage` (đọc `/auth/me`), render `components/admin/settings/SettingsForm` (4 nhóm: Thông tin cửa hàng, Giao hàng, Thanh toán, Lịch tư vấn; `GET/PUT /admin/settings` qua `adminSettingsService`). |
| `/admin/products` | `src/app/admin/products/page.tsx` | Inline; filter, pagination, `ProductForm` (gợi ý từ `GET /admin/products/options`; khi sửa, tồn kho đổi bằng `PATCH /admin/products/:id/stock` với `delta`), dialog, badge, `adminProductService`. |
| `/admin/users` | `src/app/admin/users/page.tsx` | Inline; account drawer, role form, filter, pagination, dialog, badge. |
| `/admin/vouchers` | `src/app/admin/vouchers/page.tsx` | Inline; voucher form, filter, pagination, dialog, badge, `adminVoucherService`. |
| `/staff` | `src/app/staff/page.tsx` | Inline tổng quan; `StaffStatCard`, `staffService`; cảnh báo `unavailable` của BFF thay vì số 0. |
| `/staff/orders` | `src/app/staff/orders/page.tsx` | Inline; filter, pagination, `OrderStatusSelect` (chỉ thao tác backend cho phép), `StaffOrderReasonDialog` (từ chối/hủy bắt buộc lý do), 7 thẻ số liệu gồm Đã trả hàng, `staffOrderService`. |
| `/staff/orders/[id]` | `src/app/staff/orders/[id]/page.tsx` | Chi tiết đơn inline; nút thao tác theo `getStaffOrderActions`, `StaffOrderReasonDialog`, `OrderCancelNotice`, `OrderStatusTimeline` (statusHistory), `OrderStatusBadge`, `staffOrderService`. |
| `/staff/appointments` | `src/app/staff/appointments/page.tsx` | Lịch hẹn tư vấn theo ngày inline; chọn ngày, nút "Đã đến"/"Không đến" + `ConfirmDialog`, `AppointmentStatusBadge` (từ `MyAppointmentsPage`), `staffAppointmentService`. |
| `/staff/customers` | `src/app/staff/customers/page.tsx` | Danh sách khách inline; filter, pagination, status/stat cards. |
| `/staff/customers/[id]` | `src/app/staff/customers/[id]/page.tsx` | Chi tiết khách inline; `staffCustomerService`, `StaffOrderStatusBadge`. |

## Route handler

| URL | File | Ghi chú |
| --- | --- | --- |
| `/api/address` | `src/app/api/address/route.ts` | Route handler Next.js; không phải page UI. |
