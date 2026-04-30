# Flutterwave Integration Skill
> Complete guide for implementing Flutterwave payment flows in SellSnap.

---

## Overview

SellSnap uses **Flutterwave** as its sole payment gateway. All payment flows — initiation, redirect, webhook handling, and verification — must follow the patterns in this skill file.

**Never use Paystack, Stripe, or any other payment gateway in this project.**

---

## Environment Variables Required

```env
FLW_PUBLIC_KEY=FLWPUBK_TEST-xxxxxxxxxxxx
FLW_SECRET_KEY=FLWSECK_TEST-xxxxxxxxxxxx
FLW_SECRET_HASH=your_webhook_secret_hash
```

---

## Package

```bash
npm install flutterwave-node-v3
```

Or use the REST API directly (preferred for edge compatibility):

```ts
// lib/flutterwave.ts
export const FLW_BASE_URL = 'https://api.flutterwave.com/v3';

export const flwHeaders = {
  Authorization: `Bearer ${process.env.FLW_SECRET_KEY}`,
  'Content-Type': 'application/json',
};
```

---

## Payment Flow

```
Buyer clicks "Pay Now"
        │
        ▼
POST /api/orders
  → Create Order (status: PENDING)
  → Call Flutterwave /payments
  → Return { paymentLink }
        │
        ▼
Redirect buyer to Flutterwave hosted page
        │
        ▼
Buyer completes payment
        │
        ▼
Flutterwave sends webhook → POST /api/webhooks/flutterwave
        │
        ├── Verify signature
        ├── Verify transaction via API
        ├── Check for duplicate
        ├── Update Order status
        ├── Create Payment record
        └── Notify seller (email + dashboard)
```

---

## Step 1 — Initialise Payment

```ts
// app/api/orders/route.ts (POST handler)
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { FLW_BASE_URL, flwHeaders } from '@/lib/flutterwave';
import { generateTransactionRef } from '@/lib/utils';
import { z } from 'zod';

const InitPaymentSchema = z.object({
  productId: z.string().cuid(),
  buyerEmail: z.string().email(),
  buyerName: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: 'Invalid JSON body', code: 'INVALID_BODY' }, { status: 400 });
  }

  const parsed = InitPaymentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Validation failed', code: 'VALIDATION_FAILED' }, { status: 400 });
  }

  const { productId, buyerEmail, buyerName } = parsed.data;

  // See security.md → Rate Limiting for upstash/ratelimit on this endpoint
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  try {
    const product = await prisma.product.findUnique({ where: { id: productId } });
    if (!product || !product.isActive) {
      return NextResponse.json({ error: 'Product not available', code: 'PRODUCT_NOT_FOUND' }, { status: 404 });
    }

    const transactionRef = generateTransactionRef();

    // Create order in PENDING state (idempotency handled by unique transactionRef)
    const order = await prisma.order.create({
      data: {
        productId,
        buyerEmail,
        amount: product.price, // stored in kobo
        status: 'PENDING',
        transactionRef,
      },
    });

    // Flutterwave expects amount in kobo for NGN
    const flwPayload = {
      tx_ref: transactionRef,
      amount: product.price,
      currency: 'NGN',
      redirect_url: `${process.env.NEXTAUTH_URL}/checkout/callback`,
      customer: {
        email: buyerEmail,
        name: buyerName ?? 'Customer',
      },
      meta: {
        orderId: order.id,
        productId: product.id,
        productName: product.name,
      },
      customizations: {
        title: product.name,
        description: product.description,
        logo: product.imageUrl,
      },
    };

    const flwRes = await fetch(`${FLW_BASE_URL}/payments`, {
      method: 'POST',
      headers: flwHeaders,
      body: JSON.stringify(flwPayload),
      signal: controller.signal,
    });

    clearTimeout(timeout);

    const flwData = await flwRes.json();

    if (flwData.status !== 'success') {
      return NextResponse.json({ error: 'Could not initialise payment', code: 'PAYMENT_INIT_FAILED' }, { status: 502 });
    }

    return NextResponse.json({
      paymentLink: flwData.data.link,
      orderId: order.id,
    });
  } catch (err) {
    clearTimeout(timeout);
    if (err.name === 'AbortError') {
      return NextResponse.json({ error: 'Payment service timeout', code: 'TIMEOUT' }, { status: 408 });
    }
    console.error('[POST /api/orders]', err);
    return NextResponse.json({ error: 'Internal server error', code: 'INTERNAL_ERROR' }, { status: 500 });
  }
}
```

