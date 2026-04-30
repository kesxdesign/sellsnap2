# Design System Rules

SellSnap has its own visual language. It is built for Nigerian sellers on mobile phones, not for enterprise SaaS buyers on desktops. The design must feel fast, confident, and trustworthy, because buyers are handing over money to a stranger on WhatsApp and the interface is what earns that trust.

## Design Principles

**Speed first.** If a visual choice slows down the page, it loses. No loading spinners on the product page. No blocking fonts. No animations on the critical path.

**Mobile first.** Design for a 360px-wide screen and scale up. A buyer reading WhatsApp on a $100 Android phone is the default user, not a designer on a 27-inch monitor.

**Trust through clarity.** Clean typography, generous spacing, real product imagery, and obvious call-to-action buttons. Nothing clever that makes the buyer wonder if they are on a scam page.

**Calm over clever.** No shadows stacked on shadows. No gradients for their own sake. No dark patterns around the "Pay Now" button. The interface should feel like it was built by adults who respect the buyer's time.

## Color System

The palette is intentionally small. Adding new colors requires a conversation.

All color tokens are defined in `tokens/color-tokens.json` and generated to `tokens/tokens.css`. Use the CSS custom properties directly — never hardcode hex values.

### Light Theme (Default)

| Token | Value | Usage |
|-------|-------|-------|
| `--color-background` | `hsl(257, 100%, 99%)` | Default page background |
| `--color-on-background` | `hsl(222, 41%, 13%)` | Primary text, headlines |
| `--color-surface` | `hsl(257, 100%, 99%)` | Cards, elevated surfaces |
| `--color-on-surface` | `hsl(222, 41%, 13%)` | Text on surface |
| `--color-surface-variant` | `hsl(216, 91%, 91%)` | Alternative surface |
| `--color-on-surface-variant` | `hsl(213, 24%, 29%)` | Secondary text, labels |
| `--color-outline` | `hsl(215, 15%, 48%)` | Dividers, input borders |
| `--color-outline-variant` | `hsl(215, 40%, 80%)` | Subtle dividers |
| `--color-primary` | `hsl(221, 83%, 53%)` | Primary actions, brand accents |
| `--color-on-primary` | `hsl(0, 0%, 100%)` | Text on primary |
| `--color-primary-container` | `hsl(230, 100%, 93%)` | Primary surface variants |
| `--color-on-primary-container` | `hsl(218, 100%, 33%)` | Text on primary container |
| `--color-error` | `hsl(356, 76%, 41%)` | Errors, failed payments |
| `--color-on-error` | `hsl(0, 0%, 100%)` | Text on error |
| `--color-error-container` | `hsl(4, 100%, 92%)` | Error surface variants |
| `--color-on-error-container` | `hsl(352, 100%, 29%)` | Text on error container |

### Semantic Aliases (for convenience)

Use these aliases in component code for clearer intent:

```css
/* These map to the tokens above */
--color-brand: var(--color-primary);
--color-brand-hover: var(--color-primary-container);
--color-success: var(--color-error-container);
--color-warning: var(--color-outline-variant);
--color-danger: var(--color-error);
--color-ink: var(--color-on-background);
--color-ink-muted: var(--color-on-surface-variant);
--color-border: var(--color-outline);
```

### Dark Theme

Dark mode is supported via `[data-theme="dark"]` attribute. The token values are auto-generated in `tokens/tokens.css`. To use dark mode, set `data-theme="dark"` on the `html` or `body` element.

## Typography

One typeface: Inter, loaded as a variable font. Fall back to the system sans-serif stack so text is never blank while the font loads.

All typography tokens are defined in `tokens/design-tokens.tokens.json` and generated to `tokens/tokens.css` as custom properties.

### Token Mapping

Use these CSS custom properties directly in your `.module.css` files:

