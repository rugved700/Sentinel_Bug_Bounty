# Project Sentinel: UI Master Specification v2 (Glass)

Replaces UI_MASTER.md v1. Visual reference: the approved mockup and `UI_MOCKUP_SOURCE.html`.

## 0. Read first
- Read with: CLAUDE.md (scope), UI.md (current code), Project_Sentinel_v1_1.docx (PD).
- Priority: security > CLAUDE.md > this file > mockup > UI.md. Report every conflict.
- v1 tasks 0–8 are DONE. This is a **restyle**: keep routes, API calls, auth logic, redirects and permissions working.
- `UI_MOCKUP_SOURCE.html` is a design-tool file. Copy its values, text and layout. Do **not** copy its tags (`x-dc`, `sc-for`, `dc-import`) or script into the app.
- Where this file differs from the mockup, this file wins (section 3).

## 1. Rules
1. One task at a time: plan, wait for approval, build, test, report.
2. No API, database, contract or dependency change without approval.
3. No invented customers, statistics, certifications or testimonials.
4. Sample data only where labelled "Sample". Never show sample data inside signed-in portals as real data.
5. Security: HttpOnly session cookie; no tokens in web storage; writes through `lib/api-client.ts` with CSRF; safe `next` redirects; keep CSP; no `dangerouslySetInnerHTML`; admin calls need role, MFA and `X-Admin-Reason`; public views never show private researcher fields.
6. Demo token button only when `NEXT_PUBLIC_DEV_OUTBOX_ENABLED === 'true'`.

## 2. Design system
### 2.1 Colors (Updated 2026-12-31 — Blue & White Theme)
| Token | Value | Use |
|---|---|---|
| base / canvas | `#F4F7FC` | Page background |
| surface | `#FFFFFF` | Cards, tables, forms, portal panels |
| text | `#14213D` | Main text |
| muted | `#46557A` | Secondary text |
| accent | `#2B4FA8`, hover `#213E86` | Primary button (white text) |
| link | `#2B4FA8`, hover `#213E86` | Links |
| accent-soft | `#E4EDFB` | Soft active nav / info tint |
| border | `#D0DCF0` | Subtle cool border |
| warn-text | `#8A4B2A` | High severity text |
| ring-accent | `#2A8FA0` | Response target rings |
| brand-gradient | `#776CD9 -> #5B87C4 -> #2A8FA0` | Step markers, final CTA border, small accents only (no small white text on teal; no gradients on tables/forms/body text) |
| blob-blue | `#A3BFEE` | Radial-gradient background shape |
| blob-teal | `#A6D3DC` | Radial-gradient background shape |
| blob-lavender | `#BCB6EE` | Radial-gradient background shape |
| blob-sky | `#B4D5F0` | Radial-gradient background shape |

Panel tints (all peach, sand, pink, yellow, and green tints removed): periwinkle `rgba(198,204,247,.45)`, soft teal `rgba(190,226,232,.48)`, light blue `rgba(196,218,248,.46)`, lavender blue `rgba(214,210,246,.45)`, pale blue `rgba(216,232,250,.55)`.
Severity, status, success, warning, and error colors remain semantically distinct with explicit text labels (never turned all blue).
Removed: navy sections, indigo `#4F46E5`, neon colors, dark hero, dark footer, peach/sand/pink/yellow/green panel tints.

### 2.2 Glass
```css
.glass{
 background:linear-gradient(135deg,rgba(255,255,255,.78),rgba(255,255,255,.56));
 border:1px solid rgba(255,255,255,.92);
 box-shadow:var(--shadow-glass);
 -webkit-backdrop-filter:blur(12px) saturate(130%);
 backdrop-filter:blur(12px) saturate(130%);
 border-radius:24px;
}
@supports not ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px))){.glass{background:#fff}}
```
- Note: declare `-webkit-backdrop-filter` before `backdrop-filter` so Next.js/LightningCSS retains standard `backdrop-filter`.
- Mobile (`<= 760px`) falls back to solid `#FFFFFF` with no blur.
- When a tint and glass are combined, the tint must override the glass background (declare tint classes after `.glass` and mobile fallback).
- Tables, long text, form inputs, and portal content panels use solid `#FFFFFF`.

