# Component Builder Skill
> How to correctly scaffold, structure, and implement UI components in SellSnap.

---

## Before You Build

Load these files first:
- `design-system.md` — colour tokens, typography, spacing rules
- `code-style.md` — naming conventions, TypeScript patterns

---

## Component Categories

| Category | Path | Description |
|----------|------|-------------|
| UI Primitives | `components/ui/` | shadcn/ui base components only |
| Product | `components/features/product/` | Product cards, forms, link sharing |
| Order | `components/features/order/` | Order tables, status badges |
| Checkout | `components/features/checkout/` | Pay button, confirmation screens |
| Layout | `components/features/layout/` | Nav, sidebar, topbar |

Never create components in `app/` — only pages and layouts live there.

---

## Component Checklist

Before marking a component complete, verify:

- [ ] Named export (not default export)
- [ ] Props typed with a `type Props = {}` definition
- [ ] Mobile-first layout (works at 360px)
- [ ] No hardcoded colours — uses CSS custom properties from design tokens only
- [ ] Accessible: `aria-label`, `alt`, keyboard-operable
- [ ] `type="button"` on icon buttons to prevent form submission
- [ ] Loading and empty states handled
- [ ] Error state handled if the component can fail
- [ ] `aria-busy` set during loading operations
- [ ] `data-testid` attributes for automated testing
- [ ] Styles in a `.module.css` file using `composeStyles()`
- [ ] Price values in kobo converted to Naira for display: `price / 100`

---

## Styling: CSS Modules

This project uses **CSS Modules** with **CSS custom properties** (design tokens). No Tailwind.

### How styles work

1. Each component has a companion `.module.css` file
2. Use design token variables for colours, spacing, typography
3. Use `composeStyles()` from `@/lib/utils` to merge class names

```tsx
import { composeStyles } from '@/lib/utils';

// Usage
<div className={composeStyles(styles.card, className)}>
```

### Design tokens available

```css
/* Colours */
--color-bg
--color-surface
--color-ink
--color-ink-muted
--color-ink-subtle
--color-border
--color-brand
--color-brand-hover
--color-success
--color-warning
--color-danger

/* Spacing (4px increments) */
--space-1  /* 4px */
--space-2  /* 8px */
--space-3  /* 12px */
--space-4  /* 16px */
--space-6  /* 24px */
--space-8  /* 32px */
--space-12 /* 48px */
```

### Template

```tsx
// components/features/product/ProductCard.tsx
'use client';

import { Copy, ExternalLink } from 'lucide-react';
import type { Product } from '@/types';
import styles from './ProductCard.module.css';

type Props = {
  product: Product;
  onCopyLink: (slug: string) => void;
};

export function ProductCard({ product, onCopyLink }: Props) {
  return (
    <article data-testid="product-card" className={styles.card}>
      <img
        src={product.imageUrl}
        alt={product.name}
        className={styles.image}
      />
      <div className={styles.content}>
        <p className={styles.name}>{product.name}</p>
        <p className={styles.price}>
          ₦{Number(product.price / 100).toLocaleString('en-NG')}
        </p>
      </div>
      <div className={styles.actions}>
        <button
          type="button"
          data-testid="copy-button"
          className={styles.iconButton}
          onClick={() => onCopyLink(product.uniqueSlug)}
          aria-label="Copy product link"
        >
          <Copy className={styles.icon} />
        </button>
        <a
          href={`/p/${product.uniqueSlug}`}
          target="_blank"
          rel="noopener noreferrer"
          className={styles.iconButton}
          aria-label="View product page"
        >
          <ExternalLink className={styles.icon} />
        </a>
      </div>
    </article>
  );
}
```

```css
/* components/features/product/ProductCard.module.css */

.card {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-4);
  background-color: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 12px;
}

.image {
  width: 64px;
  height: 64px;
  border-radius: 8px;
  object-fit: cover;
  flex-shrink: 0;
}

.content {
  flex: 1;
  min-width: 0;
}

.name {
  font-size: 16px;
  font-weight: 500;
  color: var(--color-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.price {
  font-size: 14px;
  color: var(--color-ink-muted);
}

.actions {
  display: flex;
  gap: var(--space-2);
}

.iconButton {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  background: transparent;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  color: var(--color-ink-muted);
  transition: background-color 150ms ease, color 150ms ease;
}

.iconButton:hover {
  background-color: var(--color-border);
  color: var(--color-ink);
}

.iconButton:focus-visible {
  outline: 2px solid var(--color-brand);
  outline-offset: 2px;
}

.icon {
  width: 16px;
  height: 16px;
}
```

---

## Common Components Reference

### OrderStatusBadge

```tsx
// components/features/order/OrderStatusBadge.tsx
import type { OrderStatus } from '@/types';
import styles from './OrderStatusBadge.module.css';

type Props = { status: OrderStatus };

const classMap: Record<OrderStatus, string> = {
  PAID: styles.paid,
  PENDING: styles.pending,
  FAILED: styles.failed,
};

const labelMap: Record<OrderStatus, string> = {
  PAID: 'Paid',
  PENDING: 'Pending',
  FAILED: 'Failed',
};

export function OrderStatusBadge({ status }: Props) {
  return (
    <span className={`${styles.badge} ${classMap[status]}`}>
      {labelMap[status]}
    </span>
  );
}
```

