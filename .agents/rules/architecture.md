---
trigger: always_on
---

# Architecture
> System design, folder structure, data flow, and infrastructure decisions for SellSnap.

---

## System Overview

SellSnap is a **Next.js 15 full-stack application** using the App Router. It follows a monolithic architecture — all frontend, API routes, and background logic live in a single Next.js project. The system is designed for fast cold starts and low-latency product page rendering.

```
Browser / Mobile
      │
      ▼
  Next.js App (Vercel)
  ├── App Router (UI + SSR)
  ├── Route Handlers (API)
  └── Middleware (Auth guard)
      │
      ├── PostgreSQL (via Prisma)
      ├── Cloudinary (image storage)
      ├── Flutterwave (payments)
      └── Resend (email)
```

---

## Folder Structure

```
sellsnap/
├── AGENTS.md
├── architecture.md
├── code-style.md
├── design-system.md
├── security.md
│
├── .agents/
│   └── rules/
│       └── markdown.md
│
├── skills/
│   ├── flutterwave-integration/
│   │   ├── SKILL.md
│   │   └── resources/
│   │       └── webhook-handler.ts
│   ├── component-builder/
│   │   └── SKILL.md
│   ├── api-route-scaffolder/
│   │   └── SKILL.md
│   └── db-migration-runner/
│       └── SKILL.md
│
├── workflows/
│   ├── new-component.md
│   └── new-api-route.md
│
├── tokens/
│   ├── colors.css
│   └── typography.css
│
├── app/
│   ├── (auth)/
│   │   ├── login/
│   │   └── signup/
│   ├── (dashboard)/
│   │   ├── dashboard/
│   │   ├── products/
│   │   └── orders/
│   ├── p/
│   │   └── [slug]/                  ← Public product checkout page
│   ├── api/
│   │   ├── auth/
│   │   ├── products/
│   │   ├── orders/
│   │   └── webhooks/
│   │       └── flutterwave/
│   ├── layout.tsx
│   └── globals.css
│
├── components/
│   ├── ui/                          ← primitive components (Button, Input, Card)
│   └── features/                     ← product, order, checkout components
│
├── lib/
│   ├── db.ts                        ← Prisma client singleton
│   ├── flutterwave.ts               ← Payment initialisation helpers
│   ├── auth.ts                      ← NextAuth config
│   └── utils.ts                     ← shared helpers
│
├── prisma/
│   ├── schema.prisma
│   └── migrations/
│
├── types/
│   └── index.ts                     ← Shared TypeScript interfaces
│
└── .env.local
```

---

## Data Models

### User
```prisma
model User {
  id              String    @id @default(cuid())
  name            String
  email           String    @unique
  businessName    String
  passwordHash    String
  createdAt       DateTime  @default(now())
  products        Product[]
}
```

### Product
```prisma
model Product {
  id          String    @id @default(cuid())
  userId      String
  name        String
  description String
  price       Int                          ← stored in kobo (smallest unit)
  imageUrl    String
  uniqueSlug  String    @unique
  createdAt   DateTime  @default(now())
  user        User      @relation(fields: [userId], references: [id])
  orders      Order[]
}
```

### Order
```prisma
model Order {
  id                   String       @id @default(cuid())
  productId            String
  buyerEmail           String?
  amount               Int                              ← in kobo
  status               OrderStatus                      ← pending | paid | failed
  transactionReference String       @unique
  createdAt            DateTime     @default(now())
  product              Product      @relation(fields: [productId], references: [id])
  payment              Payment?
}

enum OrderStatus {
  PENDING
  PAID
  FAILED
}
```

### Payment
```prisma
model Payment {
  id                String    @id @default(cuid())
  orderId           String    @unique
  gatewayReference  String
  status            String
  paidAt            DateTime?
  order             Order     @relation(fields: [orderId], references: [id])
}
```

---

## Key Data Flows

### Seller Creates a Product
```
POST /api/products
  → Validate input (Zod)
  → Upload image to Cloudinary
  → Generate unique slug
  → Insert Product row in DB
  → Return { product, shareUrl }
```

### Buyer Pays via Link
```
GET /p/[slug]
  → Fetch product from DB (SSR)
  → Render product card

POST /api/orders (initialise payment)
  → Create Order (status: PENDING)
  → Call Flutterwave initialise API
  → Return { paymentUrl }
  → Redirect buyer to Flutterwave hosted page

POST /api/webhooks/flutterwave
  → Verify webhook signature
  → Verify transaction with Flutterwave API
  → Update Order status (PAID / FAILED)
  → Create Payment record
  → Send email notification to seller
  → Update dashboard (real-time via polling or revalidation)
```

---

## URL Design

| Path | Description |
|------|-------------|
| `/` | Marketing landing page |
| `/login` | Seller login |
| `/signup` | Seller registration |
| `/dashboard` | Seller overview |
| `/dashboard/products` | Product list |
| `/dashboard/products/new` | Create product |
| `/dashboard/orders` | Order list |
| `/p/[slug]` | Public product checkout page |
| `/api/products` | Products API |
| `/api/orders` | Orders API |
| `/api/webhooks/flutterwave` | Flutterwave webhook receiver |

---

## Rendering Strategy

| Route | Strategy | Reason |
|-------|----------|--------|
| `/p/[slug]` | SSR (dynamic) | Always fresh product data |
| `/dashboard/*` | CSR + SWR | Auth-gated, real-time updates |
| `/` | SSG | Static marketing content |
| API routes | Edge-compatible where possible | Low latency |

---

## Infrastructure

- **Hosting:** Vercel (recommended for Next.js SSR + Edge Functions)
- **Database:** PostgreSQL on Supabase or Railway
- **Image CDN:** Cloudinary (free tier covers MVP)
- **Payments:** Flutterwave (see `skills/flutterwave-integration/SKILL.md`)
- **Email:** Resend

---

## Environment Variables

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | PostgreSQL connection string |
| `NEXTAUTH_SECRET` | NextAuth session secret |
| `NEXTAUTH_URL` | NextAuth base URL |
| `FLW_SECRET_KEY` | Flutterwave secret key (server-side only) |
| `FLW_PUBLIC_KEY` | Flutterwave public key (safe for client) |
| `FLW_SECRET_HASH` | Webhook verification hash |
| `RESEND_API_KEY` | Resend email API key |