### 2.3 Background shapes
Soft static CSS **radial gradients** using `#A3BFEE`, `#A6D3DC`, `#BCB6EE`, and `#B4D5F0`. No live `filter: blur()` and no heavy drift animation. Public pages: up to 10. Auth: 3. Portals: 2, calm. `aria-hidden`, clipped by `overflow:hidden`, never block clicks.

### 2.4 Type
`next/font/google` (self-hosted under `'self'` CSP): **Bricolage Grotesque** (variable `wght` + `opsz`) for headings (`font-display`), **Instrument Sans** (variable `wght`) for body & UI (`font-sans`), and **IBM Plex Mono** (`400/500/600`) for code, tokens, handles & IDs (`font-mono`). Uses `font-size-adjust: from-font`, `font-optical-sizing: auto`, and tabular numerals on monospace.
| Style | Size |
|---|---|
| Hero H1 | `clamp(42px,5.6vw,68px)`, 800 |
| H2 | `clamp(28px,4vw,40px)` |
| H3 | 19–25px |
| Body | 16px, lead 18–19px, line-height 1.65 |
| Small | 13–15px |
Heading letter-spacing `-.03em`, line-height 1.12.

### 2.5 Layout
Content max 1120px, side padding 20px. Header and footer max 1080px. Section spacing 112px desktop, 72px at 760px and below. Grids use `repeat(auto-fit,minmax(…,1fr))`.

### 2.6 Shape vocabulary (use each for its purpose only)
| Shape | Value | Used for |
|---|---|---|
| Arch | radius `200px 200px 22px 22px` | Program types |
| Hexagon | `polygon(25% 3%,75% 3%,100% 50%,75% 97%,25% 97%,0 50%)` | Step numbers, flaw types |
| Ticket | side notches radius 13px (`.tk` in source) | Program rows |
| Cut corner | 46px top-right clip | Testing rules, report checklist |
| Ring | 68px circle, 5px `#2A8FA0` border | Response targets |
| Circle | 250px | Team roles |
| Diamond | 14px square rotated 45° | Status timeline |
| Slanted band | `polygon(0 4%,100% 0,100% 96%,0 100%)` | Flaw types section |
Never clip text, focus rings or buttons. Check every clipped shape at 360px.

### 2.7 Buttons and controls
- Primary: accent (`#2B4FA8`), white, min-height 52px, radius 14px, padding 0 26px; hover `#213E86`, lifts 2px with shadow `--shadow-accent-hover` (`0 14px 28px rgba(43,79,168,.28)`).
- Secondary: text link, weight 600. One primary button per area.
- Segmented tabs: min-height 44px, radius 11px, selected = white.
- Inputs: min-height 48px, radius 14px, 16px text, visible label.
- Focus: 2px accent outline, 2px offset.
- Below 760px, content buttons are full width; header button stays auto.

### 2.8 Motion
| Effect | Value |
|---|---|
| Hero entrance | fade + rise 24px, .8s; panel 1s with .15s delay |
| Scroll reveal | `animation-timeline:view()`, range entry 0–35%; content visible if unsupported |
| Floating reply | translateY -10px, 9s alternate |
| Report light sweep | 7s, decorative, clipped |
| Hover lift | -4px, .3s |
`prefers-reduced-motion`: all animation and transition off.

## 3. Required corrections to the mockup
1. **Private programs are never listed publicly.** Replace the "Ledgerly / Private program" row with another public or disclosure sample.
2. **All statuses:** Submitted, In triage, Needs information, Accepted, Resolved, Duplicate, Rejected, Informative, Out of scope, Spam, Withdrawn, Disputed.
3. **Mobile header:** add a menu button (`aria-expanded`, Escape closes, focus returns) with all links and Sign in.
4. **Footer and header links** must go to real routes (section 4). Remove any link without a page.
5. **Unbuilt features** get one small text line "Planned" in their section: report sending, file scanning, triage, notes, rewards, response targets, program directory. Remove it only when the feature works.
6. **Claims** ("files are scanned", "staff need a recorded reason", verification) must be checked in code; otherwise mark Planned or remove.
7. Scope check and reward ladder are client components with static sample data; no network calls. Scope buttons use `aria-pressed`; result uses `aria-live="polite"`.
8. Company/Researcher switch uses the accessible Tabs component.