| CSS Variable | Font Size | Line Height | Weight | Usage |
|--------------|-----------|-------------|--------|-------|
| `--typo-display-large-font-size` | 57px | 64px | 400 | Hero text (use sparingly) |
| `--typo-display-medium-font-size` | 45px | 52px | 400 | Large display text |
| `--typo-display-small-font-size` | 36px | 44px | 400 | Display text |
| `--typo-headline-large-font-size` | 32px | 40px | 400 | Product name on product page, dashboard page titles |
| `--typo-headline-medium-font-size` | 28px | 36px | 400 | Section headings |
| `--typo-headline-small-font-size` | 24px | 32px | 400 | Card titles |
| `--typo-title-large-font-size` | 22px | 28px | 400 | Large titles |
| `--typo-title-medium-font-size` | 16px | 24px | 400 | Default body text |
| `--typo-title-small-font-size` | 14px | 20px | 400 | Secondary text, labels |
| `--typo-body-large-font-size` | 16px | 24px | 400 | Body text |
| `--typo-body-medium-font-size` | 14px | 20px | 400 | Small body text |
| `--typo-body-small-font-size` | 12px | 16px | 400 | Captions |
| `--typo-label-large-font-size` | 14px | 20px | 500 | Labels, buttons |
| `--typo-label-medium-font-size` | 12px | 16px | 500 | Small labels |
| `--typo-label-small-font-size` | 11px | 16px | 500 | Tags, metadata, timestamps |

### Usage Example

```css
/* components/features/product/ProductCard.module.css */
.name {
  font-size: var(--typo-headline-large-font-size);
  line-height: var(--typo-headline-large-line-height);
  font-weight: var(--typo-headline-large-font-weight);
  color: var(--color-on-background);
}

.price {
  font-size: var(--typo-title-large-font-size);
  font-weight: var(--typo-label-large-font-weight);
  color: var(--color-on-surface);
}
```

Do not use font sizes outside this scale. If a design asks for something between two sizes, pick the closer one. The scale exists so the app feels consistent.

## Spacing

Use the CSS `calc()` with `4px` base or define spacing variables. The project does not use Tailwind's spacing scale — use these recommended values based on 4px increments:

| Token | Value | Usage |
|-------|-------|-------|
| `--space-1` | `4px` | Minimal gaps |
| `--space-2` | `8px` | Small gaps, icon padding |
| `--space-3` | `12px` | Related item gaps |
| `--space-4` | `16px` | Default padding, page padding on mobile |
| `--space-6` | `24px` | Desktop padding |
| `--space-8` | `32px` | Section spacing |
| `--space-12` | `48px` | Large section spacing |

Add these to your component CSS as needed. Example:

```css
.card {
  padding: var(--space-4);
  gap: var(--space-3);
}

.page {
  padding: var(--space-4); /* mobile */
}

@media (min-width: 768px) {
  .page {
    padding: var(--space-6); /* desktop */
  }
}
```

Be generous with whitespace, especially on mobile. A cramped interface feels cheap. A spacious one feels considered.

Common patterns:
- Page padding on mobile: `padding: var(--space-4)` (16px)
- Page padding on desktop: `padding: var(--space-6)` (24px), max content width `max-width: 768px` for product pages, `max-width: 1024px` for dashboard
- Section spacing: `margin-top: var(--space-8)` (32px) to `margin-top: var(--space-12)` (48px)
- Card padding: `padding: var(--space-4)` on mobile, `padding: var(--space-6)` on desktop
- Gap between related items: `gap: var(--space-3)` (12px)
- Gap between unrelated sections: `gap: var(--space-8)` (32px) or more

## Components

Primitives live in `components/ui/`. Compose them, do not replicate them.

### Button

Three variants: `primary`, `secondary`, `ghost`. One destructive variant: `danger`. Three sizes: `sm`, `md`, `lg`. The default is `md`. The "Pay Now" button on the product page is always `primary` and `lg`.

```css
/* Primary button */
.primary {
  background-color: var(--color-primary);
  color: var(--color-on-primary);
  border: none;
}

.primary:hover {
  background-color: var(--color-primary-container);
  color: var(--color-on-primary-container);
}

/* Secondary button */
.secondary {
  background-color: var(--color-surface);
  color: var(--color-on-surface);
  border: 1px solid var(--color-outline);
}

/* Ghost button */
.ghost {
  background: transparent;
  color: var(--color-on-surface);
  border: none;
}

/* Danger button */
.danger {
  background-color: var(--color-error);
  color: var(--color-on-error);
  border: none;
}
```

