# Page and route map

Next.js App Router: route tương ứng thư mục dưới `src/app/`. `[id]` và `[slug]` là dynamic segment. “Inline” nghĩa là UI/logic chính nằm ngay trong `page.tsx`, không phải component độc lập.

## Storefront và nội dung

| Route | File | Điểm vào chính |
| --- | --- | --- |
| `/` | `src/app/page.tsx` | Server component: `connection()` rồi tải sẵn danh mục, 100 SP bán chạy, banner, voucher, `/shop` (fetch có `revalidate`) vào `HydrationBoundary`. `HomePage` → Header, HeroBanners, Danh mục nổi bật, voucher; các khu dưới màn hình đầu (Flash Sale — `GET /flash-sales/current` gọi từ trình duyệt, không cache; không có đợt thì Deal hot —, HOT, Sản phẩm mới về, Top bán chạy, thương hiệu, Chăm sóc toàn diện, Góc làm đẹp) tải lười qua `LazySection` + `dynamic()`; Footer. |
| `/collections/[slug]` | `src/app/collections/[slug]/page.tsx`, `not-found.tsx` | Trang danh sách sản phẩm (gồm `all` = tất cả + tìm kiếm `?q=`). Server component `force-dynamic` tải `GET /products/collections/{slug}` (`requestCollection`; tên, breadcrumb cấp 2 → chính nó, danh mục con), `generateMetadata` + `canonical`, slug lạ → `notFound()`. Phần danh sách là client `components/catalog/CollectionListing` + `ProductSection`: sản phẩm `GET /products?collection={slug}`; bộ lọc trên query (`catalogQuery.ts`: `q`, `brands` lặp lại, `skin_type`, `minPrice`, `maxPrice`, `sort`, `limit` 20/40/60, `page`; đọc cả `?brand=`, `?search=` cũ), đổi lọc bằng `history.pushState`; đổi danh mục ở bộ lọc là `router.push` sang `/collections/{slug khác}` (tên → slug qua `collections` của `/products/categories`). |
| `/products` | `src/app/products/page.tsx` | Chỉ chuyển hướng (server): 308 sang `/collections/all` hoặc `/collections/{slug}` (đổi `category` / `subcategory` cũ sang slug bằng `collections` của `/products/categories`), giữ tham số lọc khác, `search` → `q`; không tra được danh mục thì 307 sang `/collections/all`. |
| `/products/[id]` | `src/app/products/[id]/page.tsx`, `not-found.tsx` | `[id]` là slug sản phẩm (link cũ theo mã SP vẫn mở: 308 sang `/products/{slug}`, giữ query). Server component `force-dynamic` + `generateMetadata` (tên, mô tả, ảnh OG, `canonical` theo slug) qua `components/product-detail/productDetailData.ts` (`loadProduct`, React `cache`); 404 → `notFound()`. Breadcrumb danh mục → `/collections/{category_slugs}`. Phần tương tác ở `components/product-detail/*`: `ProductOverview` (gallery, voucher, giá, biến thể, giỏ hàng, yêu thích, thanh mua dính đáy mobile), `ProductDetailTabs` (thông tin / đánh giá), `RelatedProducts` (server, trong Suspense), `RecentlyViewed` (localStorage). |
| `/favorites` | `src/app/favorites/page.tsx` | Inline; Header/Footer, `ProductCard`, `favoriteService`, auth store. |
| `/cart` | `src/app/cart/page.tsx` | Giỏ hàng inline; Header/Footer, `CartRecommendations`, cart types/store/service liên quan. |
| `/checkout` | `src/app/checkout/page.tsx` | Checkout inline; Header/Footer, cart/auth/order helpers. Chỉ hiện phương thức đang bật (`availablePaymentMethods` của `/checkout/summary`, thiếu thì `payment.methods` của `GET /shop`); lỗi `PAYMENT_METHOD_DISABLED` đổi sang phương thức còn bật và báo dễ hiểu. |
| `/checkout/payment` | `src/app/checkout/payment/page.tsx` | Mã VietQR của đơn SEPAY (`?orderId=DH…`): mã đơn, số tiền, mã thanh toán `LB…` (nút chép), đồng hồ đếm ngược tới `dueAt` (hết giờ khoá QR), tự hỏi lại mỗi 3 giây (không có nút "Tôi đã chuyển khoản"), chuyển thiếu hiện đã nhận / còn thiếu, dòng hotline (`useShopInfo`), "Huỷ thanh toán" qua `components/checkout/CancelPaymentDialog` (`POST /payments/orders/:code/cancel`, chỉ khi chưa nhận tiền); hết hạn = FAILED + PAYMENT_EXPIRED. |
| `/checkout/success` | `src/app/checkout/success/page.tsx` | Kết quả thành công; tra đơn qua `orderService`. |
| `/orders` | `src/app/orders/page.tsx` | Trang cũ: `redirect('/account/orders')`. |
| `/address` | `src/app/address/page.tsx` | Alias chuyển hướng tới `/account/address`. |
| `/policies/returns` | `src/app/policies/returns/page.tsx` | Server component `force-dynamic`: nội dung là bài POLICY slug `chinh-sach-doi-tra` (`GET /content/posts/chinh-sach-doi-tra`, render bằng `EditorialArticleBody`); chưa có bài hoặc API lỗi thì hiện thông báo trung tính, không có nội dung viết sẵn. Mục "Liên hệ hỗ trợ" lấy hotline/email/giờ mở cửa từ `fetchShopInfo` (`GET /shop`), API lỗi thì ẩn mục. |
| `/stores` | `src/app/stores/page.tsx` | Trang hệ thống cửa hàng inline; Header/Footer. Server component `force-dynamic`: tên, địa chỉ, hotline, email, giờ mở cửa từ `fetchShopInfo`; "Xem chỉ đường" dùng `shop.mapsUrl`, bản đồ nhúng dựng theo địa chỉ; API lỗi thì ẩn các dòng liên hệ và bản đồ. |
| `/chatbot` | `src/app/chatbot/page.tsx` | Header/Footer + `ChatbotWidget` chế độ page (bố cục rộng có thanh bên); widget nổi từ root layout tự ẩn trên route này. |
| `/appointments/new` | `src/app/appointments/new/page.tsx` | Server component (metadata) + `Suspense` → `components/booking/BookingWizard` (client): 4 bước, lựa chọn trên URL, `?booked=<mã>` là màn thành công. Dịch vụ `GET /appointments/services`, giờ `GET /appointments/slots`, đặt `POST /appointments`; `maxDaysAhead`, giờ nhận lịch, địa chỉ từ `GET /shop`. |
| `/appointments/[id]` | `src/app/appointments/[id]/page.tsx` | Chi tiết một lịch hẹn (`GET /appointments/:code`) trong `AccountLayout`: phòng tư vấn (`roomName`), người huỷ + lý do, Thêm vào Google Calendar, Đổi giờ / Huỷ theo `canReschedule` / `canCancel`; là đường dẫn trong email lịch hẹn. |
| `/news` | `src/app/news/page.tsx` | Render động; `EditorialListingPage` với trang đầu `GET /content/posts?category=NEWS` (lỗi → thông báo lỗi, không dùng bài tĩnh); "Xem thêm" tải trang sau (`EditorialArticleGrid`); `generateMetadata`. |
| `/news/[slug]` | `src/app/news/[slug]/page.tsx` | Render động; `EditorialDetailPage` từ `GET /content/posts/:slug`; 404 → `notFound()`, API lỗi → `EditorialUnavailable`; `generateMetadata` (tiêu đề, mô tả SEO, ảnh OG). |
| `/reviews` | `src/app/reviews/page.tsx` | Như `/news` với `category=REVIEW`. |
| `/reviews/[slug]` | `src/app/reviews/[slug]/page.tsx` | Như `/news/[slug]` với bài REVIEW. |
| `/tin-tuc-luxberry[/:slug]`, `/review-my-pham[/:slug]`, `/he-thong-cua-hang`, `/chinh-sach-doi-tra`, `/dat-lich` | `next.config.mjs` (`redirects`) | Route tiếng Việt cũ: chuyển hướng vĩnh viễn (308) sang `/news[/:slug]`, `/reviews[/:slug]`, `/stores`, `/policies/returns`, `/appointments/new`; giữ slug và query. |
| `/skin` | `src/app/skin/page.tsx` | Phân tích da: `SkinStudio` (chụp/chọn 1–3 ảnh, câu hỏi, kết quả, lịch sử), `skinService` gọi `/ai/skin/*` của BFF. |
| `/skin/report/[id]` | `src/app/skin/report/[id]/page.tsx` | Báo cáo một lần phân tích da (`SkinReport`). |

