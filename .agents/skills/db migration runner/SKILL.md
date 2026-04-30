# DB Migration Runner Skill
> How to write, run, and manage Prisma database migrations in SellSnap.

---

## Overview

SellSnap uses **Prisma ORM** with PostgreSQL. All schema changes go through Prisma's migration system. Never modify the database directly — always go through a migration.

---

## Setup

```bash
# Install Prisma
npm install prisma @prisma/client

# Initialise (first time only)
npx prisma init
```

Prisma schema lives at `prisma/schema.prisma`. The `DATABASE_URL` in `.env.local` must be set before running any migration commands.

---

## Prisma Client Singleton

Always use a single Prisma client instance:

```ts
// lib/prisma.ts
import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;
```

---

## Schema Reference

Full schema for SellSnap (`prisma/schema.prisma`):

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model User {
  id           String    @id @default(cuid())
  name         String    @db.VarChar(100)
  email        String    @unique @db.VarChar(255)
  businessName String    @db.VarChar(200)
  passwordHash String    @db.VarChar(255)
  createdAt    DateTime  @default(now())
  products     Product[]

  @@map("users")
}

model Product {
  id          String   @id @default(cuid())
  userId      String
  name        String   @db.VarChar(100)
  description String   @db.VarChar(1000)
  price       Int                          // stored in kobo (Naira × 100)
  imageUrl    String  @db.VarChar(500)
  uniqueSlug  String  @unique @db.VarChar(200)
  isActive    Boolean @default(true)
  createdAt   DateTime @default(now())
  user        User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  orders      Order[]

  @@index([userId])
  @@index([uniqueSlug])
  @@index([isActive])
  @@map("products")
}

model Order {
  id             String      @id @default(cuid())
  productId      String
  buyerEmail     String?    @db.VarChar(255)
  amount         Int                          // stored in kobo (Naira × 100)
  status         OrderStatus @default(PENDING)
  transactionRef String      @unique @db.VarChar(100)
  createdAt      DateTime    @default(now())
  product        Product     @relation(fields: [productId], references: [id], onDelete: Cascade)
  payment        Payment?

  @@index([productId])
  @@index([transactionRef])
  @@index([status])
  @@map("orders")
}

model Payment {
  id               String    @id @default(cuid())
  orderId          String    @unique
  gatewayReference String    @unique @db.VarChar(100)
  status           String    @db.VarChar(50)
  paidAt           DateTime?
  order            Order     @relation(fields: [orderId], references: [id])

  @@map("payments")
}

enum OrderStatus {
  PENDING
  PAID
  FAILED
}
```

---

## Migration Commands

### Create a new migration

After editing `schema.prisma`, run:

```bash
npx prisma migrate dev --name describe_what_changed
```

Examples of good migration names:
- `add_users_table`
- `add_product_is_active_flag`
- `add_payment_table`
- `add_order_indexes`

This command:
1. Generates SQL in `prisma/migrations/[timestamp]_[name]/migration.sql`
2. Applies it to the development database
3. Regenerates the Prisma Client

### Apply migrations in production

```bash
npx prisma migrate deploy
```

Never run `prisma migrate dev` in production.

### Reset development database

```bash
npx prisma migrate reset
```

> **Warning:** This drops all data. Development only.

### Regenerate Prisma Client (without migrating)

```bash
npx prisma generate
```

Run this after pulling schema changes from git without running a migration.

### Open Prisma Studio (DB browser)

```bash
npx prisma studio
```

---

## Migration Workflow

1. **Edit** `prisma/schema.prisma`
2. **Run** `npx prisma migrate dev --name your_migration_name`
3. **Verify** the generated SQL in `prisma/migrations/`
4. **Test** the change locally
5. **Commit** both `schema.prisma` and the new `migrations/` folder

---

## Adding a New Field

```prisma
// Before
model Product {
  id   String @id @default(cuid())
  name String
}

// After — adding a new optional field
model Product {
  id        String  @id @default(cuid())
  name      String
  inventory Int?    // nullable so existing rows aren't broken
}
```

Then run:

```bash
npx prisma migrate dev --name add_product_inventory
```

---

## Adding an Index

Add indexes for any field used in `WHERE`, `ORDER BY`, or relations:

```prisma
model Product {
  // ...
  @@index([userId])
  @@index([slug])
}
```

---

## Seeding (Development Only)

```ts
// prisma/seed.ts
import { prisma } from '../lib/prisma';
import bcrypt from 'bcryptjs';

async function main() {
  const seller = await prisma.user.upsert({
    where: { email: 'demo@sellsnap.app' },
    update: {},
    create: {
      name: 'Demo Seller',
      email: 'demo@sellsnap.app',
      businessName: 'Demo Store',
      passwordHash: await bcrypt.hash('password123', 12),
    },
  });

  await prisma.product.upsert({
    where: { uniqueSlug: 'demo-product' },
    update: {},
    create: {
      userId: seller.id,
      name: 'Demo Product',
      description: 'A sample product for testing.',
      price: 500000, // N5,000 Naira (in kobo)
      imageUrl: 'https://placehold.co/400x400',
      uniqueSlug: 'demo-product',
    },
  });

  console.log('Seed complete');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
```

Add to `package.json`:

```json
{
  "prisma": {
    "seed": "ts-node --compiler-options {\"module\":\"CommonJS\"} prisma/seed.ts"
  }
}
```

Run seed:

```bash
npx prisma db seed
```

---

## Common Errors

| Error | Cause | Fix |
|-------|-------|-----|
| `P1000` | DB auth failed | Check `DATABASE_URL` credentials |
| `P1001` | Can't reach DB | Check DB host/port, network access |
| `P2002` | Unique constraint violation | Check for duplicate slug or email |
| `P2025` | Record not found | Use `findFirst` + null check before updating |
| Migration drift | Schema and DB out of sync | Run `prisma migrate resolve` or reset dev DB |