Buttons are full-width on mobile when they are the primary action on a screen. A full-width "Pay Now" button is easier to tap than a centered small one.

### Input

Single input style. Label sits above the input, not inside it. Placeholder text is never a substitute for a label. Error messages appear below the input in `--color-error`, with a small icon. Focused state uses a `--color-primary` ring.

Inputs are at least 44px tall on mobile to meet touch target guidelines. Do not shrink them to save space.

```css
.input {
  height: 44px;
  padding: var(--space-3) var(--space-4);
  border: 1px solid var(--color-outline);
  border-radius: 8px;
  font-size: var(--typo-body-medium-font-size);
  color: var(--color-on-surface);
  background-color: var(--color-surface);
}

.input:focus {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
  border-color: var(--color-primary);
}

.input-error {
  border-color: var(--color-error);
}
```

### Card

Rounded corners (`border-radius: 12px`), subtle border (`border: 1px solid var(--color-outline)`), no drop shadow by default. Add `box-shadow: 0 1px 3px rgba(0,0,0,0.1)` only when a card needs to float above a busy background.

```css
.card {
  padding: var(--space-4);
  background-color: var(--color-surface);
  border: 1px solid var(--color-outline);
  border-radius: 12px;
}
```

### Badge

Used for order status. `pending` uses `--color-outline-variant`, `paid` uses `--color-error-container`, `failed` uses `--color-error`. Small, rounded-full, uppercase text at 10px-12px.

```css
.badge {
  display: inline-flex;
  padding: 4px 8px;
  border-radius: 999px;
  font-size: var(--typo-label-small-font-size);
  font-weight: var(--typo-label-small-font-weight);
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.badge-paid {
  background-color: var(--color-error-container);
  color: var(--color-on-error-container);
}

.badge-pending {
  background-color: var(--color-surface-variant);
  color: var(--color-on-surface-variant);
}

.badge-failed {
  background-color: var(--color-error);
  color: var(--color-on-error);
}
```

## Product Page Layout

This is the most important page. Follow the layout exactly:

1. Product image fills the top of the viewport, 1:1 aspect ratio on mobile, 4:3 or 1:1 on desktop depending on the image.
2. Seller's business name sits just below the image in `text-body-sm`, muted.
3. Product name in `text-display`.
4. Price in `text-h1`, bold, with currency symbol (`₦`) and comma grouping.
5. Description in `text-body`.
6. "Pay Now" button, full-width, `primary` variant, `lg` size, anchored to the bottom of the viewport on mobile via `sticky bottom-0`.

The total above-the-fold content on mobile should be: image, name, price, Pay Now button. Description sits below the fold but should be reachable with one scroll.

## Dashboard Layout

Left sidebar on desktop with Products, Orders, Settings. Collapses to a top bar on mobile. The main content area is a single column with `max-w-5xl`. Do not build multi-column dashboards; the data is simple and a single column is easier to scan.

## Iconography

Lucide React. One icon library, no mixing. Icons are 20px inside buttons, 24px in nav, 16px inline with text. Icons always have an accessible label via `aria-label` or visible text.

## Motion

Keep it minimal. Use Tailwind's built-in `transition` utilities for hover and focus states. Durations under 200ms. No page transitions, no elaborate enter animations. The "Pay Now" button should never have a delay between tap and action.

## Accessibility

Every interactive element is reachable by keyboard. Focus states are visible and use `--color-brand`. Color contrast meets WCAG AA against both light backgrounds.

Form inputs have associated labels. Error messages are linked to their inputs with `aria-describedby`. Buttons have text or an `aria-label`.

Images have `alt` text. Product images use the product name as alt text. Decorative images use `alt=""`.

## What Not to Do

- Do not add skeumorphic effects, glassmorphism, or neumorphism. They go out of style fast and cost performance.
- Do not use more than two font weights in a single screen (regular and bold is usually enough, plus semibold for headings).
- Do not center-align body text. Left-align everything except buttons and single-line headings.
- Do not build carousels on the product page. One product, one image, one price. Carousels hurt conversion.
- Do not stack multiple modals. If a flow needs two decisions, it needs two pages.
