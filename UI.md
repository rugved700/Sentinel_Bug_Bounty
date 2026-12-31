# Project Sentinel — Complete UI & Design System Specification (`UI.md`)

> **Purpose:** Complete, exact reference of the current **Project Sentinel** frontend (`apps/web` + `packages/ui`) as of **Day 6 Complete & Pre-Day-7 Redesign**. Give this file directly to any AI designer or frontend engineer so they can redesign, polish, or extend the UI without breaking API contracts, security invariants, accessibility rules, or E2E smoke tests.

---

## 1. Product Identity & Non-Negotiable UI Guardrails

### What Project Sentinel Is
A commercial, multi-tenant B2B SaaS platform for managing **authorized** bug bounty and vulnerability disclosure programs (VDPs), built around four distinct portals:
- **Public Site** (`/`, `/auth`)
- **Researcher Portal** (`/researcher/*`)
- **Organization Portal** (`/organization/*`)
- **Platform Operations (Admin) Portal** (`/admin/*`)

### What Project Sentinel Is NOT (Never imply in UI copy or graphics)
- **NOT** an automated vulnerability scanner, asset discovery engine, or exploitation tool.
- **NOT** an exploit marketplace, fund-custody platform, or payment/crypto processor.
- **NOT** blanket permission to test arbitrary systems — authorization comes strictly from each program's published, acknowledged scope and rules.

