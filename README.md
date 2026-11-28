# LuxBerry — Frontend

<p align="center">
  <img src="public/Logo_LuxBerry.png" alt="LuxBerry logo" width="140" />
</p>

Giao diện cửa hàng mỹ phẩm LuxBerry: trang khách hàng, trang nhân viên (`/staff`), trang quản trị (`/admin`) và trợ lý AI (`/chatbot`, `/skin`). Next.js 15 (App Router) + React 18 + TypeScript + Tailwind CSS, React Query, react-hook-form + zod.

Một trong ba repository của LuxBerry:

| Repository | Vai trò |
|---|---|
| [Smart-Cosmetics-CRM-with-AI-Assistant](https://github.com/LuxKaito/Smart-Cosmetics-CRM-with-AI-Assistant) | Backend: NestJS microservices, BFF `/api/v1`, Kafka, PostgreSQL, Keycloak |
| **smart-cosmetics-frontend** (repo này) | Giao diện web, chỉ gọi BFF |
| [smart-cosmetics-chatbot](https://github.com/LuxKaito/smart-cosmetics-chatbot) | Dịch vụ AI (FastAPI, LangGraph), nằm sau BFF |

Trình duyệt chỉ gọi BFF của backend; thông tin cửa hàng (địa chỉ, hotline, email, phí giao hàng…) lấy từ `GET /api/v1/shop`, admin sửa ở `/admin/settings`.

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
  app/          route (App Router): trang khách, /account, /staff, /admin, /chatbot, /skin
  components/   component theo khu vực (layout, admin, staff, checkout, chatbot…)
  services/     gọi API BFF (apiClient + *Service.ts)
  hooks/        hook React Query (useShopInfo…)
  types/        kiểu dữ liệu khớp DTO của BFF
public/         ảnh, logo, banner
docs/frontend-rules/   bản đồ trang, component, quy tắc sửa code và style
```

Trước khi sửa giao diện: đọc `AGENTS.md` và `docs/frontend-rules/README.md`.
