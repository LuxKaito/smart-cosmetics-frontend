# Smart Cosmetics Commerce with AI Assistant

<p align="center">
  <img src="frontend_v2/public/Logo_LuxBerry.png" alt="LuxBerry logo" width="140" />
</p>

<p align="center">
  <strong>LuxBerry cosmetics storefront with admin/staff operations and a built-in Vietnamese AI shopping assistant.</strong>
</p>

<p align="center">
  <img alt="Next.js" src="https://img.shields.io/badge/Next.js-15-black?logo=nextdotjs" />
  <img alt="React" src="https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=111" />
  <img alt="NestJS" src="https://img.shields.io/badge/NestJS-11-E0234E?logo=nestjs&logoColor=fff" />
  <img alt="PostgreSQL" src="https://img.shields.io/badge/PostgreSQL-18-4169E1?logo=postgresql&logoColor=fff" />
  <img alt="Kafka" src="https://img.shields.io/badge/Kafka-events-231F20?logo=apachekafka&logoColor=fff" />
  <img alt="FastAPI" src="https://img.shields.io/badge/FastAPI-AI_assistant-009688?logo=fastapi&logoColor=fff" />
  <img alt="Docker" src="https://img.shields.io/badge/Docker-ready-2496ED?logo=docker&logoColor=fff" />
</p>

## ✨ Overview

LuxBerry is one shop made of three repositories that run together:

| Part | Repository / path | Stack | Local URL |
|---|---|---|---|
| Storefront + Admin/Staff UI | this repo, `frontend_v2` | Next.js 15, React 18, TypeScript, Tailwind CSS, Zustand, React Query | `http://localhost:3000` |
| Commerce backend | `Smart-Cosmetics-Backend` | NestJS 11 microservices (Nx), PostgreSQL, Keycloak, Kafka, Redis, SePay | BFF `http://localhost:3300/api/v1` |
| AI assistant service | `smart-cosmetics-chatbot` | FastAPI, LangGraph, Neo4j, PostgreSQL, Redis | internal only (behind the BFF) |

The browser talks **only to the BFF**. The AI assistant has no UI and no accounts of its own: customers chat with the account they are signed in to in the shop (the BFF exchanges the session for a chatbot token keyed by the customer code `KH…`), and guests chat anonymously.

## 🧩 Features

- 🛍️ Storefront: product listing, filters, detail pages, cart (guest cart merges on login), checkout with COD or SePay bank transfer (VietQR, payment code `LB` + 6 digits), order history, reviews, favorites, vouchers, blog.
- 🔐 Accounts via Keycloak: email/password with email verification, role-based access (customer, staff, admin).
- 🤖 LuxBerry Assistant (built into every storefront page):
  - floating button → compact chat → full-screen view with sidebar, without losing a reply in progress;
  - shows which account the assistant is talking to; product cards link to the shop's own product pages and add to cart;
  - order questions answered from the customer's real orders; consultation booking with a confirmation card; "what the assistant remembers" view; search products by photo;
  - skin analysis by photo with report and routine (`/skin`);
  - appointment list and detail pages (`/account/appointments`, `/appointments/[id]`, the link used in confirmation emails).
- 🧑‍💼 Admin: overview statistics, products, users, vouchers, unmatched bank transfers.
- 🧾 Staff: order processing (confirm → invoice PDF → shipping → delivered), customers.

## 🏗️ Architecture

```mermaid
flowchart LR
    UI["frontend_v2 (Next.js)<br/>storefront, admin, staff, assistant"]
    BFF["BFF (NestJS)<br/>/api/v1, /api/v1/ai/*"]
    SVC["order · catalog · user-access · authorizer<br/>pdf-generator · media · mail"]
    KC["Keycloak"]
    K["Kafka"]
    BR["ai-bridge"]
    AI["smart-cosmetics-chatbot API<br/>(FastAPI + LangGraph)"]
    CDB[("Chatbot PostgreSQL + Neo4j")]

    UI -->|REST + session cookie| BFF
    BFF --> SVC
    BFF --> KC
    BFF -->|chatbot token per customer| AI
    SVC --> K
    K --> BR
    BR -->|customers, products, orders| CDB
    AI --> CDB
```

The shop services are the source of truth for customers, products and orders; `ai-bridge` copies them to the assistant's database through Kafka events. The assistant owns its own data: conversations, memory, skin analyses and consultation appointments.

## 📁 Project Structure

```txt
.
├── frontend_v2/          # Next.js storefront, admin/staff UI, AI assistant UI
│   └── src/
│       ├── app/          # routes (App Router)
│       ├── components/   # UI by area (chatbot/, account/, skin/, admin/, staff/, …)
│       ├── services/     # API adapters (BFF), incl. chatbot/skin/vision services
│       └── stores/       # Zustand stores (auth, cart)
├── docs/frontend-rules/  # maps of pages/components and editing rules (see AGENTS.md)
└── README.md
```

## 🚀 Quick Start

1. Start the backend first (see the `Smart-Cosmetics-Backend` README: infrastructure, 9 services, seed data) and the assistant (`docker compose up -d` in `smart-cosmetics-chatbot`).
2. Configure and start the frontend:

```bash
cd frontend_v2
cp .env.example .env   # NEXT_PUBLIC_API_URL (BFF), API_INTERNAL_URL, VietMap key
npm install
npm run dev            # or: docker compose up -d --build
```

Open `http://localhost:3000`.

## 🧪 Checks

```bash
cd frontend_v2
npm run lint
npx tsc --noEmit
npm run build
```

End-to-end checks of the whole shop (register → order → payment → staff → assistant) live in the backend repository (`tools/smoke/e2e.mjs`).

## 🔌 Main API Areas (BFF)

| Area | Prefix |
|---|---|
| Auth | `/api/v1/auth` |
| Products, reviews, content | `/api/v1/products`, `/api/v1/reviews`, `/api/v1/content` |
| Cart, checkout, orders, payments | `/api/v1/cart`, `/api/v1/checkout`, `/api/v1/orders`, `/api/v1/payments` |
| Vouchers | `/api/v1/vouchers` |
| Admin / Staff | `/api/v1/admin`, `/api/v1/staff` |
| AI assistant | `/api/v1/ai/chat`, `/api/v1/ai/skin`, `/api/v1/ai/vision`, `/api/v1/ai/memory`, `/api/v1/ai/appointments`, `/api/v1/ai/auth/me` |

## 🔒 Security Notes

- Do not commit real `.env` files or secrets.
- The assistant API must never be exposed publicly; only the BFF calls it.
- Keep databases, Kafka, Redis and Keycloak admin behind private networking in production.
