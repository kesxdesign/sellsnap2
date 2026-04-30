# SellSnap — Agent Project Brief

## What This Product Is

SellSnap is a link-based commerce platform for Nigerian small business owners. Sellers upload a product, generate a unique payment link, and share it on WhatsApp or Instagram. Buyers click the link, see the product, and pay instantly. No store. No website. Just a link.

**Core promise:** Sell anything in seconds using just a link.

---

## Tech Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 15 (App Router) |
| Language | TypeScript (strict mode) |
| Database | PostgreSQL |
| ORM | Prisma |
| Payment Gateway | Flutterwave |
| Styling | CSS Modules + CSS custom properties (design tokens) |
| Auth | NextAuth.js |
| Email | SMTP Free Options |
| Hosting | Vercel |

---

## Folder Structure

```
sellsnap/
├── app/
│   ├── (auth)/
│   │   ├── login/
│   │   └── signup/
│   ├── (dashboard)/
│   │   ├── dashboard/
│   │   ├── products/
│   │   └── orders/
│   ├── p/
│   │   └── [slug]/          ← public product page (the shareable link)
│   └── api/
│       ├── auth/
│       ├── products/
│       ├── orders/
│       └── webhooks/
│           └── flutterwave/
├── components/
│   ├── ui/                  ← primitive components (Button, Input, Card)
│   └── features/            ← product, order, checkout components
├── lib/
│   ├── db.ts                ← Prisma client singleton
│   ├── flutterwave.ts       ← Flutterwave API wrapper
│   ├── auth.ts              ← NextAuth config
│   ├── utils.ts             ← shared helpers
│   └── schemas/             ← Zod validation schemas
├── prisma/
│   ├── schema.prisma
│   └── migrations/
├── tokens/
│   ├── colors.css           ← DO NOT touch. Design token source of truth.
│   └── typography.css       ← DO NOT touch. Design token source of truth.
└── types/
    └── index.ts             ← shared TypeScript types
```

---

## Data Models

These match the database schema exactly. Use these as the reference for all data operations.

### User
```
id              String    @id @default(cuid())
name            String   @db.VarChar(100)
email           String    @unique @db.VarChar(255)
businessName   String   @db.VarChar(200)
passwordHash   String   @db.VarChar(255)
createdAt      DateTime  @default(now())
products       Product[]
```

### Product
```
id          String    @id @default(cuid())
userId      String
name        String   @db.VarChar(100)
description String   @db.VarChar(1000)
price       Int                          ← stored in kobo (smallest unit)
imageUrl    String   @db.VarChar(500)
uniqueSlug  String   @unique @db.VarChar(200)
isActive    Boolean  @default(true)
createdAt   DateTime  @default(now())
user        User     @relation(..., onDelete: Cascade)
orders      Order[]

@@index([userId])
@@index([uniqueSlug])
@@index([isActive])
```

### Order
```
id                   String       @id @default(cuid())
productId            String
buyerEmail          String?     @db.VarChar(255)
amount               Int                              ← in kobo
status               OrderStatus                      ← pending | paid | failed
transactionRef       String       @unique @db.VarChar(100)
createdAt            DateTime     @default(now())
product              Product      @relation(..., onDelete: Cascade)
payment              Payment?

@@index([productId])
@@index([transactionRef])
@@index([status])
```

### Payment
```
id                String    @id @default(cuid())
orderId           String    @unique
gatewayReference String    @unique @db.VarChar(100)
status            String   @db.VarChar(50)
paidAt            DateTime?
order             Order    @relation(..., onDelete: Cascade)
```

---

## Key Business Rules

- Price is always stored and handled in **kobo** (Nigerian kobo). Convert to Naira only at the display layer (divide by 100).
- Every product gets a unique `uniqueSlug`. Public URL is `/p/[uniqueSlug]`.
- Payment flow: initialize with Flutterwave → buyer pays on hosted page → Flutterwave sends webhook → system verifies charge via API → order status updated.
- Duplicate transactions are blocked by checking `transactionRef` uniqueness before confirming.
- If a product is deleted, its public link must return a "Product not available" page, not a 404.
- Only the product owner can edit or delete their products.

---

## Environment Variables Required

```
DATABASE_URL
NEXTAUTH_SECRET
NEXTAUTH_URL
FLW_SECRET_KEY          ← Flutterwave secret key (server-side only)
FLW_PUBLIC_KEY          ← Flutterwave public key (safe for client)
FLW_SECRET_HASH         ← Webhook verification hash (set in Flutterwave dashboard)
RESEND_API_KEY
```

All secrets live in `.env.local`. Never hardcode them. Never log them. `FLW_SECRET_KEY` and `FLW_SECRET_HASH` must never appear in client-side code.

---

## User Flows (Reference)

**Seller:** Signup → Dashboard → Create Product → Copy Link → Share on WhatsApp

**Buyer:** Click link → View product page → Click "Pay Now" → Redirected to Flutterwave hosted page → Complete payment → See confirmation

**System:** Webhook received → Signature verified → Charge verified via API → Order updated to paid → Seller notified (dashboard + email)