# Component map

Đường dẫn bắt đầu bằng `src/` tính từ thư mục gốc của repo; tên ngắn `components/...` trong các bảng cũng tương ứng `src/components/...`. Trong một ô liệt kê nhiều file, tên sau dấu phẩy thuộc cùng thư mục với file đầu. Route gọi component nào được liệt kê trong `PAGE_MAP.md`.

## Luồng chính

```text
src/app/layout.tsx
├─ AppProviders ─ AuthHydrator, TanStack Query, Toaster
├─ SiteMotion ─ GSAP theo route/viewport và tôn trọng reduced motion
├─ ChatbotWidget ─ bọc ChatShell: nút nổi → khung nhỏ → toàn màn hình; tự ẩn ở /admin (và /staff cũ), /chatbot
└─ page route
   └─ / (server: tải sẵn dữ liệu, HydrationBoundary) → HomePage
      ├─ Header → CategorySidebar → MegaMenu (hàm nội bộ; cây từ GET /products/categories)
      ├─ HeroBanners, CategoryIcons (danh mục admin chọn `shop.featuredCategories`; rỗng thì 8 danh mục con bán chạy), CouponRow, BookingPromo (lối vào /appointments/new)
      ├─ LazySection → dynamic(): HomeFlashSaleOrDeals (FlashSaleSection khi có đợt, không thì HomeHotDeals "Deal hot"),
      │  HotProductsSection, HomeNewArrivals,
      │  BestSellerSection, BrandStrip, ComprehensiveCareSection, HomeEditorial → ProductCard
      ├─ EditorialSection → EditorialCard
      └─ Footer
```

`HomePage` đọc cache React Query do `app/page.tsx` tải sẵn (khoá trong `components/home/homeQueries.ts`). `FlashDeals`, `ProductSection` và trang yêu thích dùng chung `ProductCard` ở các luồng tương ứng. `Header` đọc auth/cart store và chứa dropdown danh mục; không phải mọi route đều dùng storefront Header (admin/staff có header riêng).

## Storefront và layout

