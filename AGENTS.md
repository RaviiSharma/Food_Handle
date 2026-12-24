# G.VEG (food-center-mern) — Workspace Coding Standards

These standards apply to every change in this repository.

## 1. Visual Theme & UI
- **Palette:** Clean **white and lighter red** family.
  - Primary brand red (lighter modern coral-crimson tone): `--color-primary: #e5484d` (hover `#cf373c`, active `#b92c31`, deep accent text `#9f2328`).
  - Surfaces: crisp white `#ffffff`, soft blush page canvas `#fff8f8`, subtle rose tint `#fff1f1`.
  - Borders: `#f2dfdf` (hover `#e8cbcb`).
  - Neutrals: warm dark charcoal `#231c1c` for primary text, `#665858` for muted text (keep WCAG AA contrast >= 4.5:1 for text and >= 3:1 for focus indicators).
- **Modern styling:** Layered CSS (`@layer reset, base, theme, components, utilities;`), tiered `:root` design tokens, logical properties, `dvh` instead of `vh`, `100%`/`100dvw` instead of `100vw`, `aspect-ratio` for media stability, `:focus-visible` outlines, `@media (prefers-reduced-motion: reduce)`, and print-friendly layouts for invoices and QR sheets.
- **No inline style objects** for page/component layout; keep styles in CSS classes/design tokens.
- **Accessibility:** Semantic landmarks (`<header>`, `<nav>`, `<main>`, `<aside>`, `<footer>`), one `<h1>` per page, explicit `<label htmlFor>` + `id`, `aria-describedby` for hints, native `<dialog>` with `.showModal()` for modals/sheets, and touch targets >= 44px on coarse pointers.

## 2. Architecture & DRY
- **Frontend:** Next.js App Router + TypeScript with `next.config.ts`. Keep server/client boundaries explicit (`"use client"` only where needed).
- **Backend:** Express 5 + Mongoose 8 + TypeScript (`src/` compiled to `dist/`).
- **DRY principle:** Share constants (`CATEGORIES`, `ORDER_STATUSES`, `TABLE_NUMBER` limits, storage keys), types, API helpers, formatters, validators, and reusable UI components (e.g., `AuthShell`, `ConfirmDialog`, `StatusPicker`, `QuantityStepper`, `AlertBanner`, `EmptyState`, `InvoiceView`) instead of duplicating code.
- **Preserve user-facing flows:** Keep routes (`/`, `/menu`, `/order`, `/order-status`, `/admin/login`, `/admin/setup`, `/admin`, `/admin/orders`, `/admin/history`, `/admin/menu`, `/admin/qr`, `/admin/bill/[orderId]`, `/admin/invoice/[invoiceId]`) and API contracts compatible.

## 3. TypeScript Everywhere
- Always use TypeScript (`.ts` / `.tsx`) with `"strict": true` across both `frontend/` and `backend/`.
- Avoid `any`; use explicit interfaces/types, discriminated unions, and runtime narrowing for external input and caught errors.

## 4. Security & Production Best Practices
- **Next.js (`next.config.ts`):** `poweredByHeader: false`, `reactStrictMode: true`, security headers (`Content-Security-Policy`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`), and controlled remote image patterns.
- **Backend hardening:**
  - `helmet` + explicit CORS allowlist + `trust proxy` + strict JSON body limits.
  - Reject NoSQL operator keys (`$`-prefixed or containing `.`) on request payloads.
  - Validate & allowlist all inputs (never spread raw `req.body` into Mongoose calls).
  - Escape regex metacharacters before building Mongo `$regex` queries.
  - Enforce `JWT_SECRET` length >= 32, rate-limit auth/setup/order endpoints, and use dummy bcrypt comparison to prevent username enumeration.
  - Recompute order totals and invoice amounts strictly on the server from DB prices; claim orders atomically before invoicing; lock billed orders and paid invoices.
  - Neutralize spreadsheet formula injection (`=`, `+`, `-`, `@`, `\t`, `\r`) when exporting Excel files.
  - Validate image URLs to `http:` / `https:` or safe raster data URLs (`jpeg`, `png`, `webp`, `gif` — never `svg+xml`).
  - SSR-safe storage helpers (`typeof window !== "undefined"`).
  - Parse first valid origin from comma-separated `CLIENT_URL` for QR code generation.

## 5. Known Consistency Rules
- Allowed menu categories include `"Snacks"` (plural, never `"Snack"`) and `"Pizza & Burger"` everywhere (`SeedMenu.ts`, backend validation, admin dropdown).
- Active admin model is `Admin` (`backend/src/models/Admin.ts`, collection `admins`, `username`-based). Do not reintroduce unused email-based `User` model.
- Use `router.replace("/admin/login")` in `AdminMenuView` (and everywhere in admin views) on 401/403.

## 6. Testing (Vitest)
- Maintain Vitest unit, component, and edge-case tests in both `frontend/` and `backend/`.
- Always cover happy paths, validation errors, boundary values, empty/loading/error states, auth expiry (401/403), XSS/injection/security edge cases, and concurrency/double-submit guards.
- Before finishing code changes, run `npm run typecheck`, `npm test`, and `npm run build` in affected packages.
