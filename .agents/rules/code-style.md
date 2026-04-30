---
trigger: always_on
---

# Code Style
> TypeScript conventions, naming rules, and patterns for the SellSnap codebase.

---

## Language & Tooling

- **TypeScript** — strict mode enabled. No `any` types.
- **ESLint** — Next.js default config + custom rules.
- **Prettier** — single quotes, 2-space indent, trailing commas, 100-char line width.
- **Zod** — all input validation (API and forms).

---

## TypeScript Rules

### Strict Mode

`tsconfig.json` must include:

```json
{
  "compilerOptions": {
    "strict": true,
    "noUncheckedIndexedAccess": true
  }
}
```

### No `any`

```ts
// ❌ Bad
function process(data: any) {}

// ✅ Good
function process(data: unknown) {}
// or type it properly
function process(data: FlutterwaveWebhookPayload) {}
```

### Prefer `type` over `interface` for data shapes

```ts
// ✅ Preferred for data models
type Product = {
  id: string;
  name: string;
  price: number;
  slug: string;
};

// ✅ Use interface only for extensible contracts (e.g. component props with generics)
interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'ghost';
}
```

### Enums — use `const` objects

```ts
// ❌ Avoid TypeScript enums (they generate runtime code)
enum OrderStatus { PENDING, PAID, FAILED }

// ✅ Use const objects + union types
export const ORDER_STATUS = {
  PENDING: 'PENDING',
  PAID: 'PAID',
  FAILED: 'FAILED',
} as const;

export type OrderStatus = typeof ORDER_STATUS[keyof typeof ORDER_STATUS];
```

---

## Naming Conventions

| Element | Convention | Example |
|---------|-----------|---------|
| Files (components) | PascalCase | `ProductCard.tsx` |
| Files (utilities) | camelCase | `generateSlug.ts` |
| Files (API routes) | `route.ts` | `app/api/products/route.ts` |
| React components | PascalCase | `CheckoutButton` |
| Functions | camelCase | `generateUniqueSlug()` |
| Variables | camelCase | `transactionRef` |
| Constants | UPPER_SNAKE_CASE | `MAX_PRICE_NGN` |
| Types / type aliases | PascalCase | `OrderStatus` |
| Prisma models | PascalCase (auto) | `User`, `Product` |
| Environment variables | UPPER_SNAKE_CASE | `FLW_SECRET_KEY` |
| CSS classes | CSS Modules | `styles.card`, `styles.button` |

---

## File Structure Conventions

### React Component File

```tsx
// 1. Imports — React, then third-party, then internal
import { useState } from 'react';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import type { Product } from '@/types';

// 2. Types / Props
type Props = {
  product: Product;
  onShare: (url: string) => void;
};

// 3. Component
export function ProductLinkShare({ product, onShare }: Props) {
  // hooks first
  const [copied, setCopied] = useState(false);

  // handlers
  const handleCopy = async () => {
    await navigator.clipboard.writeText(`${window.location.origin}/p/${product.slug}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // render
  return (
    <div className="flex items-center gap-2">
      <span className="text-sm text-muted-foreground truncate">
        {`/p/${product.slug}`}
      </span>
      <Button size="sm" onClick={handleCopy}>
        {copied ? 'Copied!' : 'Copy Link'}
      </Button>
    </div>
  );
}
```

### API Route File

```ts
// app/api/products/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';

const CreateProductSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().min(1).max(1000),
  price: z.number().positive(),
  imageUrl: z.string().url(),
});

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  }

  const body = await req.json();
  const parsed = CreateProductSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  // ... business logic

  return NextResponse.json({ product }, { status: 201 });
}
```

---

## Error Handling

### API Routes

Always return structured JSON errors:

```ts
// ✅ Consistent error shape
// Error codes: PREFIX_SECTION_ACTION (e.g. PRODUCT_NOT_FOUND, ORDER_ALREADY_PAID, AUTH_UNAUTHORIZED)
return NextResponse.json(
  { error: 'Product not found', code: 'PRODUCT_NOT_FOUND' },
  { status: 404 }
);
```

### Client-Side

Use `try/catch` with user-friendly messages. Never expose raw error messages to users:

```ts
try {
  await initiatePayment(productId);
} catch (err) {
  toast.error('Payment could not be started. Please try again.');
  console.error('[initiatePayment]', err);
}
```

---

## Async Patterns

- Always `await` Prisma calls — never fire-and-forget in API routes.
- Omit explicit return types in API routes.
- Include return types in utility functions:
  ```ts
  export async function fetchProduct(id: string): Promise<Product | null> { ... }
  ```
- Use `Promise.all` for parallel independent async operations:

```ts
const [product, orderCount] = await Promise.all([
  prisma.product.findUnique({ where: { slug } }),
  prisma.order.count({ where: { productId: id } }),
]);
```

---

## Imports

- Use absolute imports with the `@/` alias (configured in `tsconfig.json`).
- Never use relative imports that go up more than one level (`../../`).
- Group imports: React → third-party → internal → types.
- Reuse Zod schemas across routes and components. Define once in `@/lib/schemas/product.ts`.

```ts
// ✅
import { prisma } from '@/lib/prisma';
import type { Product } from '@/types';
```

---

## Comments

- Write comments to explain **why**, not **what**.
- Use `null` for intentionally absent optional values (database nullable fields).
- Use `undefined` for TypeScript optional properties.
- Use `// TODO:` only in development branches — not in `main`.
- Use JSDoc for exported utility functions:

```ts
/**
 * Generates a URL-safe unique slug from a product name.
 * Appends a short random suffix to prevent collisions.
 */
export function generateSlug(name: string): string {
  // ...
}
```

---

## What to Avoid

- `var` — use `const` or `let`.
- Default exports for components — use named exports. Default exports are ONLY allowed for Next.js page configs.
- Nested ternaries — extract to a variable or use early returns.
- Inline styles — use Tailwind classes only.
- `console.log` in production paths — use structured logging or remove.
- Direct `fetch` in components — abstract into a service/lib function.