| File | Vai trò/quan hệ |
| --- | --- |
| `src/components/layout/HomePage.tsx` | Ghép các section trang chủ; đọc danh mục, sản phẩm bán chạy, banner, voucher từ cache đã tải sẵn; khu dưới màn hình đầu tải lười. |
| `src/components/home/homeQueries.ts` | Khoá React Query, hàm tải phía trình duyệt, `toHomeProduct` (bỏ trường dài), `rankSubcategories` (gom SP bán chạy theo danh mục con), `pickHotDeals` (lọc/sắp % giảm phía trình duyệt — phương án tạm khi BFF chưa sort `-discountPercent`). Dùng chung server/trình duyệt. |
| `src/components/home/LazySection.tsx` | Chỉ dựng nội dung khi sắp cuộn tới (IntersectionObserver), giữ `minHeight` lúc chờ. |
| `src/components/home/HomeSections.tsx` | Khu tự tải dữ liệu khi được dựng: `HomeFlashSaleOrDeals` (Flash Sale khi `GET /flash-sales/current` có đợt; không có / lỗi / vừa hết giờ thì `HomeHotDeals`), `HomeHotDeals`, `HomeNewArrivals`, `HomeEditorial`. |
| `src/components/flash-sale/FlashSaleSection.tsx`, `FlashSaleCard.tsx` | Khối Flash Sale trang chủ (dùng băng chuyền `FlashDeals` với `headerAside` + `renderItem`): đồng hồ "Kết thúc sau" / "Bắt đầu sau", thẻ giá flash, giá gạch, -x%, thanh "Đã bán x/y" thật, "Sắp hết" (≤ 20%), "Hết suất" (còn hàng mà hết suất), "Hết hàng" (`stock` 0, ưu tiên hơn "Hết suất" / "Sắp mở bán"), "Sắp mở bán"; số suất hiện ra không vượt tồn kho (`getFlashProgress(info, readStock(stock))`). |
| `src/components/flash-sale/FlashCountdown.tsx` | Đồng hồ HH:MM:SS (≥ 24 giờ thêm "x ngày") theo đồng hồ đã chỉnh lệch (`lib/serverClock.ts`); `role="timer"` `aria-live="off"`, nhãn đọc tới phút + giờ tuyệt đối; chạm 0 gọi `onExpire` một lần. |
| `src/components/flash-sale/ProductFlashStrip.tsx`, `FlashSaleTag.tsx` | Dải flash trên giá ở trang chi tiết ("Còn x suất · tối đa y/đơn" với x = min(suất còn, tồn kho), prop `stock`; kho trống thì "Hết hàng"; hết giờ thì nhắc tải lại); nhãn "Flash sale" của dòng giỏ / thanh toán. |
| `src/hooks/useFlashSale.ts`, `src/lib/flashSale.ts`, `src/lib/serverClock.ts` | Query `["flash-sale","current"]` (`live` cho trang chủ, còn lại chỉ để đo lệch giờ), `useServerNow`, `useFlashWindowOpen`; hàm thuần giá hiển thị (`resolveDisplayPricing`, `resolveFlashCardPricing`), tiến độ suất, cờ dòng flash, thông báo `FLASH_SALE_LIMIT_EXCEEDED` / `FLASH_SALE_UNAVAILABLE`; độ lệch đồng hồ máy chủ dùng chung. |
| `src/components/layout/Header.tsx` | Header storefront, tìm kiếm, tài khoản/giỏ hàng và điều hướng; render `CategorySidebar`. Hotline và dòng chữ chạy (`shop.announcements`, `{ngưỡng}` thay bằng ngưỡng miễn phí giao qua `fillThreshold`) lấy từ `useShopInfo`; API lỗi hoặc không có câu nào thì ẩn dòng chạy. |
| `src/components/ui/CategorySidebar.tsx` | Danh mục gốc và Mega Menu danh mục con lấy từ `GET /products/categories` (React Query, khoá `product-categories`, staleTime 5 phút); `MegaMenu` định nghĩa nội bộ. |
| `src/components/layout/Footer.tsx` | Footer storefront (client component, `useShopInfo`): logo, tên, địa chỉ, hotline, email, giờ mở cửa, mạng xã hội `shop.socials` (null thì ẩn), 3 cột link (accordion trên mobile), năm bản quyền theo ngày hiện tại. Icon trong `layout/shopIcons.tsx`. |
| `src/components/layout/SiteMotion.tsx` | Animation GSAP cho nội dung khi cuộn/chuyển route. |
| `src/components/ui/HeroBanners.tsx` | Banner HERO/PROMO từ API; vị trí không có banner thì ẩn. |
| `src/components/ui/CategoryIcons.tsx` | "Danh mục nổi bật": `variant="tiles"` khi admin đã chọn `shop.featuredCategories` (thẻ trắng, icon PNG đã có vòng tròn hồng, máy tính tối đa 8 thẻ/hàng, tablet/mobile một hàng cuộn ngang; CSS `.category-tile-*` trong `palette.css`); rỗng thì `circles`: 8 danh mục con bán chạy nhất, ảnh là sản phẩm bán chạy nhất của danh mục. |
| `src/components/ui/CouponRow.tsx` | Hàng voucher; nhận voucher qua props và đọc trạng thái auth. |
| `src/components/ui/FlashDeals.tsx` | Carousel sản phẩm ("Flash Sale", "Deal hot", "Sản phẩm mới về"); link "Xem tất cả" theo `viewAllHref` (null thì ẩn); `headerAside` (đồng hồ Flash Sale), `renderItem` (thẻ riêng), mặc định dùng `ProductCard`. |
| `src/components/ui/HotProductsSection.tsx` | Section “LUXBERRY CÓ GÌ HOT?”; nhóm = danh mục con xếp theo lượt bán (`rankSubcategories`), 2 SP bán chạy nhất mỗi nhóm, ảnh nhóm = ảnh SP bán chạy nhất. |
| `src/components/ui/BestSellerSection.tsx` | Section “TOP SẢN PHẨM BÁN CHẠY”; tab = danh mục gốc (tải `category=…&sort=-soldCount` khi chọn), tab "Toàn bộ" dùng SP bán chạy đã có; ảnh trái = banner `BESTSELLER`, chưa có thì ảnh trang trí mặc định. |
| `src/components/ui/ProductCard.tsx` | Thẻ sản phẩm; chỉ hiện số liệu thật từ API (`rating`, `review_count`, `soldCount`, ẩn khi 0 hoặc thiếu); biểu tượng miễn phí giao chỉ hiện khi giá ≥ `shipping.freeShippingThreshold` (`useShopInfo`); `enrichProducts` chỉ thêm dòng mô tả/dung tích suy từ tên; `realDataOnly` điều khiển badge, ảnh, chữ hero. Nhãn "Flash sale" khi `flash_sale` còn trong khung giờ (đồng hồ đã chỉnh lệch) và còn suất; hết giờ thì tự về giá thường. |
| `src/components/catalog/CollectionListing.tsx` | Phần client của `/collections/[slug]`: breadcrumb và danh mục con từ `GET /products/collections/{slug}`, sản phẩm `GET /products?collection=`, bộ lọc trên query; đổi danh mục ở bộ lọc thì `router.push` sang `/collections/{slug}`. Link dùng `lib/catalogLinks.ts` (`productHref`, `collectionHref`, `collectionSlugOf`, `shopProductHref`): slug lấy từ `collections` / `category_slugs`, không tự bỏ dấu tên. |
| `src/components/ui/ProductSection.tsx` | Danh sách/lọc sản phẩm của `/collections/[slug]` (có `headerExtra` dưới tiêu đề): sidebar lọc (desktop, chảy cùng trang, không cuộn riêng), ngăn kéo lọc từ dưới lên + nút "Lọc (n)" (dưới 1024px), thanh sắp xếp + "Hiển thị 20/40/60", chip lọc đang chọn, khung xương, phân trang; dùng `catalog/CatalogFilterPanel` và `ProductCard`. |
| `src/components/catalog/CatalogFilterPanel.tsx` | Các khối lọc dùng chung cho sidebar và ngăn kéo: danh mục dạng cây, khoảng giá (3 nút chọn nhanh + ô từ–đến, ẩn mốc ngoài `priceRange`), thương hiệu (tìm bỏ dấu, 8 mục + "Xem thêm", chọn nhiều, số lượng), loại da. |
| `src/components/catalog/catalogQuery.ts` | Đọc/ghi bộ lọc trên URL, `SORT_OPTIONS`, `PRICE_PRESETS`, `foldVietnamese`; không phải React component. |
| `src/components/product-detail/ProductOverview.tsx` | Phần đầu trang chi tiết (client): `ProductGallery`, `ProductVoucherStrip`, chip thương hiệu/danh mục/đã bán, khung giá (gốc, bán, tiết kiệm, %, VAT), lưới biến thể (đổi ảnh chính), số lượng ≤ tồn kho, Thêm vào giỏ / Mua ngay / yêu thích, 3 thẻ cam kết (`useShopInfo`), thanh mua dính đáy trên mobile. |
| `src/components/product-detail/ProductGallery.tsx`, `ProductLightbox.tsx` | Ảnh chính vuốt bằng scroll-snap, thumbnail dọc (desktop) / ngang (mobile), ẩn khi chỉ 1 ảnh; lightbox tải bằng `next/dynamic`. |
| `src/components/product-detail/ProductVoucherStrip.tsx` | Voucher công khai (`GET /vouchers`), nút "Lưu mã" (`saveVoucher`); không có thì ẩn. |
| `src/components/product-detail/ProductDetailTabs.tsx` | Tab Thông tin sản phẩm (thu gọn + "Xem thêm") / Đánh giá (React Query, viết đánh giá, `#reviews`). |
| `src/components/product-detail/RelatedProducts.tsx`, `MiniProductCard.tsx` | Sản phẩm liên quan (server component trong Suspense, cùng danh mục / thương hiệu, còn hàng). |
| `src/components/product-detail/RecentlyViewed.tsx` | Sản phẩm vừa xem (localStorage `luxberry:recently-viewed`, tối đa 10) hiển thị bằng `ProductCard`. |
| `src/components/product-detail/productDetailData.ts` | `loadProduct` (React `cache`), `collectProductImages`, `productMetadata`; không phải React component. |
| `src/components/ui/CartRecommendations.tsx` | Dãy gợi ý cuối trang giỏ hàng; lấy sản phẩm theo danh mục và lượt bán từ `productService`, hiển thị bằng `ProductCard`. |
| `src/components/ui/BrandStrip.tsx` | Thương hiệu nổi bật từ banner `BRAND` của API (dùng chung khoá `content-banners`); không có thì ẩn. |
| `src/components/ui/ComprehensiveCareSection.tsx` | Section “CHĂM SÓC TOÀN DIỆN”; nhóm = danh mục gốc (cây `GET /products/categories`), tab = `popular_types` của `GET /products/collections/{slug nhóm}` (không có “Tất cả”, chọn sẵn loại đầu; không có thì danh mục con trực tiếp), sản phẩm `collection={tab}&sort=-soldCount&inStock=true`; linh vật/màu chỉ là trang trí theo tên danh mục. |
| `src/components/ui/TactileButton.tsx` | Nút có hiệu ứng nhấn, dùng Framer Motion. |
| `src/components/ui/sign-in.tsx` | Khung trắng dùng chung cho `/login` và `/register`, có logo LuxBerry và Header/Footer của cửa hàng. |
| `src/components/ui/CopyButton.tsx` | Nút chép một giá trị (số tài khoản, mã thanh toán, mã tham chiếu ngân hàng); `compact` chỉ hiện biểu tượng; báo bằng toast. |
| `src/components/checkout/CancelPaymentDialog.tsx` | Hộp xác nhận "Huỷ thanh toán" ở trang mã QR (alertdialog, portal, `useModalDialog`). |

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
| `components/admin/ImageUploadField.tsx` | Ô ảnh: tải lên (JPG/PNG/WEBP/GIF ≤ 5 MB), dán URL, xoá ảnh (`removeLabel` đổi chữ nút xoá). |
| `components/editorial/EditorialCard.tsx` | Thẻ bài editorial. |
| `components/account/AccountLayout.tsx` | Khung tài khoản, điều hướng, kiểm tra phiên; dùng Header/Footer và cart store. |
| `components/account/ProfilePage.tsx` | Thông tin cá nhân. |
| `components/account/AddressBookPage.tsx` | Sổ địa chỉ. |
| `components/account/MyVouchersPage.tsx` | Voucher của tài khoản. |
| `components/account/ChangePasswordPage.tsx` | Đổi mật khẩu của khách: `ChangePasswordForm` trong `AccountLayout`. |
| `components/account/ChangePasswordForm.tsx` | Form đổi mật khẩu dùng chung (khách, `/admin/account/password` của quản trị viên và nhân viên): mật khẩu hiện tại / mới / nhập lại, độ dài theo `lib/passwordRules`, `PasswordStrengthMeter`; `POST /auth/change-password` đăng xuất phiên khác, cấp cookie mới cho thiết bị này. |
| `components/account/MyAppointmentsPage.tsx` | Lịch hẹn tư vấn của khách (`GET /appointments/my`): tab Sắp tới / Đã qua / Đã huỷ (role="tablist", phím mũi tên), Đổi giờ / Huỷ theo `canReschedule` / `canCancel`; export `CancelInfo` (ai huỷ + lý do) cho trang chi tiết. |
| `components/booking/BookingWizard.tsx` | Trang `/appointments/new` (client, chỉ dựng sau khi mount): 4 bước dịch vụ → ngày → giờ → xác nhận, lựa chọn trên URL `?service=&date=&time=` (history.pushState), xong chuyển `?booked=<mã>` (màn thành công, Google Calendar). Chưa đăng nhập: chọn giờ thì mở hộp mời đăng nhập (`useRequireLogin`, quay lại đúng bước xác nhận); vào thẳng link bước 4 thì sang `/login?next=…`. Tóm tắt dính bên phải (lg), thanh tóm tắt đáy (`data-booking-bar`) dưới lg. |
| `components/booking/BookingProgress.tsx`, `BookingDatePicker.tsx`, `BookingSlotGrid.tsx` | Thanh 4 bước (bước đã qua bấm được); chọn ngày (dải ngày cuộn ngang trên mobile, lịch 1–2 tháng trên desktop, ngày ngoài `maxDaysAhead` mờ); lưới giờ Sáng/Chiều/Tối (khung xương, ô hết chỗ gạch ngang, gợi ý ngày gần nhất còn chỗ). |
| `components/booking/RescheduleDialog.tsx`, `useCustomerAppointmentDialogs.tsx` | Hộp thoại đổi giờ dùng lại dải ngày + lưới giờ (nhân viên: thêm ô lý do bắt buộc); hook mở hộp thoại đổi giờ / huỷ (`OrderReasonDialog`, lý do 3–300) cho trang của khách. |
| `components/booking/AppointmentStatusBadge.tsx`, `BookingPromo.tsx` | Nhãn trạng thái lịch hẹn dùng chung khách / nhân viên; khối lối vào đặt lịch (`banner` ở trang chủ, `/skin`; `inline` ở trang chi tiết sản phẩm). |
| `components/auth/GoogleSignInButton.tsx` | Nút đăng nhập Google. |
| `components/auth/LoginPromptProvider.tsx` | Hộp "mời đăng nhập" dùng chung (gắn ở `AppProviders`): `useRequireLogin()` trả `requireLogin(reason, { redirectTo? })`, đã đăng nhập thì `true`, chưa thì mở hộp với câu giải thích theo chức năng (yêu thích, đánh giá, đặt lịch, voucher, thanh toán…) và nút Đăng ký / Đăng nhập kèm `?redirect=` (qua `safeRedirectPath`). Dùng cho thao tác của người dùng; guard trang khi tải vẫn chuyển hướng. |
| `components/auth/PasswordStrengthMeter.tsx` | Thanh độ mạnh mật khẩu (`passwordStrength` trong `lib/passwordRules.ts`), dùng ở `/register` và `/reset-password`. |
| `components/orders/OrderHistoryPage.tsx`, `OrderHistoryList.tsx` | Trang/danh sách lịch sử đơn; danh sách có trạng thái tải. |
| `components/orders/OrderDetailPage.tsx`, `OrderDetail.tsx` | Trang và nội dung chi tiết đơn. |
| `components/orders/OrderStatusBadge.tsx` | Badge trạng thái đơn dùng chung cho khách, nhân viên, admin (nhận `failureReason` để hiện "Hết hạn thanh toán"). |
| `components/orders/OrderStatusTimeline.tsx` | Lịch sử trạng thái thật từ `statusHistory` (giờ, người đổi, lý do). |
| `components/orders/OrderReasonDialog.tsx` | Hộp thoại nhập lý do (role=dialog, Esc, giữ tiêu điểm, khoá cuộn, portal). |
| `components/orders/OrderCancelNotice.tsx` | Lý do hủy, cảnh báo `refundRequired` (đơn huỷ đã nhận tiền / khách chuyển thừa, kèm số cần hoàn), trạng thái đã hoàn tiền (`refundedAt`, người ghi nhận, mã tham chiếu); prop `action` cho nút "Đã hoàn tiền" của nhân viên. |
| `components/orders/orderStatus.ts` | Nguồn duy nhất: nhãn/màu trạng thái đơn, thanh toán, phương thức; bảng thao tác nhân viên (`getStaffOrderActions`), `canCancelOrder` của khách, `isPaymentExpired`; timeline từ `statusHistory`; nhãn phương thức ngắn (`formatPaymentMethodShort`), bộ lọc thanh toán của danh sách đơn quản trị (`ORDER_PAYMENT_FILTERS`) và link đơn đã lọc (`adminOrdersHref`). Khớp `order-state.util.ts`/`order.enum.ts` của backend. Không phải React component. |
| `src/app/chatbot/ChatbotWidget.tsx` | Lớp bọc mỏng của `ChatShell` (giữ tên cũ cho root layout và trang `/chatbot`). |
| `components/chatbot/ChatShell.tsx` | Trợ lý LuxBerry 3 trạng thái (closed/compact/full) dùng một instance `useChatbot` nên phóng to/thu nhỏ không mất lượt đang trả lời; thanh bên (hội thoại, Phân tích da, Đơn hàng, Lịch hẹn, Trợ lý nhớ gì), gửi ảnh tìm sản phẩm; nghe sự kiện `openChat` (`lib/chatEvents.ts`). |
| `components/chatbot/ChatParts.tsx` | Phần dùng chung: avatar, `ProductRail` (hàng ngang / lưới), `ConfirmCard`, định dạng giá/giờ. Link thẻ luôn là trang sản phẩm của cửa hàng: đường dẫn `/products/{slug}` lấy từ `product_url` của chatbot (đúng host cửa hàng), không có thì `/products/SP…` (tự chuyển hướng sang slug). |
| `components/chatbot/IdentityBar.tsx` | Hiện chatbot đang chat với ai (`GET /ai/auth/me` qua BFF); khách vãng lai có link đăng nhập. |
| `components/chatbot/MemoryDialog.tsx` | Xem/xoá điều trợ lý ghi nhớ về khách (`/ai/memory`). |

