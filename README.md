# LuxBerry — Frontend

<p align="center">
  <img src="public/Logo_LuxBerry.png" alt="LuxBerry logo" width="140" />
</p>

Giao diện cửa hàng mỹ phẩm LuxBerry: trang khách hàng, trang quản trị dùng chung cho quản trị viên và nhân viên (`/admin`, module hiện theo quyền) và trợ lý AI (`/chatbot`, `/skin`). Next.js 16 (App Router) + React 19 + TypeScript + Tailwind CSS 3, React Query, react-hook-form + zod 4. Bản chạy thật: https://luxberry.id.vn.

Một trong ba repository của LuxBerry:

| Repository | Vai trò |
|---|---|
| [Smart-Cosmetics-CRM-with-AI-Assistant](https://github.com/LuxKaito/Smart-Cosmetics-CRM-with-AI-Assistant) | Backend: NestJS microservices, BFF `/api/v1`, Kafka, PostgreSQL, Keycloak |
| **smart-cosmetics-frontend** (repo này) | Giao diện web, chỉ gọi BFF |
| [smart-cosmetics-chatbot](https://github.com/LuxKaito/smart-cosmetics-chatbot) | Dịch vụ AI (FastAPI, LangGraph), nằm sau BFF |

Trình duyệt chỉ gọi BFF của backend. Frontend không giữ số liệu viết cứng: thông tin cửa hàng (địa chỉ, hotline, email, phí giao hàng, ngưỡng miễn phí giao, COD / SePay, giờ nhận lịch, 5 ô cam kết, mạng xã hội, dòng chữ chạy…) lấy từ `GET /api/v1/shop`, admin sửa ở `/admin/settings`; trang chủ, menu lấy từ API sản phẩm và nội dung; "Chính sách đổi trả" (`/policies/returns`) và "Chính sách bảo mật" (`/policies/privacy`) là bài loại `POLICY`.

## Trang chính

| Khu vực | Route |
|---|---|
| Khách | `/`, `/products`, `/cart`, `/checkout`, `/checkout/payment?orderId=DH…` (mã QR SePay: nội dung chuyển khoản `LB…`, đếm ngược, nút "Huỷ thanh toán"), `/appointments/new` (đặt lịch tư vấn), `/account/*` (đơn hàng, lịch hẹn `/account/appointments`, voucher, địa chỉ), `/appointments/<mã>`, `/chatbot`, `/skin` |
| Quản trị và nhân viên | `/admin` (tổng quan), `/admin/orders` (chi tiết đơn có khối thanh toán và nút "Đã hoàn tiền"), `/admin/appointments` (lịch hẹn), `/admin/customers`, `/admin/products`, `/admin/flash-sales`, `/admin/vouchers`, `/admin/users`, `/admin/content`, `/admin/payments` (đối soát SePay), `/admin/settings` (Cài đặt cửa hàng). `/staff/*` cũ chuyển hướng sang `/admin/*` |

Lịch hẹn tư vấn (đặt trên web hay trong chat) đều nằm ở dịch vụ `booking` của backend; frontend gọi `/api/v1/appointments/*` và `/api/v1/staff/appointments`. Bản đồ đầy đủ: `docs/frontend-rules/PAGE_MAP.md`.

## Chạy

Cần backend đang chạy (repo backend: `npm run docker:start:everything` chạy cả backend, chatbot và frontend).

```sh
cp .env.example .env            # điền VIETMAP_API_KEY (gợi ý địa chỉ giao hàng)
docker compose up -d --build    # http://localhost:3000
```

Phát triển trên máy (không Docker):

```sh
npm install
npm run dev      # http://localhost:3000
npm run lint
npx tsc --noEmit
npm run build
```

## Biến môi trường

| Biến | Ý nghĩa |
|---|---|
| `NEXT_PUBLIC_API_URL` | Địa chỉ BFF mà trình duyệt gọi (`http://localhost:3300/api/v1`); đồng bộ từ `.env.shared` của backend (`npm run config:sync`) |
| `API_INTERNAL_URL` | Địa chỉ BFF mà server Next.js gọi bên trong Docker |
| `NEXT_PUBLIC_SITE_URL` | Địa chỉ website (metadata, link chia sẻ); build arg của image |
| `VIETMAP_API_KEY` | Khoá Vietmap cho gợi ý địa chỉ (chỉ dùng phía server, không lộ ra trình duyệt) |

## Cấu trúc

```
src/
  app/          route (App Router): trang khách, /appointments, /account, /staff, /admin, /chatbot, /skin
  components/   component theo khu vực (layout, admin, staff, checkout, chatbot…)
  services/     gọi API BFF (apiClient + *Service.ts)
  hooks/        hook React Query (useShopInfo…)
  types/        kiểu dữ liệu khớp DTO của BFF
public/         logo, tệp MediaPipe (ảnh giao diện khác nằm trên kho ảnh R2, xem src/lib/media/uiImage.ts)
docs/frontend-rules/   bản đồ trang, component, quy tắc sửa code và style
```

Trước khi sửa giao diện: đọc `AGENTS.md` và `docs/frontend-rules/README.md`.