---

## Step 2 — Webhook Handler

See `skills/Flutterwave Integration Skill/resources/webhook-handler.ts` for the complete implementation.

### Webhook Registration

In your Flutterwave dashboard:
1. Go to **Settings → Webhooks**
2. Set URL to: `https://yourdomain.com/api/webhooks/flutterwave`
3. Set the **Secret Hash** — this must match `FLW_SECRET_HASH`

### Webhook Events to Handle

| Event | Action |
|-------|--------|
| `charge.completed` | Verify → mark order PAID |
| `charge.failed` | Mark order FAILED |

---

## Step 3 — Transaction Verification

Always re-verify with the Flutterwave API. Never trust the webhook payload alone.

```ts
async function verifyTransaction(transactionId: number, expectedAmount: number) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  const res = await fetch(`${FLW_BASE_URL}/transactions/${transactionId}/verify`, {
    headers: flwHeaders,
    signal: controller.signal,
  });

  clearTimeout(timeout);
  const data = await res.json();

  // Verify amount matches order (amount in kobo)
  if (data.data.amount !== expectedAmount) {
    return { valid: false, reason: 'AMOUNT_MISMATCH' };
  }

  return data;
}
```

**Accept the payment only when:**
- `data.status === 'success'`
- `data.data.status === 'successful'`
- `data.data.currency === 'NGN'`
- `data.data.amount === expectedAmount` (from order lookup)
- `data.data.tx_ref` matches the order's `transactionRef`

---

## Step 4 — Redirect Callback

After Flutterwave redirects back to your app:

```ts
// app/checkout/callback/page.tsx
// URL params: ?status=successful&tx_ref=SS-xxx&transaction_id=123456

export default async function CheckoutCallbackPage({
  searchParams,
}: {
  searchParams: Promise<{ status: string; tx_ref: string; transaction_id: string }>;
}) {
  const { status, tx_ref } = await searchParams;

  if (status === 'successful') {
    return <CheckoutSuccess txRef={tx_ref} />;
  }

  return <CheckoutFailed />;
}
```

> **Important:** The callback page is for UX only. Do not update order status here. The webhook is the source of truth.

---

## Utility Functions

```ts
// lib/utils.ts
export function generateTransactionRef(): string {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(2, 7).toUpperCase();
  return `SS-${timestamp}-${random}`;
}

export function formatPrice(kobo: number): string {
  return `₦${(kobo / 100).toLocaleString('en-NG')}`;
}
```

---

## Testing

Use Flutterwave test credentials and test cards:

| Card | Number | Expiry | CVV | OTP |
|------|--------|--------|-----|-----|
| Successful | 4187427415564246 | 09/32 | 828 | 12345 |
| Failed | 4187427415564246 | 09/32 | 828 | 99999 |

Test mode webhook URL: use [ngrok](https://ngrok.com) to expose local server:

```bash
ngrok http 3000
# Copy the HTTPS URL → paste in Flutterwave dashboard
```

---

## Error Reference

| Flutterwave Error | Meaning | Action |
|-------------------|---------|--------|
| `INSUFFICIENT_FUNDS` | Card declined | Show retry message |
| `INVALID_CARD` | Bad card details | Prompt re-entry |
| `DUPLICATE_TRANSACTION` | tx_ref reused | Block — log for investigation |
| `INVALID_CREDENTIALS` | Wrong API key | Check env vars |

---

## Common Prisma Error Codes

| Code | Meaning | Action |
|------|---------|--------|
| `P2002` | Unique constraint | Duplicate — already processed |
| `P2025` | Record not found | Order/Payment doesn't exist |