## Admin và staff

| Nhóm/file | Vai trò |
| --- | --- |
| `components/admin/AdminLayout.tsx` | Khung chung của quản trị viên và nhân viên sau khi `src/app/admin/layout.tsx` xác thực vai trò: thanh bên cố định, cột nội dung chừa lề theo `useSidebarCollapsed` (`hooks/useSidebarCollapsed.ts`, localStorage, luôn thu gọn ở 1024–1279px), link "Bỏ qua menu", `<main id="admin-main">`. Cấp `useAdminUser()` (user do server đọc) cho trang con. |
| `components/admin/adminNav.ts` | Một nguồn cho menu, quyền và tiêu đề trang: `ADMIN_PAGES` (href, tiêu đề, mô tả, `need` = quyền BFF đòi, `detail` cho trang con, nhóm menu), `visibleNavGroups`, `canOpenAdminPage`, `adminPageHeading(path, permissions)` (dùng `subtitleFor` khi trang có mô tả theo quyền, vd Tổng quan), `userCan`. |
| `components/admin/AdminSidebar.tsx`, `AdminAccountMenu.tsx` | Thanh bên theo CN1N: logo, nhóm TỔNG QUAN · BÁN HÀNG · SẢN PHẨM & KHUYẾN MÃI · NỘI DUNG · HỆ THỐNG (ẩn mục thiếu quyền, ẩn nhóm rỗng), mục đang mở nền hồng nhạt + `aria-current`, "Thu gọn" (từ xl), thu gọn còn biểu tượng + `title`, nhãn `sr-only`; dưới `lg` là ngăn kéo (Esc, khoá cuộn, tự đóng khi đổi trang). Khối tài khoản ở đáy: chữ cái đầu, họ tên, vai trò, menu mở lên (Trang cửa hàng, Đổi mật khẩu, Đăng xuất; phím mũi tên / Home / End / Esc). |
| `components/admin/AdminTopBar.tsx`, `AdminAlertsBell.tsx`, `AdminPageGuard.tsx` | Dải đầu trang hồng nhạt: ☰ + logo dưới `lg`, `h1` + mô tả lấy từ `adminNav`, chuông "Cần xử lý" (đơn chờ xác nhận → `/admin/orders?status=PENDING_CONFIRMATION`, đơn cần hoàn tiền → `?payment=refund`, lịch còn lại hôm nay — số thật, chung cache với dashboard). `AdminPageGuard`: thiếu quyền thì panel "Bạn không có quyền xem mục này" + "Về Tổng quan". |
| `components/admin/dashboard/*` | Trang Tổng quan: `dashboardQueries.ts` (React Query, khoá `["admin-dashboard", …]`, `dashboardScheduleRange`), `dashboardUi.tsx` (`KpiCard` — số tiền dài tự thu nhỏ; `KpiRow` — một hàng từ 1024px, 2 × 2 trên điện thoại, `columns` 2/3/4; dùng chung cho thẻ số liệu của mọi trang danh sách; `Panel`, `SectionLabel`, bảng màu biểu đồ đã kiểm tra), `DonutChart.tsx`, `OrdersSection`, `AppointmentsSection`, `SalesSection` (+ `PeriodPicker`), `CustomersSection`. |
| `components/admin/AdminPagination.tsx` | Phân trang (trang, số dòng mỗi trang) dưới bảng của màn quản trị/nhân viên. |
| `components/admin/ui/IconActionButton.tsx` | Nút vuông 36px chỉ có biểu tượng cho cột thao tác của mọi bảng: props `label` (aria-label + tooltip `title`), `icon`, `tone` (`neutral` / `danger` đỏ / `success` xanh), `href` (+ `external` mở tab mới) hoặc `onClick`, `disabled` + `disabledReason` (xám, `aria-disabled` nên vẫn nhận tiêu điểm và đọc được lý do), `pressed`. `RowActions` bọc các nút của một dòng. |
| `components/admin/ui/StatusTabs.tsx` | Hàng tab trạng thái có số đếm (`tabs[{ value, label, count?, attention? }]`, `value`, `onChange`, `label`, `controls`): role=tablist, phím ← → Home End, cuộn ngang khi hẹp. |
| `components/admin/ui/ListToolbar.tsx` | Thanh công cụ một hàng: `search` (`value`, `onChange`, `placeholder`, `label`), ô chọn phụ là `children` (`ToolbarSelect`, viền hồng khi đang lọc), `filtered` + `onReset` ("Xoá lọc"), `actions` bên phải (`ToolbarButton` nền #B14063). |
| `components/admin/ui/ListTable.tsx`, `ProductThumb.tsx` | Khung bảng danh sách (`columns` %/px, `table-fixed`, vừa khung từ 1024px, dưới đó cuộn ngang theo `minWidth`), hằng lớp `TH`/`TD`/`ROW`/`CELL_MAIN`/`CELL_SUB`, `TableMessageRow`, `ListError`; ảnh nhỏ sản phẩm (thiếu ảnh / lỗi tải thì biểu tượng hộp, host ngoài danh sách tối ưu thì `unoptimized`) cho bảng sản phẩm và "Sắp hết hàng" của Tổng quan. |
| `components/admin/DataTable.tsx` | Bảng dữ liệu generic; `AdminDataTable.tsx` chỉ re-export component/type từ file này. |
| `components/admin/AccountTable.tsx`, `AccountFormDrawer.tsx`, `UserRoleForm.tsx` | Bảng, drawer tài khoản và form vai trò. |
| `components/admin/ProductForm.tsx` | Form sản phẩm: thương hiệu, danh mục cấp 1–4 chọn từ `/admin/products/options` hoặc nhập mới; tồn kho nhập khi tạo, cộng/trừ khi sửa. |
| `components/admin/VoucherForm.tsx` | Form voucher. |
| `components/admin/FlashSaleForm.tsx`, `flash-sale/flashSaleFormUtils.ts` | Form tạo / sửa / xem đợt flash sale (giờ VN ↔ ISO, chọn sản phẩm bằng `GET /admin/products?search=`, giá flash / suất / tối đa mỗi đơn, % giảm, kiểm tra theo quy tắc 1, 2, 7, 8, đổi mã lỗi `FLASH_SALE_*` sang tiếng Việt và báo đúng dòng). Tồn kho: ô tìm hiện "Tồn kho: N", sản phẩm tồn 0 bị khoá ("Hết hàng"); dòng hiện "Tồn kho: N" (dòng đã lưu tra `adminProductService.get`); suất − đã bán ≤ tồn kho cho dòng mới / dòng tăng suất (khớp catalog), `FLASH_SALE_QUOTA_EXCEEDS_STOCK` báo ở ô suất của dòng. |
| `components/admin/settings/SettingsForm.tsx` | Form cài đặt cửa hàng, 5 tab (Cửa hàng / Giao hàng / Thanh toán / Lịch tư vấn / Khách hàng & kho; tab luôn được dựng, chỉ ẩn; tab có lỗi gắn số đỏ và tự nhảy tới tab lỗi đầu tiên); chỉ gửi trường đã đổi (danh sách gửi cả danh sách), lỗi 400 gắn theo ô (kể cả `booking.services[1].minutes`), cảnh báo rời trang khi chưa lưu; lưu xong làm mới `SHOP_INFO_QUERY_KEY` và khoá `booking`. |
| `components/admin/settings/settingsSchema.ts`, `SettingsFields.tsx`, `SettingsListEditors.tsx` | Luật zod khớp DTO + catalog (open < close, dịch vụ ≤ khung giờ, bội 15 phút, mã không trùng, hạng giảm dần và hạng cuối 0 đ, ít nhất 1 phương thức thanh toán, min ≤ max ngày giao), đổi form ↔ payload, ánh xạ đường dẫn lỗi backend → ô; ô dùng chung (Section, Field, Switch, TagInput); trình sửa danh sách (dải cam kết với 10 icon xem trước + chèn `{ngưỡng}`, danh mục nổi bật trang chủ `shop.featuredCategories` tối đa 12 ô: chọn danh mục theo cây, tên, icon tải lên thư mục `content`; dòng chữ chạy, phòng tư vấn `booking.rooms` 1–20 tên không trùng, dịch vụ tư vấn, hạng thành viên). |
| `components/admin/ConfirmDialog.tsx`, `StatusBadge.tsx` | Xác nhận; chip trạng thái gọn (bo tròn, một dòng, chữ đủ tương phản). |
| `components/admin/StatisticCard.tsx` | Thẻ số liệu cũ, hiện không trang nào dùng (trang danh sách dùng `KpiCard`). |
| `components/admin/AdminPagination.tsx` và `components/staff/StaffPagination.tsx` | Phân trang theo hai biến thể riêng. |
| `components/staff/schedule/StaffSchedule.tsx` | Trang lịch hẹn nhân viên (client): giữ `view` / `date` trên URL (`history.replaceState`), một chủ cho mọi hộp thoại thao tác (xác nhận chốt, `RescheduleDialog`, huỷ có lý do), chọn lịch theo `code` (lấy lại từ dữ liệu sau mỗi lần tải), bộ chọn phòng trên điện thoại, khung chờ, lỗi 503 + "Thử lại". |
| `components/staff/schedule/scheduleModel.ts` | Hàm thuần: hàng = min(giờ mở, lịch sớm nhất) → max(giờ đóng, lịch muộn nhất) bước `slotMinutes`; cột = max(số phòng, ghế lớn nhất); nội dung ô (lịch còn hiệu lực, lịch huỷ, "đang tư vấn" theo giao nhau thật); giờ trống để đặt hộ (`freeStarts`); số đếm toolbar. Giờ theo Asia/Ho_Chi_Minh. |
| `components/staff/schedule/DayGrid.tsx`, `WeekGrid.tsx`, `AppointmentCell.tsx`, `useGridNavigation.ts` | Lưới WAI-ARIA (`role=grid`, ô là nút có `aria-label` đầy đủ, phím mũi tên / Home / End / PageUp / PageDown, roving tabindex); dòng tiêu đề dính trên, cột giờ dính trái, cuộn ngang khi nhiều phòng / tuần trên điện thoại; thẻ lịch, ô sọc "đang tư vấn", huy hiệu "n đã huỷ", "+ Đặt hộ khách" khi rê chuột ô trống tương lai, thẻ mini tuần (tối đa 3, quá thì "+n"). |
| `components/staff/schedule/ScheduleToolbar.tsx`, `ScheduleLegend.tsx` | ‹ ngày/tuần ›, Hôm nay, chọn ngày, Ngày / Tuần / Danh sách, ô đếm, Tải lại, "Đặt hộ khách"; chú thích 4 trạng thái (biểu tượng + gạch ngang cho đã huỷ) và 🌐 Web · 🤖 Trợ lý AI · 🧑‍💼 Nhân viên. |
| `components/staff/schedule/AppointmentDetails.tsx`, `AppointmentDetailPanel.tsx`, `AppointmentDetailSheet.tsx`, `AppointmentListView.tsx` | Nội dung chi tiết (phòng, `tel:`, email, nguồn, ghi chú, người huỷ + lý do, lịch khác cùng ô, nút theo trạng thái); panel bên phải (≥1024px, chế độ Ngày / Tuần; `sticky` nhưng `html`/`body` đang `overflow-x: hidden` nên chưa dính thật — lưới cuộn trong khung riêng nên trang hầu như không cuộn) / bottom sheet (dưới 1024px và ở chế độ Danh sách) (giữ tiêu điểm, Esc, kéo xuống đóng, tạm nhường khi mở hộp thoại con); bảng Danh sách (từ 1280px, cột thao tác chỉ biểu tượng qua `IconActionButton`: Xem chi tiết · Hoàn thành · Khách không đến · Đổi giờ · Huỷ lịch, khoá kèm lý do khi chưa tới giờ / lịch đã đóng; thẻ có chữ dưới 1280px). |
| `components/staff/schedule/StaffBookDialog.tsx`, `useStaffSchedule.ts` | Hộp "Đặt hộ khách" (react-hook-form + zod): tìm khách debounce 300ms (khách bị khoá không chọn được), dịch vụ, ngày, phòng, giờ còn trống, ghi chú; lỗi theo mã (`staffCreateErrorMessage`), 409 thì tải lại lịch và giữ hộp. Hook React Query `useStaffSchedule`, `useNow`, `useMediaQuery`. |
| `components/staff/StaffOrderStatusBadge.tsx` | Bọc mỏng quanh `OrderStatusBadge`. |
| `components/staff/StaffOrderPaymentSection.tsx` | Khối thanh toán chuyển khoản ở chi tiết đơn nhân viên: mã thanh toán `LB…`, phải trả / đã nhận / còn thiếu (hoặc chuyển thừa) / hạn, từng khoản tiền (mã tham chiếu ngân hàng, mã bên cổng thanh toán = `sepayId`, ngân hàng, thời gian, trạng thái). |
| `components/staff/StaffMarkRefundedDialog.tsx` | Hộp "Đã hoàn tiền": mã tham chiếu lệnh chuyển (3–64 ký tự) + ghi chú → `PATCH /staff/orders/:id/mark-refunded`. |
| `components/admin/payments/reconcile.ts`, `ReconcileTransferList.tsx`, `ResolveTransferDialog.tsx` | Trang Đối soát: tab, nhãn, gợi ý mã DH/LB điền sẵn; bảng (≥ md, vừa khung từ 1024px; mã tham chiếu có nút chép là dòng phụ dưới nội dung; cột thao tác chỉ biểu tượng: Xử lý khoản tiền / Mở đơn để hoàn tiền) / thẻ (mobile, nút có chữ), "Đơn liên quan" kèm trạng thái; hộp xử lý chỉ hiện `actions[]` backend trả, 409 `INVALID_TRANSFER_ACTION` thì nạp lại. |
| `components/staff/StaffOrderReasonDialog.tsx` | Từ chối (`/reject`) / hủy (`/cancel`) đơn, bắt buộc lý do. |

## API, hook, store và dữ liệu liên quan

- Hook: `src/hooks/useChatbot.ts` (state/luồng chat), `useShopInfo.ts` (thông tin cửa hàng `GET /shop`, React Query, staleTime 5 phút), `useModalDialog.ts` (khoá cuộn, Esc, giữ tiêu điểm cho lightbox và ngăn kéo lọc), `useListParams.ts` (bộ lọc trang danh sách quản trị trên URL: `useListParams` ghi bằng `history.pushState` / `replaceState` và về trang 1 khi đổi lọc, `useSearchParamText` cho ô tìm trễ 300ms, `pickAllowed`, `readLimit`).
- Store: `src/stores/authStore.ts`, `cartStore.ts` (Zustand).
- Client chung: `src/lib/apiClient.ts`; cấu hình URL: `src/lib/config.ts`; lỗi: `src/lib/errors.ts`; giá: `src/lib/pricing.ts`; ảnh: `src/lib/images.ts` (`canOptimizeImage`: host nào được qua bộ tối ưu `next/image`); ảnh giao diện trên kho ảnh: `src/lib/media/uiImage.ts` (`uiImage(đường dẫn public cũ)` → URL `/files/...` của BFF theo `uiImages.json`, thiếu mục thì trả lại đường dẫn cũ).
- Service theo miền: `authService`, `productService`, `cartService`, `orderService`, `favoriteService`, `voucherService`, `reviewService`, `contentService` (bài viết, banner công khai), `locationService`, `chatbotService`, `chatAccountService` (danh tính chatbot, trí nhớ), `visionService` (tìm sản phẩm bằng ảnh), `skinService`, `adminService`, `adminProductService`, `adminOverviewService`, `adminUserService`, `adminVoucherService`, `adminContentService`, `adminPaymentService`, `adminSettingsService` (`GET/PUT /admin/settings`), `shopService` (`GET /shop`: `requestShopInfo` cho client, `fetchShopInfo` bọc `cache()` cho server), `mediaService` (tải ảnh lên BFF), `adminShared`, `staffService`, `staffCustomerService`, `staffOrderService`, `bookingService` (lịch hẹn tư vấn: `bookingService` cho khách `/appointments/*`, `staffBookingService` cho `/staff/appointments` (xem theo khoảng ngày, đặt hộ, cập nhật), `bookingErrorMessage` / `staffCreateErrorMessage` dịch mã lỗi), `staffShared` trong `src/services/`.
- Phần lớn REST service dùng `apiClient`; `contentService` gọi `fetch` với `cache: "no-store"` (cả phía server); `chatbotService`, `chatAccountService`, `visionService`, `skinService` gọi `fetch` tới `${API}/ai/*` của BFF (kèm cookie phiên, BFF tự gắn token chatbot), layout admin/staff dùng server `fetch`, còn `locationService` gọi `/api/address` để route handler proxy Vietmap.
- Dữ liệu tĩnh: không còn thư mục `src/data/` (trang chủ lấy toàn bộ từ API). `luxberryBlogs.json`, `luxberryReviews.json` không còn hiển thị (chỉ lệnh `catalog:seed-content` của backend đọc).