## Auth và tài khoản

| Route | File | Điểm vào chính |
| --- | --- | --- |
| `/login` | `src/app/login/page.tsx` | Form inline, `GoogleSignInButton`, auth/cart services và stores. Quay lại theo `?next=` hoặc `?redirect=` (chỉ đường dẫn nội bộ, `lib/safeRedirect.ts`); link Đăng ký giữ tham số này. Link "Quên mật khẩu?" → `/forgot-password`; `?reset=1` hiện "Đã đổi mật khẩu, mời đăng nhập lại". |
| `/register` | `src/app/register/page.tsx` | Form inline, `GoogleSignInButton`, `authService`; luật mật khẩu `lib/passwordRules.ts` (8–72 ký tự) và `PasswordStrengthMeter`. |
| `/verify-email` | `src/app/verify-email/page.tsx` | Xác minh email inline, dùng `authService`. |
| `/forgot-password` | `src/app/forgot-password/page.tsx` | Form email (react-hook-form + zod) → `requestPasswordReset` (`POST /auth/forgot-password`); luôn hiện câu trả lời chung của BFF, nút "Gửi lại" khoá 60 giây. `layout.tsx` đặt tiêu đề. |
| `/reset-password` | `src/app/reset-password/page.tsx` | Đọc `?token=`; mật khẩu mới + nhập lại (luật `lib/passwordRules.ts`, `PasswordStrengthMeter`) → `resetPassword` (`POST /auth/reset-password`) → `/login?reset=1`. Thiếu token hoặc lỗi `RESET_TOKEN_INVALID` → lời giải thích + nút "Gửi lại link" (`/forgot-password`); lỗi khác giữ form để thử lại. `layout.tsx` đặt `referrer: no-referrer`, `noindex`. |
| `/change-password` | `src/app/change-password/page.tsx` | Trang cũ: `redirect('/account/change-password')`. |
| `/account` | `src/app/account/page.tsx` | `ProfilePage` trong `AccountLayout`. |
| `/account/address` | `src/app/account/address/page.tsx` | `AddressBookPage` trong luồng account. |
| `/account/change-password` | `src/app/account/change-password/page.tsx` | `ChangePasswordPage` trong luồng account. |
| `/account/orders` | `src/app/account/orders/page.tsx` | `OrderHistoryPage`; hủy đơn qua `OrderReasonDialog` (lý do không bắt buộc). |
| `/account/orders/[id]` | `src/app/account/orders/[id]/page.tsx` | `OrderDetailPage`; hủy qua `OrderReasonDialog`, dòng thời gian từ `statusHistory`, `OrderCancelNotice` (đang chờ hoàn / đã hoàn tiền kèm mã tham chiếu); khối thanh toán có mã thanh toán, đã nhận / còn thiếu, mã tham chiếu ngân hàng từng khoản (`order.payment`). |
| `/account/vouchers` | `src/app/account/vouchers/page.tsx` | `MyVouchersPage`. |
| `/account/appointments` | `src/app/account/appointments/page.tsx` | `MyAppointmentsPage`: `GET /appointments/my`, tab Sắp tới / Đã qua / Đã huỷ, dòng "Phòng: …", đổi giờ (`RescheduleDialog`) và huỷ (lý do 3–300) ngay trên trang; "Đặt lịch mới" → `/appointments/new`. |