## 4. Routes
| Route | Page | Access |
|---|---|---|
| `/` | Landing | Public |
| `/for-researchers`, `/for-organizations`, `/security` | Information | Public |
| `/login`, `/signup`, `/signup/researcher`, `/signup/organization` | Auth | Signed out |
| `/verify-email`, `/forgot-password`, `/reset-password` | Recovery | Public |
| `/mfa`, `/account/security` | MFA and session | Signed in |
| `/auth` | Redirect to `/login` | Public |
| Existing `/researcher…`, `/organization…`, `/admin…` | Portals | By role, unchanged |

## 5. Header and footer (all pages)
**Header:** sticky floating glass bar, radius 18px, 16px from top. Left "◈ Sentinel". Center: Programs (`/#programs`), How it works (`/#how`), For Researchers (`/#inside`), For Organizations (`/#workspace`), Security (`/#privacy`), FAQ (`/#faq`) — all in-page smooth-scroll anchors on `/` (drop to the menu when they do not fit); `/for-researchers`, `/for-organizations`, and `/security` remain accessible via footer and direct URLs. Right: Sign in, **Get started**. Signed in: portal links and account menu (Account security, Sign out); Platform Admin only for `platform_operations`.
**Footer:** light glass, five columns that wrap.
| Brand | Product | Researchers | Companies | Security |
|---|---|---|---|---|
| Authorized security research. | Programs `/#programs`, How it works `/#how` | Create account `/signup/researcher`, Sign in `/login` | Start a program `/signup/organization`, Team workspace `/login?next=/organization` | Report privacy `/security`, Testing rules `/for-researchers` |
Bottom line: "© 2026 Project Sentinel · Demo with sample data · Not open for real vulnerability reports". No Privacy or Terms links until legal text exists.

## 6. Landing `/` (exact order)
| # | Section | Content and layout |
|---|---|---|
| 1 | Hero, 2 columns | Eyebrow "Bug bounty for software teams and researchers". H1 "Hear about the flaw before it hurts." Text "Invite researchers to test what you choose, under rules you set. Every report arrives privately, in one place." Button "Create demo account" → `/signup`; link "Browse sample programs →"; note "Demo with sample data. Not open for real reports." Right: sample report SEN-042, 4-step bar, request snippet, floating "Security team" reply |
| 2 | New to bug bounties? | Intro + 3 arches: Disclosure (mint), Public bounty (peri), Private (rose), each with who can join and cash reward |
| 3 | What researchers report | Peach slanted band, 6 hexagons: access control, injection, cross-site scripting, weak sign-in, exposed secrets, unsafe setup |
| 4 | One report, four moments | Set the scope, Send the report, Review it, Close the loop; hexagon numbers |
| 5 | Good report + statuses | Left cut-corner checklist: title, asset, impact, steps, evidence, AI-check note. Right diamond timeline, all 12 statuses |
| 6 | Know the scope before you start | Fictional programs as tickets |
| 7 | Everything a researcher needs | 2×2: Scope check (peri), Rewards by severity (stepped), Response targets rings 3 / 10 / 10 (mint), Testing rules (butter, cut) |
| 8 | A workspace for each side | Tabs Company/Researcher; list left, note panel right |
| 9 | Private stays private | Text left; vertical Researcher → Private report (rose) → Program team |
| 10 | Team roles | 4 circles: Owner or admin, Program manager, Triage analyst, Reward approver |
| 11 | Questions | 760px wide, native `<details>`: test any website, does it scan, reward money, duplicates |
| 12 | Final action | Brand-gradient border area (`#776CD9 -> #5B87C4 -> #2A8FA0`), white inner panel, `#14213D` navy text "Start with one program." |
Copy all other wording from the mockup source. Sample reward amounts always carry "Sample amounts, set by each company."

## 7. Information pages
Shared template: header, hero (eyebrow, H1, text, one button), content sections, final action, footer.
| Page | H1 | Sections (reuse landing components) | Button |
|---|---|---|---|
| `/for-researchers` | Test with permission. | Program types, flaw types, good report, scope check, testing rules, statuses | `/signup/researcher` |
| `/for-organizations` | Open a safe door for reports. | Four moments, asset verification (DNS TXT or file; manual review), team roles, rewards, response targets | `/signup/organization` |
| `/security` | How access is protected. | Verified assets, tenant isolation, MFA, audit history, report privacy. Plain words; implemented controls only; no certification claims | `/signup` |

