# Cấu trúc Frontend

## Nền tảng

- Frontend riêng ở thư mục gốc của repo, dùng Next.js 16 App Router, React 19 và TypeScript strict.
- Route được tạo từ `src/app/**/page.tsx`; layout lồng nhau dùng `layout.tsx`; API route hiện có là `src/app/api/address/route.ts` và `src/app/api/revalidate/content/route.ts` (làm mới cache nội dung trang chủ sau khi admin lưu).
- Tailwind CSS 3 được cấu hình trong `tailwind.config.ts`. Giao diện đồng thời dùng CSS toàn cục và class CSS truyền thống.
- Các lệnh dự án trong `package.json`: `npm run dev`, `npm run build`, `npm run start`, `npm run lint`. Không có script test khai báo ở đây.

## Sơ đồ source

```text
smart-cosmetics-frontend/
├─ public/                  # Chỉ logo và tệp MediaPipe (mediapipe/, models/); ảnh giao diện khác nằm trên kho ảnh (R2)
├─ scripts/                 # copy-mediapipe.mjs: chép tệp MediaPipe vào public/ trước `dev` và `build`
├─ src/
│  ├─ app/                  # App Router: trang, layout bảo vệ /admin (quản trị viên + nhân viên), route handler
│  ├─ components/
│  │  ├─ account/           # Các màn hình tài khoản và AccountLayout
│  │  ├─ admin/             # Khung quản trị, biểu mẫu, bảng, bộ lọc, số liệu; ui/ = khuôn trang danh sách (tab, thanh công cụ, bảng, nút biểu tượng)
│  │  ├─ auth/              # GoogleSignInButton, PasswordStrengthMeter
│  │  ├─ booking/           # Đặt lịch tư vấn (/appointments/new), lưới giờ, đổi giờ, lối vào đặt lịch
│  │  ├─ checkout/          # Thành phần trang thanh toán (hộp "Huỷ thanh toán" ở trang mã QR)
│  │  ├─ editorial/         # Bài review/tin tức: card, danh sách, chi tiết, section
│  │  ├─ layout/            # HomePage, Header, Footer, SiteMotion
│  │  ├─ orders/            # Lịch sử/chi tiết đơn, trạng thái và timeline
│  │  ├─ staff/             # Thành phần vận hành dùng trong khung /admin (lịch hẹn, đơn, phân trang)
│  │  └─ ui/                 # Thành phần storefront dùng chung
│  ├─ hooks/                # useChatbot, useShopInfo, useModalDialog, useBooking, useListParams (bộ lọc danh sách quản trị trên URL)
│  ├─ lib/                  # API client, cấu hình URL, lỗi, giá
│  ├─ providers/            # React Query provider, đồng bộ trạng thái auth/cart
│  ├─ services/             # Adapter API theo miền nghiệp vụ
│  ├─ stores/                # Zustand authStore, cartStore
│  ├─ styles/                # CSS toàn site và các lớp style chuyên biệt
│  ├─ types/                 # Kiểu dữ liệu frontend/API
│  └─ utils/                 # Tiện ích user, cart, auth storage
├─ next.config.mjs, tsconfig.json, tailwind.config.ts
├─ Dockerfile, docker-compose.yml, docker-compose.prod.yml
└─ package.json
```

`img/` cũng có ảnh cục bộ; kiểm tra mục đích và nơi được tham chiếu trước khi dùng. Ảnh trang trí giao diện (linh vật, ảnh đặt lịch tư vấn) nằm trên kho ảnh (R2): dùng `uiImage("/đường/dẫn/cũ.png")` trong `src/lib/media/uiImage.ts`, bảng tra `src/lib/media/uiImages.json` do backend `npx nx run catalog:seed-ui-images` ghi (thêm ảnh mới: đặt tệp vào backend `tools/seed/assets/ui-images/` và khai báo trong `UI_IMAGES` của `tools/seed/ui-images-to-r2.js`). Ảnh banner/bài viết/thương hiệu là dữ liệu do admin quản lý, không đặt trong `public/`.

## Luồng dữ liệu và state

- `src/app/layout.tsx` nạp font và CSS toàn cục, rồi bọc trang bằng `AppProviders`, `SiteMotion` và `ChatbotWidget`.
- `AppProviders` cung cấp TanStack Query, `AuthHydrator` và Toaster. Trang chủ: `app/page.tsx` tải sẵn dữ liệu trên server và chuyển vào React Query qua `HydrationBoundary`; `HomePage` đọc cùng khoá (`components/home/homeQueries.ts`).
- Phần lớn request REST của browser đi qua `src/lib/apiClient.ts` từ các module `src/services/`. Ngoại lệ dùng Axios/fetch trực tiếp: `contentService.ts`, `shopService.ts`, `flashSaleService.ts`, các service trợ lý AI (`chatbotService.ts`, `chatAccountService.ts`, `visionService.ts`, `skinService.ts` gọi `/ai/*` của BFF), server layout admin/staff và luồng địa chỉ.
- Trợ lý AI: giao diện ở `src/components/chatbot/` (`ChatShell` 3 trạng thái), mở từ trang khác bằng `openChat()` trong `src/lib/chatEvents.ts`. Trình duyệt không gọi thẳng chatbot; danh tính là tài khoản cửa hàng.
- `locationService.ts` gọi route nội bộ `/api/address`; `src/app/api/address/route.ts` proxy tới Vietmap. URL public/internal và chatbot nằm trong `src/lib/config.ts`.
- Trạng thái dùng chung auth/cart ở `src/stores/authStore.ts` và `cartStore.ts`. `AuthHydrator` khôi phục trạng thái khi khởi tạo app.
- Layout `/admin` là Server Component, xác thực cookie qua API (vai trò admin hoặc staff) rồi mới render khung client `AdminLayout`; module nào hiện là do quyền (`components/admin/adminNav.ts`). `/staff/*` cũ chỉ còn redirect 308 trong `next.config.mjs`.

## File cấu hình quan trọng

- `src/app/layout.tsx`: font, thứ tự import CSS, provider và thành phần toàn site.
- `src/app/globals.css`: Tailwind directives và biến màu gốc.
- `src/lib/config.ts`: API base URL công khai/nội bộ và URL chatbot.
- `package.json`: dependency và lệnh chạy/build/lint.
- `Dockerfile`, `docker-compose.yml` (máy local), `docker-compose.prod.yml` + `.env.production` (bản chạy thật https://luxberry.id.vn; hướng dẫn ở `docs/deploy-production.md` của backend).
