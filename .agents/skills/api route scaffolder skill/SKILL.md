# API Route Scaffolder Skill
> How to create, structure, and implement Next.js App Router API route handlers in SellSnap.

---

## Before You Build

Load these files first:
- `code-style.md` — TypeScript patterns, error handling
- `security.md` — auth guards, input validation, ownership checks

---

## File Location Rules

| Route type | Path pattern |
|-----------|-------------|
| Resource collection | `app/api/[resource]/route.ts` |
| Single resource | `app/api/[resource]/[id]/route.ts` |
| Nested resource | `app/api/[resource]/[id]/[sub]/route.ts` |
| Webhooks | `app/api/webhooks/[provider]/route.ts` |
| Auth | `app/api/auth/[...nextauth]/route.ts` |

---

## Route Handler Checklist

Before marking a route complete, verify:

- [ ] Auth check at the top (for protected routes)
- [ ] Input validated with Zod schema
- [ ] Ownership verified (user can only access their own data)
- [ ] Consistent JSON error shape `{ error: string, code?: string }`
- [ ] Correct HTTP status codes used
- [ ] No sensitive fields returned (e.g. `passwordHash`)
- [ ] Prisma errors caught and handled
- [ ] Duplicate/idempotency handled where relevant (e.g. payments)

---

## HTTP Status Code Reference

| Code | Use case |
|------|---------|
| 200 | Successful GET or PUT |
| 201 | Successful POST (resource created) |
| 204 | Successful DELETE (no content) |
| 400 | Validation error — bad input |
| 401 | Not authenticated |
| 403 | Authenticated but not authorised |
| 404 | Resource not found (also use for 403 to avoid leaking existence) |
| 409 | Conflict (e.g. duplicate slug, duplicate transaction) |
| 422 | Business rule violation (not a validation error) |
| 500 | Unexpected server error |
| 502 | Upstream service (e.g. Flutterwave) returned an error |

---

## Full Route File Template

```ts
// app/api/[resource]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

// ─── Validation Schema ────────────────────────────────────────────────────────

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const CreateResourceSchema = z.object({
  name: z.string().min(1).max(100),
  // ... other fields
});

// ─── GET Handler ──────────────────────────────────────────────────────────────

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorised', code: 'AUTH_UNAUTHORIZED' }, { status: 401 });
  }

  try {
    const take = Math.min(Number(req.nextUrl.searchParams.get('take')) || 20, 100);
    const skip = Number(req.nextUrl.searchParams.get('skip')) || 0;
    const items = await prisma.resource.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: 'desc' },
      take,
      skip,
    });

    return NextResponse.json({ items, take, skip });
  } catch (err) {
    console.error('[GET /api/resource]', err);
    return NextResponse.json({ error: 'Internal server error', code: 'INTERNAL_ERROR' }, { status: 500 });
  }
}

// ─── POST Handler ─────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorised', code: 'AUTH_UNAUTHORIZED' }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: 'Invalid JSON body', code: 'INVALID_BODY' }, { status: 400 });
  }

  const parsed = CreateResourceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', code: 'VALIDATION_FAILED', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const item = await prisma.resource.create({
      data: {
        ...parsed.data,
        userId: session.user.id,
      },
    });

    return NextResponse.json({ item }, { status: 201 });
  } catch (err) {
    if (err.code === 'P2002') {
      return NextResponse.json({ error: 'Slug already exists', code: 'SLUG_DUPLICATE' }, { status: 409 });
    }
    console.error('[POST /api/resource]', err);
    return NextResponse.json({ error: 'Internal server error', code: 'INTERNAL_ERROR' }, { status: 500 });
  }
}
```

---

## Single Resource Route Template

```ts
// app/api/[resource]/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

type RouteParams = { params: Promise<{ id: string }> };

const UpdateResourceSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  // ... other fields
});

// ─── GET Single ───────────────────────────────────────────────────────────────

export async function GET(req: NextRequest, { params }: RouteParams) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorised', code: 'AUTH_UNAUTHORIZED' }, { status: 401 });
  }

  const item = await prisma.resource.findUnique({ where: { id } });

  if (!item || item.userId !== session.user.id) {
    return NextResponse.json({ error: 'Not found', code: 'RESOURCE_NOT_FOUND' }, { status: 404 });
  }

  return NextResponse.json({ item });
}

// ─── PATCH (Update) ────────────────────────────────────────────────────────────

export async function PATCH(req: NextRequest, { params }: RouteParams) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorised', code: 'AUTH_UNAUTHORIZED' }, { status: 401 });
  }

  const item = await prisma.resource.findUnique({ where: { id } });
  if (!item || item.userId !== session.user.id) {
    return NextResponse.json({ error: 'Not found', code: 'RESOURCE_NOT_FOUND' }, { status: 404 });
  }

  const body = await req.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: 'Invalid JSON body', code: 'INVALID_BODY' }, { status: 400 });
  }

  const parsed = UpdateResourceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Validation failed', code: 'VALIDATION_FAILED' }, { status: 400 });
  }

  const updated = await prisma.resource.update({
    where: { id },
    data: parsed.data,
  });

  return NextResponse.json({ item: updated });
}

// ─── DELETE ───────────────────────────────────────────────────────────────────

export async function DELETE(req: NextRequest, { params }: RouteParams) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorised', code: 'AUTH_UNAUTHORIZED' }, { status: 401 });
  }

  const item = await prisma.resource.findUnique({ where: { id } });

  if (!item || item.userId !== session.user.id) {
    return NextResponse.json({ error: 'Not found', code: 'RESOURCE_NOT_FOUND' }, { status: 404 });
  }

  await prisma.resource.delete({ where: { id } });

  return new NextResponse(null, { status: 204 });
}
```

---

## SellSnap-Specific Routes Reference

### Products API

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/products` | Required | List seller's products (paginated) |
| POST | `/api/products` | Required | Create product |
| GET | `/api/products/[id]` | Required | Get single product |
| PATCH | `/api/products/[id]` | Required | Update product |
| DELETE | `/api/products/[id]` | Required | Delete product |

### Orders API

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/orders` | None | Initiate payment (public) |
| GET | `/api/orders` | Required | List seller's orders |

### Webhooks

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/webhooks/flutterwave` | Signature | Receive payment events |

---

## Public Routes (No Auth)

Some routes are intentionally public. Document this explicitly:

```ts
// This route is intentionally public — it serves the buyer checkout flow.
// No session required. See security.md → Rate Limiting for upstash/ratelimit configuration.
export async function POST(req: NextRequest) {
  // ...
}
```

---

## Returning Prisma Results Safely

Always select only the fields you need. Never return the full Prisma model if it contains sensitive fields. Omit explicit return types in route handlers. Include return types in exported utility functions:

```ts
export async function buildWhereClause(filters: Filters): Promise<Prisma.ProductWhereInput> {
  // ...
}

const product = await prisma.product.findUnique({
  where: { slug },
  select: {
    id: true,
    name: true,
    description: true,
    price: true,
    imageUrl: true,
    slug: true,
    isActive: true,
    // Never select: userId, user.passwordHash
  },
});
```

---

## Utility Helpers

Consider extracting reusable patterns into utilities:

```ts
// lib/utils/validation.ts
export async function parseBody<T>(req: NextRequest, schema: z.ZodSchema<T>) {
  const body = await req.json().catch(() => null);
  if (!body) return { success: false, error: 'INVALID_BODY' };
  const parsed = schema.safeParse(body);
  if (!parsed.success) return { success: false, error: parsed.error.flatten() };
  return { success: true, data: parsed.data };
}
```