## 8. Auth and recovery pages
Background 3 blobs; compact header; desktop 2 columns (left: short value text; right: glass card max 460px); mobile single card.
| Page | Card content | Behavior (unchanged) |
|---|---|---|
| `/login` | Email, password with show/hide, Forgot password, "Sign in", create account link | MFA step-up → `/mfa`; safe `next` |
| `/signup` | Two large choices: arch "Company", arch "Researcher" | Sets next page only; grants no role |
| `/signup/*` | Email, password 12+, "Create account" | Then "Check your email" |
| `/verify-email` | Token field or `?token=` | Link to sign in |
| `/forgot-password` | Email | Same message for any email |
| `/reset-password` | Token, new password | Say all sessions ended |
| `/mfa` | 6-digit field, `autoComplete="one-time-code"` | Continue |
| `/account/security` | MFA status, secret with copy, confirm code, session info | Existing flow; no QR library |
Errors beside fields; loading state; no double submit; never reveal whether an account exists; no social login.

## 9. Portals
Calmer than public pages: 2 static blobs, glass sidebar and top bar, content panels at least 75% white, radius 18px, no arches, circles, slanted bands, scroll reveal or light sweep.
Layout: sidebar 240px (drawer below 860px), page title, one-line description, one primary action, content.
Show a menu item only when its page works.
| Portal | Target menu | Existing |
|---|---|---|
| Researcher | Explore Programs, My Submissions, Invitations, Rewards, Profile, Notifications, Settings | Profile, Settings |
| Organization | Overview, Programs, Reports, Team, Rewards, Analytics, Audit, Organization Settings | Overview, Programs, Team, Audit, Settings |
| Admin | Overview, Organizations, Researchers, Program Review, Moderation, Disputes, Audit, Platform Settings | Organizations, Asset Reviews, Program Review, Audit |

| Screen type | Style |
|---|---|
| Lists and tables | White 75% panel, filters above; stacked cards below 640px |
| Forms | Grouped glass sections; character counts kept |
| Asset verification | Status with text; DNS/file instructions in mono box |
| Program versions | Active version highlighted peri; old read-only |
| Empty, loading, error, success, no permission | All required on every data page |
| Destructive actions | ConfirmDialog, Cancel focused |

## 10. Feature screens (build only when API works, per DAILY_PLAN)
| Day | Screen | Must show |
|---|---|---|
| 7 | Directory, invitations, acknowledgement | No private leaks; exact rules version |
| 8–9 | Submit report, evidence | Title, category, asset, impact, steps, evidence; limit 3 open reports for new researchers; progress, scan status, retry |
| 10–11 | Report detail, triage | Status timeline, allowed actions only; internal notes clearly labelled; CVSS 4.0 with reasoning; duplicate, spam |
| 12 | Rewards | Proposed, approved, rejected, paid; approver MFA; no payments |
| 13 | Notifications | Read state, preferences |
| Later | Timers, disclosure, disputes | First reply 3, triage 10, reward 10 business days; fix 15/30/60/90; dispute within 14 days |

## 11. Accessibility and performance
- WCAG 2.2 AA; check contrast **over blobs**. One H1 per page, skip link, landmarks, keyboard use.
- Targets at least 44px on mobile. No sideways scroll at 360, 768, 1280px.
- Server components by default. Client only for header menu, tabs, scope check, forms. First Load JS near 103–140 kB.
- Test blur performance on a low-end phone; if slow, raise fill to 85% and remove blur below 760px.

## 12. Tasks and agent commands
Reply "Approved. Proceed." after each plan.

**Start of session**
```
Read CLAUDE.md, UI_MASTER.md, UI.md and UI_MOCKUP_SOURCE.html. Summarize rules and progress from section 13. List conflicts. Do not edit.
```
| Task | Command |
|---|---|
| G0 | `Do G0: compare the current UI with UI_MASTER.md and list every change needed. No edits.` |
| G1 | `Do G1: tokens, fonts, glass, blobs, motion and @sentinel/ui restyle (section 2). Plan first.` |
| G2 | `Do G2: header, mobile menu, footer (section 5). Plan first.` |
| G3 | `Do G3: auth, recovery, MFA pages (section 8). Keep all behavior. Plan first.` |
| G4 | `Do G4: landing sections 1–6 (sections 3 and 6). Plan first.` |
| G5 | `Do G5: landing sections 7–12. Plan first.` |
| G6 | `Do G6: information pages (section 7). Plan first.` |
| G7 | `Do G7 for the [Researcher/Organization/Admin] portal (section 9). Plan first.` |
| G8 | `Do G8: check section 11 and compare pages with the mockup. Report failures first.` |