## Admin và staff

`/admin/layout.tsx` (server) đọc `/auth/me`, cho vào khi vai trò là **admin hoặc staff** rồi bọc bằng `AdminLayout` (một khung chung theo CN1N: `AdminSidebar` nhóm menu theo quyền + khối tài khoản ở đáy, `AdminTopBar` dải tiêu đề + chuông, `AdminPageGuard` chặn trang thiếu quyền bằng panel "Bạn không có quyền xem mục này"). Quyền, nhóm menu và tiêu đề của từng trang ở `components/admin/adminNav.ts`; trang không tự in `h1` (h1 nằm ở dải đầu). `/staff`, `/staff/:path*` và `/admin/overview` cũ chuyển 308 trong `next.config.mjs` (giữ query). Các màn nghiệp vụ dưới đây chủ yếu nằm trực tiếp trong page file.

| Route | File | Điểm vào chính |
| --- | --- | --- |
| `/admin` | `src/app/admin/page.tsx` | Tổng quan chung (client): nhóm theo quyền — Vận hành đơn hàng (`order.get_all`: 4 thẻ, thanh ngang đơn theo trạng thái, 5 đơn chờ xác nhận), Lịch hẹn (`appointment.manage`: donut hôm nay, lịch sắp tới 7 ngày), Doanh thu & bán hàng (`statistics.view`: chọn khoảng, 4 thẻ, vùng doanh thu, donut phương thức thanh toán, cột đơn theo ngày, top sản phẩm, sắp hết hàng), Khách hàng. Khối trong `components/admin/dashboard/`; quyền lấy từ `useAdminUser()`. |
| `/admin/content` | `src/app/admin/content/page.tsx` | Bài viết loại Tin tức / Review / Chính sách (POLICY; "Xem trên trang" chỉ cho slug đã có route, hiện là `chinh-sach-doi-tra` → `/policies/returns`; Tin tức → `/news/:slug`, Review → `/reviews/:slug`) và banner (có vị trí BESTSELLER "Bán chạy (trang chủ)"); form `ContentPostForm` (Tiptap), `ContentBannerForm`, `adminContentService`. |
| `/admin/payments` | `src/app/admin/payments/page.tsx` | Đối soát chuyển khoản SePay: tab Cần xử lý / Chờ khách chuyển nốt / Đã khớp / Đã bỏ qua / Tất cả; bảng + thẻ mobile `components/admin/payments/ReconcileTransferList`, hộp xử lý `ResolveTransferDialog` (thao tác theo `canResolve` / `actions[]` của backend, gắn đơn bằng DH… hoặc LB…), `refundAtOrder` → "Mở đơn" sang `/admin/orders/:code` (`adminPaymentService`). |
| `/admin/overview` | `next.config.mjs` | Chuyển 308 về `/admin`. |
| `/admin/settings` | `src/app/admin/settings/page.tsx` | Cài đặt cửa hàng; quyền `settings.manage` do `AdminPageGuard` chặn, render `components/admin/settings/SettingsForm` (5 tab: Cửa hàng — thông tin, dải cam kết, mạng xã hội, dòng chữ chạy; Giao hàng — phí, tỉnh nội thành, số ngày giao; Thanh toán — giữ đơn, COD/SePay; Lịch tư vấn — khung giờ, dịch vụ; Khách hàng & kho — hạng thành viên, ngưỡng tồn kho; `GET/PUT /admin/settings` qua `adminSettingsService`). |
| `/admin/products` | `src/app/admin/products/page.tsx` | Inline; filter, pagination, `ProductForm` (gợi ý từ `GET /admin/products/options`; khi sửa, tồn kho đổi bằng `PATCH /admin/products/:id/stock` với `delta`), dialog, badge, `adminProductService`. |
| `/admin/users` | `src/app/admin/users/page.tsx` | Inline; account drawer, role form, filter, pagination, dialog, badge. Thao tác hàng: "Sửa", "Gửi link đặt lại mật khẩu" (icon `KeyRound`, `ConfirmDialog` → `requestPasswordReset` = `POST /auth/forgot-password`; khoá cho chính mình và tài khoản đã khoá), "Khóa" (đỏ) / "Mở khóa" (xanh). Bảng vừa 1280px không cuộn ngang. |
| `/admin/account/password` | `src/app/admin/account/password/page.tsx` | Đổi mật khẩu của quản trị viên và nhân viên (server component, `metadata`), render `ChangePasswordForm`; mở từ menu khối tài khoản `AdminAccountMenu`. |
| `/admin/vouchers` | `src/app/admin/vouchers/page.tsx` | Inline; voucher form, filter, pagination, dialog, badge, `adminVoucherService`. |
| `/admin/flash-sales` | `src/app/admin/flash-sales/page.tsx` | Danh sách đợt flash sale lọc theo trạng thái (chip Sắp diễn ra / Đang diễn ra / Đã kết thúc / Đã dừng), `FlashSaleForm` (tạo / sửa / xem), "Dừng ngay" và "Xoá" (chỉ khi chưa bán suất) qua `ConfirmDialog`; React Query + `adminFlashSaleService`. |
| `/staff`, `/staff/:path*` | `next.config.mjs` | Chuyển 308 sang `/admin` và `/admin/:path*` (giữ đường con và query: `/staff/orders/DH001` → `/admin/orders/DH001`). |
| `/admin/orders` | `src/app/admin/orders/page.tsx` | Inline; filter, pagination, `OrderStatusSelect` (chỉ thao tác backend cho phép), `StaffOrderReasonDialog` (từ chối/hủy bắt buộc lý do), 7 thẻ số liệu gồm Đã trả hàng, tab "Cần hoàn tiền" (`refundRequired=true`), `staffOrderService`. |
| `/admin/orders/[code]` | `src/app/admin/orders/[code]/page.tsx` | Chi tiết đơn inline; nút thao tác theo `getStaffOrderActions`, `StaffOrderReasonDialog`, `OrderCancelNotice` (+ nút "Đã hoàn tiền" khi có `payment.reconcile` → `StaffMarkRefundedDialog`), `StaffOrderPaymentSection` (khối thanh toán chuyển khoản), `OrderStatusTimeline` (statusHistory), `OrderStatusBadge`, `staffOrderService`. |
| `/admin/appointments` | `src/app/admin/appointments/page.tsx` | Server component đọc `?view=day\|week\|list&date=` → `components/staff/schedule/StaffSchedule` (client). Lịch hẹn dạng LỊCH (`GET /staff/appointments?from=&to=`, React Query `['staff-schedule', from, to]`, tải lại 60 giây): Ngày (cột = phòng tư vấn, ô bằng nhau, vạch giờ hiện tại), Tuần (T2–CN, thẻ mini, bấm tên ngày → xem ngày), Danh sách (bảng cũ + cột Phòng); chi tiết panel phải (≥1024px) / bottom sheet; Hoàn thành / Không đến / Đổi giờ / Huỷ; "Đặt hộ khách" (`POST /staff/appointments`, tìm khách `GET /staff/customers?search=`, giờ trống tính từ chính lịch nhân viên). |
| `/admin/customers` | `src/app/admin/customers/page.tsx` | Danh sách khách inline; filter, pagination, status/stat cards. |
| `/admin/customers/[code]` | `src/app/admin/customers/[code]/page.tsx` | Chi tiết khách inline; `staffCustomerService`, `StaffOrderStatusBadge`. Đoạn `[code]` mang `_id` của khách (BFF chưa tìm theo mã KH…). |

## Route handler

| URL | File | Ghi chú |
| --- | --- | --- |
| `/api/address` | `src/app/api/address/route.ts` | Route handler Next.js; không phải page UI. |