### Security & Contract Rules Any AI Redesign MUST Preserve
1. **HttpOnly session cookies + CSRF:** Never store session tokens or passwords in `localStorage`/`sessionStorage`. All API requests must go through [api-client.ts](file:///e:/Internship/Sentinel_Bug_Bounty/apps/web/src/lib/api-client.ts) with `credentials: 'include'`, preferring the live `sentinel_csrf` cookie over cached tokens, and sending `x-csrf-token` on all write requests (`POST`/`PUT`/`PATCH`/`DELETE`).
2. **Never trust browser tenant IDs:** Organization context is scoped exclusively via the route parameter `:organizationId` sent to the API.
3. **Clear cross-org and logout state:** Switching `selectedOrgId` or logging out (`!user?.id`) must immediately clear all cached profile/org/program/asset/member/audit/admin arrays and banner messages so stale tenant data never flashes.
4. **Public vs. private researcher separation:** Never mix or display `legalName`, `countryCode`, `payoutContactEmail`, or `taxResidenceNote` on `/researcher/public-preview`.
5. **Privileged action reason (`X-Admin-Reason`):** Every `/admin/*` queue fetch and mutation requires `platform_operations`, verified TOTP MFA in the current session, and an `X-Admin-Reason` header (`8–500` characters).
6. **Gated demo helper:** The `Load demo token` button on `/auth` must only render when `process.env.NEXT_PUBLIC_DEV_OUTBOX_ENABLED === 'true'` (API also fails closed with `404` in production).
7. **XSS & CSP safety:** Never use `dangerouslySetInnerHTML`, `innerHTML`, or `eval`. Must remain compatible with Next.js CSP headers:
   `frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'`.
8. **Accessibility (WCAG 2.2 AA):**
   - Never rely on **color alone** to communicate status, active tab, or active nav item (use symbols/icons + border underlines/left bars).
   - Keep the skip-to-main-content link, semantic landmarks (`<header>`, `<nav>`, `<main>`, `<aside>`), `aria-current="page"`, `aria-labelledby`, `role="alert"` / `role="status"`, and `sr-only` disambiguating text on row actions where helpful.
   - Use **native HTML `<dialog>`** opened with `showModal()` for modal confirmations (`ConfirmDialog`), with `autoFocus` on Cancel for destructive actions (`danger`/`warning`), and **no** manual `role="dialog"` / `aria-modal`.
   - Maintain minimum touch target height (`>= 42px` on form controls/default buttons, `>= 34px` on dense table action buttons) and `>= 16px` input font size (`font-size: max(1rem, 1em)`) to prevent mobile zoom.
9. **E2E Smoke Assertions (`tests/e2e/smoke.spec.ts`):** Do **not** rename or remove these exact headings/link labels without updating the Playwright smoke spec:
   - `/` → `<h1>` `"Project Sentinel"`, text containing `"not an automated scanner"`, links `"Open Account & MFA"`, `"Open Researcher Portal"`, `"Open Organization Portal"`, `"Open Platform Admin Portal"`
   - Top nav links: `"Home"`, `"Account & MFA"`, `"Researcher Portal"`, `"Organization Portal"`, `"Platform Admin"`
   - `/auth` → `<h1>` `"Account & MFA"`
   - `/researcher` → `<h1>` `"Researcher Portal"`, sidebar link `"Private Identity"`
   - `/researcher/private-details` → `<h1>` `"Private Identity Details"`
   - `/organization` → `<h1>` `"Organization Portal"`, sidebar link `"Programs & Assets"`
   - `/organization/programs` → `<h1>` `"Programs & Assets"`
   - `/admin` → `<h1>` `"Platform Operations Portal"`, sidebar link `"Platform Audit"`
   - `/admin/audit` → `<h1>` `"Platform Audit Events"`
10. **No new npm packages without owner approval** (`CLAUDE.md` §1 Rule 3).

---

## 2. Frontend Tech Stack, Performance Config & File Structure

### Stack & Versions
- **Framework:** Next.js `15.5.31` (App Router, static prerendered client-interactive routes)
- **UI Library:** React `19` + React DOM `19`
- **Styling:** Tailwind CSS `3.4.17`, PostCSS `8.5.35`, Autoprefixer `10.4.20`
- **Design-System Utilities (`packages/ui`):** `clsx`, `tailwind-merge`, `class-variance-authority` (`cva`), `lucide-react` (`1.97.0`)
- **Language:** TypeScript `5.7.3` (strict mode)
- **Security Audit Status:** `0` vulnerabilities (`pnpm audit`)

### Bundler & Performance Settings (Critical — Do Not Regress)
- `packages/ui/package.json`:
  - `"sideEffects": false`
  - `"exports": { ".": { "types": "./dist/index.d.ts", "import": "./src/index.tsx", "default": "./dist/index.js" } }`
  - *Why:* Previously, `@sentinel/ui` resolved to compiled CommonJS (`require("lucide-react")`), forcing Webpack to bundle the entire **935 KB** icon library into every route. Exposing the ESM source entry cut **First Load JS** from **`388–398 kB` → `108–130 kB`** and build compile time from **`38.6s` → `5.0–5.3s`**.
- `apps/web/next.config.mjs`:
  - `poweredByHeader: false`
  - `transpilePackages: ['@sentinel/contracts', '@sentinel/domain', '@sentinel/ui']`
  - `experimental: { optimizePackageImports: ['lucide-react', '@sentinel/ui'] }`
  - Security headers on `/(.*)`: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Cross-Origin-Opener-Policy: same-origin`, `Content-Security-Policy`, `Permissions-Policy`.
- `apps/web/tailwind.config.ts`:
  - Scans `./src/**/*.{ts,tsx}` and `../../packages/ui/src/**/*.{ts,tsx}`.
  - Theme `extend` is currently empty (uses default Tailwind v3 palette/spacing/fonts).
- `apps/web/package.json`:
  - `dev`: `next dev --turbopack -p 3000`
  - `build`: `next build`
  - `start`: `next start -p 3000` (exposed at repo root via `pnpm start:demo`, `22–23 ms` per page)
- **Current Route Sizes (`next build`):**
  - `/` (`108 kB` First Load JS), `/_not-found` (`104 kB`)
  - `/auth` (`124 kB`)
  - `/researcher` (`125 kB`), `/researcher/private-details` (`125 kB`), `/researcher/public-preview` (`122 kB`)
  - `/organization` (`126 kB`), `/organization/programs` (`130 kB`), `/organization/members` (`126 kB`), `/organization/audit` (`124 kB`)
  - `/admin` (`126 kB`), `/admin/assets` (`122 kB`), `/admin/programs` (`122 kB`), `/admin/audit` (`121 kB`)

### Complete Frontend File Tree
```text
packages/ui/src/
├── index.tsx                        # Barrel exports for all UI primitives
├── lib/
│   └── cn.ts                        # clsx + tailwind-merge helper
└── components/
    ├── alert-banner.tsx             # AlertBanner (success/error/warning/info)
    ├── badge.tsx                    # StatusBadge (pill + non-color symbol)
    ├── button.tsx                   # Button (cva variants, sizes, loading spinner)
    ├── card.tsx                     # Card family + SectionCard
    ├── confirm-dialog.tsx           # Native <dialog> ConfirmDialog modal
    ├── data-table.tsx               # Keyboard-scrollable DataTableWrapper
    ├── form-controls.tsx            # Label, FieldHint, Input, Textarea, Select
    ├── portal-shell.tsx             # PortalShell, PageHeader, MetricCard, EmptyState
    └── tabs.tsx                     # Accessible horizontal Tabs (arrow-key nav)

apps/web/src/
├── lib/
│   └── api-client.ts                # fetch wrapper, CSRF cookie precedence, ApiError
├── components/
│   ├── auth-provider.tsx            # Global auth/session context
│   ├── site-header.tsx              # Sticky top navigation bar
│   ├── auth-console.tsx             # /auth 2-column MFA + tabbed auth console
│   ├── researcher-provider.tsx      # Shared state for /researcher/*
│   ├── organization-provider.tsx    # Shared lazy-loaded state for /organization/*
│   └── admin-provider.tsx           # Shared X-Admin-Reason + queues state for /admin/*
└── app/
    ├── globals.css                  # Tailwind layers, CSS tokens, focus & <dialog> CSS
    ├── layout.tsx                   # RootLayout (skip link, AuthProvider, SiteHeader, <main>)
    ├── (public)/
    │   ├── page.tsx                 # / — Landing page
    │   └── auth/page.tsx            # /auth — Account & MFA
    ├── (researcher)/researcher/
    │   ├── layout.tsx               # ResearcherProvider + PortalShell sidebar
    │   ├── page.tsx                 # /researcher — Public Profile & KPIs
    │   ├── private-details/page.tsx # /researcher/private-details — Private Vault
    │   └── public-preview/page.tsx  # /researcher/public-preview — Public Lookup
    ├── (organization)/organization/
    │   ├── layout.tsx               # OrganizationProvider + workspace switcher + sidebar
    │   ├── page.tsx                 # /organization — Overview, Settings, Proof, Create
    │   ├── programs/page.tsx        # /organization/programs — Drafts, Assets, Versions, Lifecycle
    │   ├── members/page.tsx         # /organization/members — Team & RBAC
    │   └── audit/page.tsx           # /organization/audit — Organization Audit Log
    └── (admin)/admin/
        ├── layout.tsx               # AdminProvider + X-Admin-Reason bar + sidebar
        ├── page.tsx                 # /admin — Organization Verification Queue
        ├── assets/page.tsx          # /admin/assets — Manual Asset Review Queue
        ├── programs/page.tsx        # /admin/programs — Program Publication Review Queue
        └── audit/page.tsx           # /admin/audit — Platform Audit Log
```

---

## 3. Design System Tokens & `@sentinel/ui` Component Reference

### Visual Tokens ([globals.css](file:///e:/Internship/Sentinel_Bug_Bounty/apps/web/src/app/globals.css))
| Token / Rule | Current Value | Purpose |
| :--- | :--- | :--- |
| `--background` | `248 250 252` (`slate-50`) | Page canvas background |
| `--surface` | `255 255 255` (`white`) | Card, header, sidebar surface |
| `--foreground` | `15 23 42` (`slate-900`) | Primary body/heading text |
| `--muted` | `100 116 139` (`slate-500`) | Secondary muted labels |
| `--accent` | `3 105 161` (`sky-700`) | Active borders, links, focus ring |
| `:focus-visible` | `outline: 2px solid #0369a1; outline-offset: 2px` | High-contrast keyboard focus ring |
| `input, select, textarea` | `font: inherit; font-size: max(1rem, 1em)` | Prevents iOS Safari auto-zoom |
| `dialog:modal` | `overscroll-behavior: contain` | Stops scroll chaining behind modals |
| `dialog::backdrop` | `overflow: hidden; overscroll-behavior: contain; background: rgb(15 23 42 / 0.55); backdrop-filter: blur(2px)` | Backdrop blur + scroll lock (no body `overflow: hidden`) |
| **Typography** | System sans-serif (`antialiased`) + monospace for emails/slugs/domains/tokens/UTC timestamps/IDs | Clean dev/security aesthetic (**no custom webfont loaded yet**) |
| **Radii & Elevation** | Cards `rounded-xl border border-slate-200/90 bg-white shadow-sm`; controls `rounded-md`; badges `rounded-full`; hero `rounded-2xl shadow-lg` | Subtle flat-elevated SaaS style |
| **Theme** | Light mode only (dark hero card on `/`, dark JSON `<pre>` on `/researcher/public-preview`) | No dark-mode toggle yet |

### Semantic Status Color Palette
- **Neutral:** `slate-100` bg, `slate-300` border, `slate-900` text, symbol `●`
- **Info:** `sky-50` bg, `sky-300` border, `sky-900` text, symbol `■`
- **Warning:** `amber-50` bg, `amber-400` border, `amber-950` text, symbol `▲`
- **Success:** `emerald-50` bg, `emerald-400` border, `emerald-950` text, symbol `✓`
- **Danger:** `rose-50` bg, `rose-400` border, `rose-950` text, symbol `✕`

### Component API Inventory (`packages/ui/src/components/`)

| Component | Key Props | Variants / Behavior | Accessibility Notes |
| :--- | :--- | :--- | :--- |
| **`cn`** | `(...inputs: ClassValue[])` | Merges conditional Tailwind classes cleanly via `clsx` + `tailwind-merge`. | — |
| **`Button`** | `variant`, `size`, `loading`, `disabled`, `type='button'`, `ref` | Variants: `primary`, `secondary`, `outline`, `ghost`, `danger`, `dangerOutline`, `success`, `warning`. Sizes: `sm` (`min-h-[34px]`), `md` (`min-h-[42px]`), `lg` (`min-h-[46px]`). Shows spinning `Loader2` icon when `loading`. | Explicit `type="button"` default prevents accidental form submit; `focus-visible` ring; disabled when `loading`. |
| **`StatusBadge`** | `label`, `tone`, `className` | Pill badge with `tone`: `neutral` / `info` / `warning` / `success` / `danger`. | Always pairs color with an `aria-hidden` geometric symbol (`● ■ ▲ ✓ ✕`). |
| **`Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter`** | Standard HTML div/heading/paragraph props | Composable card primitives (`rounded-xl border border-slate-200/90 bg-white shadow-sm`). | `CardTitle` renders `<h2>`. |
| **`SectionCard`** | `title`, `description?`, `actions?`, `className?`, `children?` | Main card wrapper used on every page. Flex header with title/description on left, optional icon/buttons/badges slot on right. | Renders `<section>` with `<h2>`. |
| **`Label` / `FieldHint` / `Input` / `Textarea` / `Select`** | Standard native element props + `ref` | Uniform `min-h-[42px]` (`Textarea` `min-h-[84px]`), `border-slate-300`, `hover:border-slate-400`, `focus-visible:border-sky-600`, disabled slate-50 styling. | Forwarded refs; pairs with native `htmlFor`/`id` and `aria-describedby`. |
| **`AlertBanner`** | `tone`, `title?`, `children`, `className?` | Inline alert box with Lucide icon (`CheckCircle2`, `AlertCircle`, `AlertTriangle`, `Info`). | `role="alert"` for `error`; `role="status"` for `success`, `warning`, `info`. |
| **`Tabs`** (`'use client'`) | `items: { id, label, icon?, badge? }[]`, `activeId`, `onChange`, `ariaLabel`, `children` | Single-row horizontal scrollable tab bar (`overflow-x-auto flex-nowrap`). Active tab has `3px` bottom border (`after:border-b-[3px] after:border-sky-700`). | `role="tablist"`, `role="tab"`, `aria-selected`, roving `tabIndex`, `ArrowLeft`/`ArrowRight`/`Home`/`End` keyboard nav, `role="tabpanel"` with `aria-labelledby`. Note: currently unmounts inactive panels (conditional rendering inside pages) rather than `hidden="until-found"`. |
| **`ConfirmDialog`** (`'use client'`) | `open`, `title`, `description`, `confirmLabel`, `cancelLabel='Cancel'`, `tone='danger'\|'warning'\|'primary'`, `busy?`, `onConfirm`, `onCancel` | Native modal `<dialog>` (`w-[min(92vw,440px)]`), warning icon bubble for `danger`/`warning`, `<form method="dialog">` buttons. | Uses `showModal()`, **no** `role="dialog"` or `aria-modal`, `<h1>` title (`aria-labelledby`), `aria-describedby`, `autoFocus` on Cancel when `danger`/`warning`, resets `returnValue = ''` on close, blocks `Esc` cancel while `busy`. |
| **`DataTableWrapper`** | `caption`, `captionId`, `className?`, `children` | Scroll container (`max-h-[560px] w-full overflow-auto rounded-lg border border-slate-200 bg-white`) wrapping `<table>` with `border-separate border-spacing-0`. | `tabIndex={0}`, `role="region"`, `aria-labelledby={captionId}`, `<caption className="sr-only">`. Currently horizontal-scroll only on mobile (no stacked card layout yet). |
| **`PortalShell`** | `title`, `subtitle?`, `badge?`, `navItems`, `sidebarHeader?`, `renderLink?`, `children` | Responsive SaaS layout: horizontal scrolling nav on `< lg`, sticky `w-64` (`lg:top-20`) sidebar on `>= lg`. Optional `sidebarHeader` (used for org workspace switcher). | Active item gets `aria-current="page"` + bottom `2px` border (mobile) or left `3px` border (desktop) + `bg-sky-50/80`. |
| **`PageHeader`** | `badge?`, `title`, `description?`, `actions?` | Top-of-page header block with optional `StatusBadge`, `<h1>`, subtitle, and right-aligned action slot. | Always renders semantic `<h1>`. |
| **`MetricCard`** | `label`, `value`, `hint?`, `icon?`, `tone?` | Compact KPI tile (`default`, `success`, `warning`, `danger`, `info`). | Uppercase label, bold `2xl` value, muted hint, decorative icon (`aria-hidden`). |
| **`EmptyState`** | `icon?`, `title`, `description`, `action?` | Dashed-border empty placeholder box with circular icon badge, `<h3>`, description, and optional CTA. | Centered, high-contrast copy. |

---

## 4. Global Shell, Context Providers & API Client

### Root Layout ([layout.tsx](file:///e:/Internship/Sentinel_Bug_Bounty/apps/web/src/app/layout.tsx))
- `<html lang="en">`, `<body className="min-h-screen bg-slate-50 text-slate-900 antialiased">`
- Screen-reader-only **Skip to main content** link (`#main-content`) visible on focus.
- Wraps app in `<AuthProvider>` → `<SiteHeader />` → `<main id="main-content" className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">`.

### Global Sticky Header ([site-header.tsx](file:///e:/Internship/Sentinel_Bug_Bounty/apps/web/src/components/site-header.tsx))
- `sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur`.
- **Left:** Dark `ShieldCheck` icon square (`h-8 w-8 bg-slate-900`), `"Project Sentinel"` link to `/`, `StatusBadge` `"Pre-Production Core Demo"` (`warning`).
- **Center nav (`aria-label="Primary"`):** `Home` (`/`), `Account & MFA` (`/auth`), `Researcher Portal` (`/researcher`), `Organization Portal` (`/organization`), `Platform Admin` (`/admin`). Active route gets `aria-current="page"` + bottom `2px` `sky-700` border.
- **Right session area:**
  - Loading: `"Checking session…"`
  - Signed in: truncated monospace email pill (`max-w-[200px]`), MFA badge (`"MFA Verified"` / `"MFA Step-Up Needed"` / `"MFA Not Enrolled"`), `Sign out` outline button (`LogOut` icon + loading state).
  - Signed out: dark `"Sign in"` link button to `/auth`.

### API Client ([api-client.ts](file:///e:/Internship/Sentinel_Bug_Bounty/apps/web/src/lib/api-client.ts))
- Base URL: `NEXT_PUBLIC_API_URL` (default `http://localhost:4000/api/v1`).
- Always sends `credentials: 'include'`.
- For `POST`/`PUT`/`PATCH`/`DELETE` (unless `skipCsrf: true`), reads live `sentinel_csrf` cookie first → falls back to cached token → falls back to `GET /auth/csrf`, attaches `x-csrf-token`.
- Attaches `x-admin-reason` when `adminReason` is supplied.
- Clears cached CSRF token automatically on any `401`.
- Throws `ApiError(status, message)` (joining NestJS validation message arrays cleanly).

### State Providers (`apps/web/src/components/`)
| Provider | File | State & Caching Behavior | Security / Reset Guarantees |
| :--- | :--- | :--- | :--- |
| **`AuthProvider`** | [auth-provider.tsx](file:///e:/Internship/Sentinel_Bug_Bounty/apps/web/src/components/auth-provider.tsx) | `user`, `loading`, `refreshUser()`, `applyLogin(user, csrfToken)`, `logout()`. Calls `GET /auth/me` once on mount. | Clears `user` + CSRF token cache on `401` and `logout`. |
| **`ResearcherProvider`** | [researcher-provider.tsx](file:///e:/Internship/Sentinel_Bug_Bounty/apps/web/src/components/researcher-provider.tsx) | `profile`, `form`, `loadingProfile`, `busy`, `banner`, `saveProfile()`, `reloadProfile()`. Loads `GET /researchers/me/profile` once per signed-in user. | Resets `profile`, `form`, and `banner` when `!user?.id`. |
| **`OrganizationProvider`** | [organization-provider.tsx](file:///e:/Internship/Sentinel_Bug_Bounty/apps/web/src/components/organization-provider.tsx) | `orgs`, `selectedOrgId`, `selectedOrg` (derived from `orgs` — no extra `GET /organizations/:id` call), `members`, `auditEvents`, `programs`, lazy per-org loaders (`ensureProgramsLoaded`, `ensureMembersLoaded`, `ensureAuditLoaded`), `programsLoaded`, `membersLoaded`, `auditLoaded`, `loadingOrgs`, `banner`, `busy`. | Uses `activeOrgRef` guard against stale async responses; immediately clears all slices on logout or `selectedOrgId` switch. |
| **`AdminProvider`** | [admin-provider.tsx](file:///e:/Internship/Sentinel_Bug_Bounty/apps/web/src/components/admin-provider.tsx) | Shared `reason` (`X-Admin-Reason`), `banner`, `busy`, `organizations`, `assets`, `programs`, `auditEvents`, plus loader/decision methods for all 4 queues. | Clears `reason`, queues, and `banner` when `!user?.id`. Enforces `reason.trim().length >= 8` client-side before sending requests. |

---

## 5. Complete Page-by-Page Inventory (All 13 App Routes)

### A. Public Portal

#### 1. `/` — Landing Page ([page.tsx](file:///e:/Internship/Sentinel_Bug_Bounty/apps/web/src/app/(public)/page.tsx))
- **Layout:** Vertical stack (`space-y-8`), Server Component (no auth fetch required).
- **Sections:**
  1. **Dark Hero (`bg-slate-950 rounded-2xl`):** Badge `"Authorized Research Platform"`, `<h1>Project Sentinel</h1>`, authorized-research disclaimer (explicitly stating it is **not** an automated scanner, exploit marketplace, or blanket permission), primary white CTA `"Sign in or create account"` (`/auth`) + secondary dark CTA `"Set up an organization"` (`/organization`).
  2. **4 Security Highlights Grid (`sm:grid-cols-2 lg:grid-cols-4`):** Verified Assets Only (`FileCheck2`), Append-Only Audit (`ShieldAlert`), Strict Tenant Isolation (`Lock`), RFC 6238 TOTP MFA (`KeyRound`).
  3. **4 Portal Launch Cards (`md:grid-cols-2 lg:grid-cols-4`):** Account & MFA (`"Open Account & MFA"`), Researcher Portal (`"Open Researcher Portal"`), Organization Portal (`"Open Organization Portal"`), Platform Admin Portal (`"Open Platform Admin Portal"`).
  4. **Registered Domain Modules (`md:grid-cols-5`):** Monospace pills for all 10 `DOMAIN_MODULES` (`identity-access`, `organizations-tenancy`, `researcher-profiles`, `programs`, `reports`, `triage`, `rewards`, `notifications`, `moderation`, `audit`).

#### 2. `/auth` — Account & MFA Console ([auth/page.tsx](file:///e:/Internship/Sentinel_Bug_Bounty/apps/web/src/app/(public)/auth/page.tsx), [auth-console.tsx](file:///e:/Internship/Sentinel_Bug_Bounty/apps/web/src/components/auth-console.tsx))
- **Layout:** `PageHeader` (`<h1>Account & MFA</h1>`), conditional `AlertBanner`, 12-column grid (`lg:col-span-5` Session & MFA card + `lg:col-span-7` Tabbed Auth card).
- **Left Panel — Session & MFA Security:**
  - When signed out: helper prompt.
  - When signed in: email card + badges (`MFA Enrolled` / `MFA Not Enrolled`, `Session Verified` / `Step-Up Verification Needed`, optional `platform_operations`).
  - If not enrolled: `"Start MFA enrollment"` → `POST /auth/mfa/enroll` → displays Base32 secret box with **Copy** button (`navigator.clipboard.writeText`) + `otpauth://` URI.
  - Code verification form (`id="mfa-code"`, `inputMode="numeric"`, `autoComplete="one-time-code"`, `pattern="\d{6}"`, `maxLength={6}`) → `POST /auth/mfa/confirm` (enrollment) or `POST /auth/mfa/verify` (step-up).
- **Right Panel — `Tabs` (`Sign in`, `Create account`, `Verify email`, `Password recovery`):**
  - **Sign in:** Email (`autoComplete="username"`), Password with Show/Hide toggle (`aria-pressed`), `"Sign in"` → `POST /auth/login` (`skipCsrf: true`).
  - **Create account:** Email, New password (`minLength={12}`, Show/Hide toggle, hint text), `"Create account"` → `POST /auth/register` (`skipCsrf: true`).
  - **Verify email:** Monospace token input, `"Verify email"` → `POST /auth/verify-email`; conditional `"Load demo token"` (`DEV_OUTBOX_ENABLED`) → `GET /auth/dev-outbox?email=...`.
  - **Password recovery (`md:grid-cols-2`):**
    1. Request reset token (Email) → `POST /auth/password/forgot`.
    2. Set new password (Token, New password `minLength={12}` with Show/Hide, conditional `"Load demo token"`) → `POST /auth/password/reset` (revokes all sessions + calls `refreshUser()`).

---

### B. Researcher Portal (`/researcher/layout.tsx`)
- **Sidebar (`PortalShell`):** Title `"Researcher Portal"`, badge `"Data Separated"`. Links: `Public Profile` (`/researcher`), `Private Identity` (`/researcher/private-details`), `Public Lookup` (`/researcher/public-preview`).

#### 3. `/researcher` — Public Profile & Overview ([page.tsx](file:///e:/Internship/Sentinel_Bug_Bounty/apps/web/src/app/(researcher)/researcher/page.tsx))
- **States:** Loading (`"Checking session…"`), Signed out (`"Sign in required"` card), Signed in.
- **KPI Strip (3 `MetricCard`s):** Public Handle (`@handle` or `Not set`), Visibility (`Public` / `Hidden`), Private Fields (`Saved` / `Empty`).
- **Form (`PUT /researchers/me/profile`):**
  - `profile-handle` (`3–40` chars, lowercase/digits/`-`/`_`, monospace)
  - `profile-display-name` (`2–80` chars)
  - `profile-bio` (`textarea`, max `500`)
  - `profile-website` (`type="url"`, `https://` only, max `255`)
  - `profile-public` (checkbox: allow public lookup)
  - `"Save public profile"` + link to `/researcher/private-details`.

#### 4. `/researcher/private-details` — Private Identity Vault ([private-details/page.tsx](file:///e:/Internship/Sentinel_Bug_Bounty/apps/web/src/app/(researcher)/researcher/private-details/page.tsx))
- **Top notice:** Warning `AlertBanner` (`"Demo data notice"` — synthetic data only).
- **Form (`PUT /researchers/me/profile`):**
  - `profile-legal-name` (max `120`, `autoComplete="name"`)
  - `profile-country` (max `2`, uppercase monospace ISO code)
  - `profile-payout-email` (`type="email"`, max `320`)
  - `profile-tax-note` (max `255`)
  - `"Save private details"` + link to `/researcher/public-preview`.
  - *(Note: saving requires `handle` & `displayName` to be set first; validated with inline error banner.)*

#### 5. `/researcher/public-preview` — Public Profile Lookup ([public-preview/page.tsx](file:///e:/Internship/Sentinel_Bug_Bounty/apps/web/src/app/(researcher)/researcher/public-preview/page.tsx))
- **Search Form (`GET /researchers/public/:handle`):** `lookup-handle` monospace input + `"Preview public profile"` button (works unauthenticated).
- **Result Grid (`lg:grid-cols-2`):**
  - Left: Formatted Public Card (`displayName`, `@handle`, `bio`, `websiteUrl` external link with `noopener noreferrer`, badge `"Public Card"`).
  - Right: Dark `<pre>` raw JSON viewer (`bg-slate-950 text-slate-100`) proving no private fields leak.

---

### C. Organization Portal (`/organization/layout.tsx`)
- **Sidebar (`PortalShell`):** Title `"Organization Portal"`, badge `"Tenant Isolated"`.
- **Sidebar Header:** Active workspace `<Select>` switcher (`{org.name} ({org.membershipRole})`) + verification status `StatusBadge`.
- **Nav Links:** `Overview & Settings` (`/organization`), `Programs & Assets` (`/organization/programs`, lazy count badge), `Team & RBAC` (`/organization/members`, lazy count badge), `Audit Log` (`/organization/audit`).

#### 6. `/organization` — Overview, Settings, Verification Proof & Create ([page.tsx](file:///e:/Internship/Sentinel_Bug_Bounty/apps/web/src/app/(organization)/organization/page.tsx))
- **Banners:** Global `AlertBanner`, plus warning `"MFA step-up required"` banner if `!user.mfaVerifiedInSession`.
- **KPI Strip (4 `MetricCard`s, shown when org selected):** Verification (`Verified`/`Pending`/`Suspended`), Programs (`programsLoaded ? count : '—'`), Team Members (`membersLoaded ? count : '—'`), Audit Events (`auditLoaded ? count : '—'`).
- **Two-Column Workspace Cards (when org selected):**
  - **Settings** (`PATCH /organizations/:id`): displays optional `verificationDecisionReason` info banner; `edit-org-name`, `edit-org-domain`, `"Save settings"`.
  - **Verification Proof** (`POST /organizations/:id/verification-request`): `proof-email`, `proof-note` (`10–500` chars), `"Submit verification proof"` (disabled when already `VERIFIED`).
- **Create New Organization Workspace** (`POST /organizations`, always visible when signed in): 3-col form (`org-name` `2–120`, `org-slug` `3–63`, `org-domain` `3–253`), `"Create organization"`.

#### 7. `/organization/programs` — Programs, Assets, Versions & Lifecycle ([programs/page.tsx](file:///e:/Internship/Sentinel_Bug_Bounty/apps/web/src/app/(organization)/organization/programs/page.tsx))
- **Lazy-loading:** Calls `ensureProgramsLoaded(selectedOrgId)` on mount; per selected program, fetches only the active tab (`assets` / `versions` / `lifecycle`).
- **Top Grid (`xl:grid-cols-12`):**
  - Left (`col-span-5`): **Create Program Draft** (`POST /organizations/:id/programs`): `prog-name` (`3–120`), `prog-slug` (`3–63`), `prog-vis` (`PRIVATE`/`PUBLIC`), `prog-summary` (max `500`), `"Create draft"`.
  - Right (`col-span-7`): **Programs list** selector cards showing `name`, `slug`, `activeVersionNumber`, visibility badge, status badge.
- **Bottom Selected Program Workspace (`Tabs`):**
  - **Tab 1 — Assets & Verification:**
    - Add Asset form (`POST .../assets`): `asset-type` (`DOMAIN`/`WEB_APP`/`API`/`MOBILE_APP`/`OTHER`), `asset-id`, `asset-notes`, `asset-in-scope` checkbox, `"Add asset"`.
    - Manual review proof note input (`manual-asset-proof`, `10–500` chars).
    - `DataTableWrapper` columns: `Asset` (identifier + type), `Scope` (`In scope`/`Out of scope`), `Status` badge, `Challenge / Record` (`verificationToken`, `TXT:` host, `HTTP:` URL), `Verify` (`Check DNS TXT` & `Check HTTP File` for domain-backed types + `Manual Review` for all types; each triggers `POST .../assets/:assetId/verify`).
  - **Tab 2 — Immutable Versions:**
    - Create version form (`POST .../versions`): 5 required textareas (`10–4000` chars each): `ver-scope`, `ver-exclusions`, `ver-rules`, `ver-safeharbor`, `ver-reward`, `"Save immutable version"`.
    - `DataTableWrapper` history columns: `Version` (`vN`), `Snapshot` (`N asset(s)`), `Scope summary`, `Created (UTC)`.
  - **Tab 3 — Lifecycle & Readiness:**
    - Optional last Platform Ops review note `AlertBanner`.
    - **Publish Readiness Gate** box: `"Run publish preflight"` (`POST .../publish-preflight`), `Ready for Publish` / `Blocked from Publish` badge + bullet list of blocking reasons.
    - Lifecycle action buttons: `"Submit for review"` (`POST .../submit-review`), `"Publish / Resume"` (`POST .../publish`), `"Pause"` (opens **`ConfirmDialog`** `tone="warning"` → `POST .../pause`), `"Close program"` (opens **`ConfirmDialog`** `tone="danger"` terminal warning → `POST .../close`).

#### 8. `/organization/members` — Team & RBAC ([members/page.tsx](file:///e:/Internship/Sentinel_Bug_Bounty/apps/web/src/app/(organization)/organization/members/page.tsx))
- **Lazy-loading:** Calls `ensureMembersLoaded(selectedOrgId)` on mount.
- **Add Team Member Form (`POST /organizations/:id/members`):** `member-email`, `member-role` (`owner_admin`, `program_manager`, `triage_analyst`, `reward_approver`), `"Add member"`.
- **Members `DataTableWrapper`:** `Email`, `Role` badge, `Status` badge (`ACTIVE`/`REVOKED`), `MFA` (`Enabled`/`Not enrolled`), `Actions` (`Revoke {email}` opening **`ConfirmDialog`** `tone="danger"`, or `Reactivate {email}` → `PATCH .../members/:membershipId`).
- *(Note: No UI dropdown yet to change an existing member's role in place — only Add, Revoke, Reactivate.)*

#### 9. `/organization/audit` — Organization Audit Log ([audit/page.tsx](file:///e:/Internship/Sentinel_Bug_Bounty/apps/web/src/app/(organization)/organization/audit/page.tsx))
- **Lazy-loading:** Calls `ensureAuditLoaded(selectedOrgId)` on mount.
- **Audit `DataTableWrapper`:** `Time (UTC)`, `Action` (monospace), `Actor role`, `Reason`.

---

### D. Platform Operations (Admin) Portal (`/admin/layout.tsx`)
- **Sidebar (`PortalShell`):** Title `"Platform Operations"`, badge `"MFA + Reason"`. Links: `Organizations` (`/admin`), `Asset Reviews` (`/admin/assets`), `Program Reviews` (`/admin/programs`), `Platform Audit` (`/admin/audit`) — showing live loaded counts as pill badges.
- **Shared Top Bars (inside `<main>` slot of every `/admin/*` page):**
  1. Warning `AlertBanner` if signed in without `platform_operations` or verified session MFA.
  2. Persistent Amber **Recorded admin reason (`X-Admin-Reason`)** input (`id="admin-reason"`, `8–500` chars).
  3. Shared `AlertBanner` for API results/errors.

#### 10. `/admin` — Organization Verification Queue ([admin/page.tsx](file:///e:/Internship/Sentinel_Bug_Bounty/apps/web/src/app/(admin)/admin/page.tsx))
- **Queue controls:** `status-filter` (`All statuses`, `PENDING_VERIFICATION`, `VERIFIED`, `SUSPENDED`) + `"Load organization queue"` (`GET /admin/organizations?status=...`).
- **`DataTableWrapper`:** `Organization` (name + slug), `Domain`, `Proof` (email + note), `Status` badge, `Decision` (`Verify {slug}`, `Suspend {slug}` with **`ConfirmDialog`** `tone="danger"`, `Pending {slug}` → `POST /admin/organizations/:id/verification`).

#### 11. `/admin/assets` — Manual Asset Review Queue ([admin/assets/page.tsx](file:///e:/Internship/Sentinel_Bug_Bounty/apps/web/src/app/(admin)/admin/assets/page.tsx))
- **Queue control:** `"Load pending assets"` (`GET /admin/assets?status=PENDING_MANUAL_REVIEW&limit=50`).
- **`DataTableWrapper`:** `Asset` (identifier + type), `Proof note`, `Status` badge, `Decision` (`Verify`, `Fail`, `Revoke` with **`ConfirmDialog`** `tone="danger"` → `POST /admin/assets/:id/verification`).

#### 12. `/admin/programs` — Program Publication Review Queue ([admin/programs/page.tsx](file:///e:/Internship/Sentinel_Bug_Bounty/apps/web/src/app/(admin)/admin/programs/page.tsx))
- **Queue control:** `"Load programs in review"` (`GET /admin/programs?status=IN_REVIEW&limit=50`).
- **`DataTableWrapper`:** `Program` (name + slug), `Visibility` badge, `Version` (`vN`/`None`), `Status` badge, `Decision` (`Approve & publish {slug}`, `Reject {slug}` with **`ConfirmDialog`** `tone="warning"` → `POST /admin/programs/:id/review`).

#### 13. `/admin/audit` — Platform Audit Events ([admin/audit/page.tsx](file:///e:/Internship/Sentinel_Bug_Bounty/apps/web/src/app/(admin)/admin/audit/page.tsx))
- **Queue control:** `"Load platform audit log"` (`GET /admin/audit?limit=50`).
- **`DataTableWrapper`:** `Time (UTC)`, `Action`, `Actor role`, `Reason`.

---

## 6. Known UI Gaps & High-Value Improvement Brief (For Next AI Designer)

Use this checklist when polishing or upgrading the UI:

1. **Brand Typography & Visual Identity:** Currently uses default system font and a generic slate/sky palette. Add a refined geometric sans + crisp mono pairing (via `next/font` if desired — no new npm package needed), cohesive brand accent, subtle hover/press micro-transitions, and a proper footer with scope/security disclaimer links.
2. **Loading Skeletons & Inline Spinners:** Pages currently render plain `<p>Checking session…</p>` text and don't show skeleton cards/rows during lazy fetches (`programs`, `assets`, `members`, `audit`, admin queues).
3. **Mobile Data Tables:** `DataTableWrapper` currently relies on horizontal scrolling on narrow viewports. Upgrade tables to a responsive stacked card layout on `< 640px` (`@container` queries) while keeping full `<table>` semantics.
4. **Search, Filtering & Pagination UX:** Audit logs, members, assets, and admin queues lack client-side search/filter inputs and empty-search states. Add lightweight search bars and status filter pills where queues can grow to 50–100 rows.
5. **Toast Notifications & Persistent Feedback:** `AlertBanner` renders at the top of pages and can scroll out of view on long tables/forms. Add a non-intrusive accessible toast/live-region stack (or sticky feedback bar) for action confirmations while keeping inline form errors next to the relevant field.
6. **Role-Aware Controls & Member Role Editing:** Currently all buttons render for every org role (relying on server `403` responses). Show clear read-only states / permission hints for `triage_analyst` and `program_manager`, and expose an in-place role selector (`PATCH .../members/:membershipId`) alongside Revoke/Reactivate.
7. **Inline Field-Level Validation & Error Recovery:** Currently errors appear only in the top banner after submit; add crisp per-field inline validation messages (`aria-invalid` + `aria-describedby`) on auth, profile, org, asset, and version forms (especially showing character counters on `10–500` / `10–4000` char textareas!).
8. **Auth & Onboarding Polish:** After registration/verification, guide users smoothly to the next tab (e.g., auto-switch to `Verify email` after register or `Sign in` after verify), add password strength feedback meter, and optionally show a visual QR code (note: ask owner before adding any QR library).
9. **Public/Researcher Navigation & Future Days 7–13 Slots:** Design the sidebars and landing page so upcoming modules plug in cleanly without crowding:
   - Public / Researcher: `/programs` (Day 7 directory + eligibility + rules acknowledgement), `/researcher/reports` (Day 8 submissions + Day 9 evidence uploads), `/notifications` (Day 13).
   - Organization: `/organization/inbox` (Day 10 triage inbox), `/organization/rewards` (Day 12 approvals).
10. **Dark Mode (Optional):** If adding dark mode, drive it through CSS custom properties in `globals.css` (`prefers-color-scheme` + optional toggle) while verifying WCAG 2.2 AA contrast in both themes and preserving non-color status indicators.
11. **Bundle Hygiene:** Keep all `@sentinel/ui` imports tree-shakeable (ESM source export + `optimizePackageImports`). Do **not** revert `packages/ui/package.json` `"exports.import"` or `"sideEffects": false`.

---

## 7. Verification Checklist After Any UI Change

Run these commands from the repository root (`e:\Internship\Sentinel_Bug_Bounty`):

```powershell
# 1. Code quality & types
pnpm lint
pnpm typecheck

# 2. Clean production build (check First Load JS stays ~108–140 kB, not ~390 kB)
Remove-Item -Recurse -Force apps\web\.next -ErrorAction SilentlyContinue
pnpm --filter @sentinel/web build

# 3. Dependency security audit (must stay 0 vulnerabilities)
pnpm audit

# 4. E2E smoke test (with api + web running)
pnpm test:e2e
```