**After each task**
```
Update tests/e2e/smoke.spec.ts for changed text without losing coverage. Run pnpm lint, pnpm typecheck, pnpm --filter @sentinel/web build, pnpm test:e2e. Show real results, screenshots at 360px and 1280px, changed files, unfinished items. Update section 13.
```
**Drift**
```
Stop. Re-read UI_MASTER.md sections 1–3. List what you added or changed that was not asked, and propose how to undo it.
```

## 13. Progress
v1 (dark hero, indigo): tasks 0–8 done 2026-12-30; last reported 5/5 E2E, 80/80 tests, 29/29 routes.
| Task | Status | Date | Notes |
|---|---|---|---|
| G0 Compare & plan | Done | 2026-12-30 | Compared current v1 UI with UI_MASTER.md v2, mockup, UI.md, and Project_Sentinel_v1.1.docx; conflicts and G1 plan reported. No UI code edited. |
| G1 Design system | Done | 2026-12-30 | Added v2 glass tokens, Manrope/Inter/JetBrains Mono via next/font, .glass/.glass-solid/tint/shape/motion CSS, AmbientBlobs component, and restyled all @sentinel/ui primitives (zero indigo in G1 files). 5/5 E2E, lint/typecheck/audit green, 29/29 routes (103–132 kB), 360px/1280px screenshots checked. |
| G2 Header & footer | Done | 2026-12-30 | Built floating glass SiteHeader (`◈ Sentinel`, 6 signed-out links, gated Platform Admin, account menu, mobile Get started + Menu), floating glass MobileMenu (Esc returns focus), and 5-column light glass SiteFooter. 5/5 E2E, lint/typecheck/audit green, 29/29 routes (103–132 kB), 360px/1280px screenshots checked. |
| G3 Auth & MFA pages | Done | 2026-12-30 | Restyled AuthLayout (3 blobs, light value panel, max 460px glass card), /signup dual arch chooser (Company peri / Researcher mint), /login ("Sign in"), /verify-email & /reset-password (?token= prefill), /forgot-password, /mfa, /account/security. Caught & fixed Tailwind `base` -> `canvas` color collision with `text-base`. 5/5 E2E, lint/typecheck/audit green, 29/29 routes (103–132 kB), 360px/1280px screenshots checked. |
| G4 Landing (1–6) | Done | 2026-12-31 | Built Landing `/` sections 1–6 as pure Server Components (`161 B` route / `107 kB` First Load JS): Hero + SEN-042/floating reply, 3 arches, peach slanted band + 6 hexagons, 4 moments, cut-corner checklist + all 12 diamond statuses, 3 public/disclosure tickets (replaced private Ledgerly with public Kestrel Cloud), `"Planned"` notices. Fixed `.scroll-reveal` opacity-0 hide and `AmbientBlobs` `fixed` -> `absolute` positioning. 5/5 E2E, lint/typecheck/audit green, 360px/1280px full-page screenshots verified. |
| G5 Landing (7–12) | Done | 2026-12-31 | Built Landing `/` sections 7–12 (`ScopeCheckCard`, `WorkspacePreviewSection` using `Tabs`, stepped `RewardsLadderCard`, `ResponseTargetsCard` rings `3/10/10`, cut-corner `TestingRulesCard`, `PrivateStaysPrivateSection`, 4 `250px` role circles, native `<details>` FAQ, peach `FinalActionSection`), linked tickets to `/#inside`, distributed 10 public blobs across full height, deleted unused `landing-how-it-works.tsx`. 5/5 E2E, lint/typecheck/audit green, `/` First Load JS `118 kB` (`29/29` routes `103–133 kB`), 360px/1280px screenshots checked. |
| G6 Info pages | Done | 2026-12-31 | Built shared `InfoPageHero` and rebuilt `/for-researchers`, `/for-organizations`, and `/security` reusing v2 glass landing components (`107 kB` First Load JS each, verified controls only, zero certifications). 5/5 E2E, lint/typecheck/audit green, 360px/1280px screenshots checked. |
| G7 Portals | Done | 2026-12-31 | Restyled Researcher/Organization/Admin portals (`AmbientBlobs variant="portal"`, `bg-white/75` panels, `rounded-[14px] min-h-[48px]` CTAs, `text-link`, light JSON preview replacing `bg-navy`, mono DNS/file box, `tint-peri` active version + Active/Read-only badges, amber glass `X-Admin-Reason` box) and added `< 860px` `PortalShell` drawer (`bg-white/95`, `Escape` restores focus). Zero navy/indigo or invalid Tailwind opacity left. `audit`/`lint`/`typecheck`/clean build (`29/29` routes, `103–133 kB`) green; all 7 `360px`/`1280px` screenshots inspected & drawer fixed; **6/6 E2E passed** (`32.9s`) after adding `connect_timeout=15` to local `.env` `DATABASE_URL` and remote-DB timeouts in test 6; 6 synthetic E2E users cleaned up. |
| G8 Quality & compare | Done | 2026-12-31 | Fixed blob contrast (`opacity: 0.78` on `.blob-drift`/`.blob-static`, muted >= `4.63:1`), removed transitional `navy`/`navy-raised`/`navy-link` aliases, raised mobile targets to `>= 44px` (`Button sm`, portal filters/switcher/checkbox, footer & hero link), added `scroll-mt-24` on `/` anchors (`25px` clearance), kept `360px` reward ranges right-aligned, right-aligned `[Company \| Researcher]` tabs via `Tabs.header`, added skip-link + ArrowLeft/ArrowRight E2E checks, and applied §11 mobile blur fallback (`@media (max-width: 760px)` 85% white, no blur; p95 `166.6ms` → `116.6ms`, fps `25.7` → `27.7` at 6× CPU). Zero navy/indigo, zero invalid TW3 opacity, zero bare `<44px` targets. `audit`/`lint`/`typecheck`/clean build (`29/29`, `103–133 kB`), **6/6 E2E** (`42.3s`), `360`/`768`/`1280` screenshots verified, E2E user cleaned up. |
| Blue & White Theme | Done | 2026-12-31 | Migrated entire app (tokens, `@sentinel/ui`, header/footer with `/login?next=/organization`, all public/info pages, auth/recovery/MFA, Researcher/Organization/Admin portals) to `#F4F7FC`/`#14213D`/`#46557A`/`#2B4FA8` palette, brand gradient `#776CD9 -> #5B87C4 -> #2A8FA0`, 5 cool tints (removed peach/sand/pink/yellow/green panel tints), static radial-gradient shapes, `blur(12px)` glass with solid white fallback, calm solid white portals, distinct status/severity colors, logo unchanged. |
| Typography Upgrade | Done | 2026-12-31 | Upgraded self-hosted `next/font/google` stack from Manrope/Inter/JetBrains Mono to **Bricolage Grotesque** (display/headings), **Instrument Sans** (body/UI), and **IBM Plex Mono** (code/tokens/IDs) with `font-size-adjust: from-font`, `font-optical-sizing: auto`, and `tabular-nums` on monospace; kept strict `font-src 'self'` CSP. |

## 14. CLAUDE.md decision log line
`2026-12-30: UI follows UI_MASTER.md v2 (glass). Restyle and matching smoke test updates approved.`
`2026-12-31: Blue-and-white visual theme approved across all pages and portals (#F4F7FC canvas, #14213D/#46557A text, #2B4FA8/#213E86 primary/links, #776CD9->#5B87C4->#2A8FA0 gradient restricted to step markers/final CTA border/small accents, 5 cool panel tints, radial-gradient background shapes, blur(12px) glass with solid white fallback, calm solid white portals, preserved status/severity colors, logo unchanged).`
`2026-12-31: Upgraded project typography via next/font/google from Manrope/Inter/JetBrains Mono to Bricolage Grotesque (display/headings), Instrument Sans (body/UI), and IBM Plex Mono (code/tokens/IDs) per user approval.`
