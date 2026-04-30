---
trigger: always_on
---

# Security
> Authentication, input validation, payment security, and data protection rules for SellSnap.

---

## Core Security Principles

1. **Never trust the client** — validate all inputs server-side.
2. **Least privilege** — API routes only return data the authenticated user owns.
3. **Secrets stay secret** — no API keys in source code, ever.
4. **Verify before acting** — always verify Flutterwave transactions server-side before updating order status.
5. **Fail safely** — on error, deny access and log; never default to open.

---

## Authentication

SellSnap uses **NextAuth.js** with Credentials provider (email + password).

### Password Requirements

- Minimum 8 characters, at least 1 uppercase, 1 lowercase, 1 number.
- Validate with Zod before hashing:

```ts
const passwordSchema = z
  .string()
  .min(8)
  .regex(/[A-Z]/)
  .regex(/[a-z]/)
  .regex(/[0-9]/);
```

### Session Strategy

```ts
// lib/auth.ts
export const authOptions: NextAuthOptions = {
  session: { strategy: 'jwt' },
  providers: [
    CredentialsProvider({
      async authorize(credentials: unknown) {
        const parsed = credentialsSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const user = await prisma.user.findUnique({
          where: { email: parsed.data.email },
        });
        if (!user) return null;

        const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
        if (!valid) return null;

        return { id: user.id, email: user.email, name: user.name };
      },
    }),
  ],
};
```

### Password Hashing

- Use **bcrypt** with a cost factor of **12**.
- Never store plain-text passwords.
- Never log passwords anywhere.

```ts
import bcrypt from 'bcryptjs';

const passwordHash = await bcrypt.hash(password, 12);
```

- Track failed login attempts per email.
- Lock account after 5 failed attempts for 15 minutes.
- Use `@upstash/ratelimit` for tracking.

### Middleware Guard

Protect all dashboard routes via Next.js middleware:

```ts
// middleware.ts
export { default } from 'next-auth/middleware';

export const config = {
  matcher: ['/dashboard/:path*', '/api/products/:path*', '/api/orders/:path*'],
};
```

---

## Input Validation

All inputs — API and forms — must be validated with **Zod**.

### CSRF Protection

Next.js 14+ App Router handles CSRF automatically for server actions and route handlers. No additional CSRF tokens needed for these routes.

### API Route Validation Pattern

```ts
import { z } from 'zod';

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const schema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  price: z.number().positive('Price must be greater than 0').max(10_000_000),
  description: z.string().min(1).max(1000),
  imageUrl: z.string().url(),
});

const result = schema.safeParse(await req.json());
if (!result.success) {
  return NextResponse.json({ error: result.error.flatten() }, { status: 400 });
}
```

### Validated Fields

| Field | Rule |
|-------|------|
| `email` | Valid email format |
| `price` | Positive number, max 10,000,000 NGN |
| `name` | 1–100 characters, stripped of HTML |
| `description` | 1–1000 characters |
| `slug` | Alphanumeric + hyphens, auto-generated (not user-supplied) |
| `imageUrl` | Valid URL, Cloudinary domain only |
| `transactionRef` | Alphanumeric, validated against Flutterwave API |

---

## Flutterwave Webhook Security

> **Critical:** Never update order status without verifying the webhook signature and re-verifying the transaction with the Flutterwave API.

### Step 1 — Verify Webhook Signature

```ts
import crypto from 'crypto';

function verifyFlutterwaveSignature(
  payload: string,
  signature: string,
  secret: string
): boolean {
  const hash = crypto
    .createHmac('sha256', secret)
    .update(payload)
    .digest('hex');
  return hash === signature;
}
```

### Step 2 — Re-verify Transaction with Flutterwave API

Do not trust the webhook payload alone. Always call the Flutterwave verification endpoint:

```ts
const verifyUrl = `https://api.flutterwave.com/v3/transactions/${transactionId}/verify`;
const response = await fetch(verifyUrl, {
  headers: { Authorization: `Bearer ${process.env.FLW_SECRET_KEY}` },
});
const data = await response.json();

if (data.status !== 'success' || data.data.status !== 'successful') {
  // Reject — do not update order
}
```

### Step 3 — Handle Idempotency

```ts
try {
  await prisma.payment.create({ data: { ... } });
} catch (e) {
  if (e.code === 'P2002') return NextResponse.json({ message: 'Already processed' }, { status: 200 });
  throw e;
}
```

### Step 4 — Set Timeout

```ts
// Set reasonable timeout for verification calls (10s)
// Return 408 on timeout — do not retry automatically
const controller = new AbortController();
const timeout = setTimeout(() => controller.abort(), 10000);
```

See `skills/flutterwave-integration/SKILL.md` for the complete webhook handler.

---

## Ownership Checks

Every API route that returns or mutates user data must verify ownership using Prisma transactions for atomicity:

```ts
const product = await prisma.$transaction(async (tx) => {
  const p = await tx.product.findUnique({ where: { id } });
  if (!p || p.userId !== session.user.id) {
    throw new Error('NOT_FOUND');
  }
  return p;
});

---

## Sensitive Data

### Environment Variables

- All secrets live in `.env.local` (gitignored).
- `.env.example` lists variable names with no values — keep it updated.
- Never hardcode any key, secret, or credential in source files.

### Data Returned to Client

- Never return `passwordHash` from any API route.
- Never return other users' data.
- Stripe/payment references are OK to return to order owners; do not expose to other parties.

### Logging

- Never log full webhook payloads in production.
- Never log `Authorization` headers or secret keys.
- Sanitise log output — mask emails partially if logged.

---

## CORS & Headers

Apply security headers in `next.config.js`:

```js
const securityHeaders = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Content-Security-Policy', value: "default-src 'self'; img-src 'self' https://res.cloudinary.com;" },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];
```

Webhook endpoint (`/api/webhooks/flutterwave`) must only accept POST requests. Reject all others with 405.

---

## Rate Limiting

Apply rate limiting to sensitive endpoints:

| Endpoint | Limit |
|----------|-------|
| `POST /api/auth/signin` | 10 req/min per IP |
| `POST /api/orders` | 5 req/min per IP |
| `POST /api/webhooks/flutterwave` | Flutterwave IPs only (allowlist) |

Use `upstash/ratelimit` or Vercel's edge middleware for enforcement.

---

## SQL Injection

Not applicable — all database access is through **Prisma ORM**. Raw SQL is prohibited. If raw SQL is ever needed, use Prisma's `$queryRaw` with parameterised queries only:

```ts
// ✅ Safe
await prisma.$queryRaw`SELECT * FROM products WHERE slug = ${slug}`;

// ❌ Never
await prisma.$queryRawUnsafe(`SELECT * FROM products WHERE slug = '${slug}'`);
```

---

## Dependency Security

- Run `npm audit` before every release.
- Use **Dependabot** or **Snyk** for automated vulnerability alerts.
- Add to CI pipeline: `npm audit --audit-level=high`.
- Keep `next`, `prisma`, `next-auth`, and `bcryptjs` up to date.
- Pin major versions in `package.json`.