```css
/* components/features/order/OrderStatusBadge.module.css */

.badge {
  display: inline-flex;
  align-items: center;
  padding: 4px 8px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.paid {
  background-color: var(--color-success);
  color: white;
}

.pending {
  background-color: var(--color-warning);
  color: white;
}

.failed {
  background-color: var(--color-danger);
  color: white;
}
```

### CheckoutButton

```tsx
// components/features/checkout/CheckoutButton.tsx
'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import type { Product } from '@/types';
import styles from './CheckoutButton.module.css';

type Props = {
  product: Product;
  onPaymentInitiated: (paymentLink: string) => void;
};

export function CheckoutButton({ product, onPaymentInitiated }: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handlePay = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId: product.id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Payment failed');
      onPaymentInitiated(data.paymentLink);
    } catch (err) {
      setError('Payment could not be started. Please try again.');
      setLoading(false);
    }
  };

  return (
    <div className={styles.container}>
      <Button
        variant="primary"
        size="lg"
        onClick={handlePay}
        disabled={loading}
        aria-busy={loading}
        aria-label={loading ? 'Processing payment' : `Pay ₦${Number(product.price / 100).toLocaleString('en-NG')}`}
        className={styles.button}
      >
        {loading ? (
          <>
            <span className={styles.spinner} aria-hidden="true" />
            Redirecting...
          </>
        ) : (
          `Pay Now — ₦${Number(product.price / 100).toLocaleString('en-NG')}`
        )}
      </Button>
      {error && <p className={styles.error}>{error}</p>}
    </div>
  );
}
```

```css
/* components/features/checkout/CheckoutButton.module.css */

.container {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.button {
  width: 100%;
  background-color: var(--color-brand);
  color: white;
  font-weight: 600;
  border-radius: 12px;
}

.button:hover:not(:disabled) {
  background-color: var(--color-brand-hover);
}

.error {
  font-size: 14px;
  color: var(--color-danger);
  text-align: center;
}

.spinner {
  display: inline-block;
  width: 16px;
  height: 16px;
  border: 2px solid rgba(255, 255, 255, 0.3);
  border-top-color: white;
  border-radius: 50%;
  animation: spin 600ms linear infinite;
  margin-right: var(--space-2);
}

@keyframes spin {
  to { transform: rotate(360deg); }
}
```

---

## Server Components vs Client Components

| Component type | Directive | Use when |
|---------------|-----------|---------|
| Data display | None (Server) | Fetching and rendering static data |
| Interactive | `'use client'` | Uses `useState`, `useEffect`, event handlers |
| Forms | `'use client'` | Any user input |
| Buttons with logic | `'use client'` | `onClick` handlers |

Default to **Server Components**. Add `'use client'` only when necessary.

### Performance Optimization

Use `React.memo` for list items that receive stable props to prevent unnecessary re-renders:

```tsx
import { memo } from 'react';

export const ProductCard = memo(function ProductCard({ product, onCopyLink }: Props) {
  // ...
});
```

### Suspense Boundaries

Wrap server components with Suspense for streaming behavior:

```tsx
import { Suspense } from 'react';

<Suspense fallback={<ProductListSkeleton />}>
  <ProductList />
</Suspense>
```

---

## File Template

```tsx
// components/[category]/ComponentName.tsx

import { useState } from 'react';
// Third-party imports
// Internal imports
import type { SomeType } from '@/types';
import styles from './ComponentName.module.css';

// ─── Types ────────────────────────────────────────────────────────────────────

type Props = {
  // required props first
  id: string;
  label: string;
  // optional props last, with defaults documented
  variant?: 'primary' | 'secondary';
  onAction?: (id: string) => void;
};

// ─── Component ────────────────────────────────────────────────────────────────

export function ComponentName({ id, label, variant = 'primary', onAction }: Props) {
  // 1. Hooks
  const [state, setState] = useState(false);

  // 2. Derived values
  const displayLabel = label.trim();

  // 3. Handlers
  const handleAction = () => {
    onAction?.(id);
  };

  // 4. Early returns (loading, empty, error)
  if (!displayLabel) return null;

  // 5. Render
  return (
    <div className={styles.wrapper}>
      {/* JSX */}
    </div>
  );
}
```

```css
/* components/[category]/ComponentName.module.css */

.wrapper {
  display: block;
}
```

---

## What Not to Do

- Do not use Tailwind classes (`bg-blue-500`, `p-4`, `flex`, etc.)
- Do not use inline `style={{ }}` props — use the module CSS file
- Do not hardcode hex colours — always use `--color-*` tokens
- Do not put styles in `app/` — only in `components/`
- Do not use shadows, gradients, or glassmorphism — keep it flat and clean