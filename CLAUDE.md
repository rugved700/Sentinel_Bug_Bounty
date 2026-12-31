# Project Sentinel: build rules

Source: Project Sentinel plan v1.1. Read this whole file before any task.
Project Sentinel is a commercial, multi-tenant SaaS for bug bounty and vulnerability disclosure programs.
It manages authorized research. It is NOT a scanner, exploit marketplace or permission to test systems.

## 1. Working rules for the AI
1. Build only what the current task asks for, and only if it is in MVP scope (section 3) and the current phase (section 12).
2. If a request is outside scope or conflicts with this file, stop, say which rule it breaks, and ask. Change this file first only if the owner approves.
3. No extra features, services, libraries, abstractions or refactors "for later". Ask before adding any dependency.
4. If something is not decided here (section 13), ask. Do not guess.
5. Before coding, state the module, files to change and tests. After coding, report what was done, what was tested and what remains.
6. Never claim tests passed unless they were run.
7. After every completed day, bug fix, or security check, immediately update all affected .md files (CLAUDE.md, DAILY_PLAN.md, README.md, and relevant docs/ files) so documentation stays synchronized with the code. Keep DAILY_PLAN.md Progress entries to one short line each (including security audits): `- **Day N / Audit:** Finished: ... | Not finished: ... | Problems: ...` — required summary only, putting full audit details in `docs/security/security-baseline-and-audits.md`.

## 2. Stack and architecture (fixed)
- Modular monolith: one NestJS REST API plus a separate NestJS worker. No microservices.
- TypeScript everywhere. Next.js + React, Tailwind + shadcn/ui.
- PostgreSQL (Lakebase Postgres on Neon; pooled DATABASE_URL + direct DATABASE_URL_UNPOOLED) + Prisma (reviewed SQL migrations where needed). Redis + BullMQ.
- Private S3-compatible storage. REST `/api/v1` with OpenAPI.
- Jest, Supertest, Playwright. Docker, GitHub Actions, infrastructure as code. OpenTelemetry and error reporting.

```
apps/      web/  api/  worker/
packages/  domain/ (rules shared by api and worker)  contracts/  config/  ui/
infra/  docs/ (product, architecture, adr, security, runbooks)  tests/e2e/
```

Modules: Identity & Access, Organizations & Tenancy, Researcher Profiles, Programs, Reports, Triage, Rewards, Notifications, Moderation, Audit.

- Controllers: validate input, get auth context, call a use case, map response.
- Application services orchestrate; domain services enforce invariants; repositories handle persistence.
- Modules talk through exported interfaces or events, never another module's repository or tables.
- Related writes use one transaction. Use an outbox where losing an event matters.
- Jobs are idempotent, retry-safe and observable.

## 3. MVP scope
- Registration, email verification, login/logout, password recovery. MFA for platform operations, organization owners/admins and reward approvers.
- Researcher profile (public and private fields separated). Organization workspace, verification, basic roles.
- Asset ownership verification before publication.
- Public and private programs: draft, review, publish, pause, close. Invitations and eligibility.
- Versioned scope, exclusions, rules, safe-harbor text, reward policy. Acknowledgement of the exact active version before submission.
- Structured reports, private evidence, triage inbox, comments, information requests, duplicates, spam, CVSS 4.0.
- Researcher-organization conversation, separate from internal notes.
- Reward proposal, approval and payment-status tracking.
- In-app and email notifications, response timers, disclosure rules, audit, basic moderation and disputes, basic analytics.

## 4. DO NOT BUILD
- Automated scanning, asset discovery, autonomous exploitation.
- Payment processing, fund custody, crypto payouts.
- Automatic public disclosure.
- Native mobile apps, SAML/SSO, custom roles.
- Billing, subscription limits, webhooks, API keys, integrations (release 1.2).
- Advanced RBAC, rich reputation, advanced dashboards, exports (later).

## 5. Roles
- Researcher: own profile and reports; public programs; private ones only when eligible.
- Owner/admin: organization settings, members, programs.
- Program manager: assigned programs, scope, reports.
- Triage analyst: assigned reports and allowed transitions.
- Reward approver: reward approval and payment status.
- Platform operations: privileged access only with a recorded reason and audit.

## 6. Report states
SUBMITTED, TRIAGE, NEEDS_INFORMATION, ACCEPTED, RESOLVED, DUPLICATE, REJECTED, INFORMATIVE, OUT_OF_SCOPE, SPAM, WITHDRAWN, DISPUTED.
"Closed" below means REJECTED, DUPLICATE, INFORMATIVE, OUT_OF_SCOPE or SPAM.

| From | To | Who |
|---|---|---|
| SUBMITTED | TRIAGE, SPAM | Triage analyst, program manager |
| SUBMITTED, TRIAGE, NEEDS_INFORMATION | WITHDRAWN | Reporting researcher |
| TRIAGE | NEEDS_INFORMATION, ACCEPTED, or any closed state | Triage analyst, program manager |
| NEEDS_INFORMATION | TRIAGE | Automatic on researcher reply |
| ACCEPTED | RESOLVED | Program manager |
| RESOLVED, closed | DISPUTED | Researcher, within 14 days |
| DISPUTED | TRIAGE or previous state | Platform operations, second reviewer |
| RESOLVED | TRIAGE | Program manager, with reason |

Any other transition is rejected. Each one is permission-checked, timestamped and audited.
Report, reward and disclosure status are separate. Reward: PROPOSED, APPROVED, REJECTED, PAID.

## 7. Core entities
User, ResearcherProfile, Organization, OrganizationMembership, Program, ProgramVersion, ProgramAsset/ScopeRule, AssetVerification, ProgramEligibility, Report, ReportStatusHistory, ReportComment, EvidenceFile, Reward, Notification, AuditEvent, Dispute/ModerationCase.

## 8. Security rules (never skip)
- Authorize every object server-side; deny by default. Never trust tenant IDs from the browser.
- Every tenant-owned row has an organization ownership path. Evaluate PostgreSQL RLS.
- Private programs must not leak through list, detail, search, notifications, export, API or error differences.
- Evidence: upload intent, permission and type/size check, short-lived upload URL to quarantine, worker checksum and malware scan, only clean files downloadable through short-lived signed URLs as attachments with nosniff.
- Audit is append-only. Never silently delete reports.
- No secrets or sensitive report data in code or logs. Secure sessions, CSRF protection, rate limits, input validation.
- Timestamps in UTC; currency as ISO 4217 with safe decimal or minor units.

## 9. Product rules
- Unverified assets cannot be published. Domains: DNS TXT or file check. Other assets: manual review.
- Reports need reproduction steps and verifiable evidence. New researchers: 3 open reports per program. A human confirms duplicates; no auto-rejection for suspected AI use.
- Business days: first response 3, triage 10, reward decision 10 after acceptance. Fix: Critical 15, High 30, Medium 60, Low 90. Missed target: remind, then escalate.
- Disclosure needs both parties' written agreement unless program rules or law say otherwise. Default window 90 days after acceptance. Remove personal data and secrets first.

## 10. UX
Portals: Researcher, Organization, Platform Admin, plus public site. Show the acknowledged rules version and who can see a report. Show scan status. Never rely on color alone. Target WCAG 2.2 AA.

## 11. Definition of done
- In scope, follows module boundaries, authorization enforced.
- Unit and API tests, including cross-tenant and wrong-role tests.
- Lint, typecheck, tests and migration check pass. Docs updated if behavior changed.
- Beta targets: 99.5% availability, common reads p95 under 500 ms, RPO 1 hour, RTO 8 hours, no unaccepted critical/high findings.

## 12. Phases (update the marker)
**CURRENT PHASE: 3-Week Core Demo — Day 6 Complete & Security-Hardened (order of work governed by DAILY_PLAN.md)**
- 0: Discovery: interviews, PRD, permission matrix, prototypes.
- 1: Repo, CI, identity with MFA, organizations, permissions, audit base.
- 2: Programs, asset verification, versioned scope, invitations, acknowledgement.
- 3: Reports, evidence, triage, severity, duplicates, quality controls, timers.
- 4: Notifications, moderation, verification, disputes, rewards, analytics.
- 5: Security, accessibility, performance, restore test, pilot.

A Phase 1 technical skeleton and staging proof of concept may start during discovery, after permission design review.

## 13. Not decided yet (ask the owner)
Cloud provider and region (post-demo), production email and malware-scan providers, first market, commercial pricing, data retention periods, final brand/trademark name. (3-week core demo decisions are recorded in section 14.)

## 14. Decision log
Add one line per approved change: date, decision, reason.
- 2026-12-28: Follow the order of work in DAILY_PLAN.md (3-week core demo) instead of section 12. All other rules apply. Reason: owner asked for a 3-week build.
- 2026-12-28: Auth uses server-side sessions in secure HttpOnly cookies (with CSRF protection) and TOTP (RFC 6238) for MFA; privileged roles (platform operations, organization owners/admins, reward approvers) must enroll MFA before executing privileged actions. Reason: owner approved Day 1 auth and MFA proposal.
- 2026-12-28: Keep fixed PostgreSQL + Prisma and NestJS modular monolith + worker stack (AWS Amplify rejected as unsuitable for relational database, worker, and vulnerability security model); run PostgreSQL (host port 5433 to avoid local port 5432 conflict), Redis, MinIO, Mailpit, and ClamAV in Docker Compose locally and defer cloud hosting until after the 3-week demo. Reason: owner approved continuing with the original plan.
- 2026-12-28: Use pnpm workspaces (@sentinel/* scope via corepack) without Turborepo/Nx, local Git with GitHub Actions CI, and core fixed-stack packages only (Next.js, React, Tailwind, shadcn/ui, NestJS, Prisma, BullMQ/ioredis, Jest, Supertest, Playwright); defer OpenTelemetry/Sentry SDK packages until post-demo hardening. Reason: owner approved lean baseline tooling.
- 2026-12-28: Resolve cross-document conflicts per CLAUDE.md: enforce 12 distinct report states (including DISPUTED in backend state machine while Dispute UI stays deferred), support DNS TXT, HTTP file check, and manual review for asset verification, enforce 3 open reports per program for new researchers without rich reputation scoring, use domain/contact proof for organization verification, and require Platform Operations review before publishing public programs. Reason: owner approved recommended conflict resolutions.
- 2026-12-28: Switch database from local Docker PostgreSQL to Lakebase Postgres on Neon (isolated project-sentinel in org RD, Prisma url + directUrl, synthetic demo data only, keeping NestJS auth/sessions/RBAC and keeping Redis/MinIO/Mailpit/ClamAV in Docker Compose for when needed). Reason: owner requested using Neon across the project before Day 2.
- 2026-12-28: Approve adding class-validator and class-transformer to apps/api for NestJS ValidationPipe input validation; use Node built-in node:crypto (scrypt, SHA-256, timingSafeEqual) for Day 2 auth cryptography. Reason: owner approved Day 2 libraries and build.
- 2026-12-28: Complete Day 1–2 security and runtime audit: upgrade Next.js (15.5.31), PostCSS (8.5.35), BullMQ (6.9.3), and pnpm overrides (0 pnpm audit CVEs); enforce OWASP response headers, 415 JSON-only write guard, 64kb body cap (NestJS useBodyParser), credential-redacting exception filter, constant-time register/login scrypt hashing, session-fixation revocation, bounded per-IP/per-email rate limits, and 127.0.0.1 Docker port bindings. Reason: owner requested full Day 1–2 error and security audit.
- 2026-12-28: Require updating all affected Markdown documentation files immediately after every completed build day and every security/bug check. Reason: owner instruction to keep .md files continuously maintained.
- 2026-12-29: Complete Day 3 security, bug, and error audit before Day 4: UUID validation inside `OrgRoleGuard`, `SUSPENDED` org rejection (`403`), transactional last-`owner_admin` protection on `upsertMembership`, per-user rate limiting on MFA and member-add routes, explicit CORS `allowedHeaders`, `Pragma: no-cache` on org routes, expanded audit metadata redaction/bounds, and TOTP non-negative integer step guard (`51/51` tests, `0` CVEs). Reason: owner requested pre-Day-4 security check.
- 2026-12-29: Complete Day 4: `ResearcherProfilesModule` (strict public/private separation + reserved handle & https URL validation), org verification proof & `ModerationModule` (`ORGANIZATION_VERIFICATION_PORT`, MFA + `X-Admin-Reason` + audit), fail-closed local demo `/auth/dev-outbox`, Neon migration `20261229010000_day4_profiles_org_verification`, and Next.js portals (`/`, `/auth`, `/researcher`, `/organization`, `/admin`) with `0` new deps (`59/59` tests, `0` CVEs). Reason: owner requested Day 4 build.
- 2026-12-29: Complete Day 4 security, bug, and error audit: rate-limit public profile lookup/writes and verification-request, reject IP/internal URLs and control chars, require `?email=` on gated `dev-outbox`, bound admin org queue (`1..100`) & guard `P2025`, prioritize live CSRF cookie & clear client state on logout, and add Next.js `CSP`/`COOP` headers (`62/62` tests, `0` CVEs). Reason: owner requested Day 4 security check.
- 2026-12-30: Complete Day 5: `ProgramsModule` (program drafts, assets, DNS TXT, SSRF-safe HTTP file check with private IPv4/IPv6 block & `redirect: 'error'`, manual review queue via `ASSET_VERIFICATION_ADMIN_PORT`, unverified-asset publish preflight gate), Neon migration `20261230000000_day5_programs_and_assets`, and Organization/Admin UI updates with `0` new deps (`69/69` tests, `0` CVEs). Reason: owner requested Day 5 build.
- 2026-12-30: Complete Day 5 security, bug, and error audit: replace `fetch` with IP-pinned `https.request` (eliminating DNS rebinding TOCTOU), normalize dotted-tail IPv6 & block NAT64/6to4/test-net/site-local ranges, add `MAX_ASSETS_PER_PROGRAM = 100`, block `MANUAL_REVIEW` downgrade of verified assets, rate-limit `publish-preflight`, cap in-memory attempts, clear cross-org UI state, and add a11y row labels (`73/73` tests, `0` CVEs). Reason: owner requested Day 5 security check.
- 2026-12-30: Complete Day 6: immutable `ProgramVersion` scope/rules snapshots (PostgreSQL `BEFORE UPDATE` trigger `program_versions_immutable`), program lifecycle (`submit-review`, `publish`, `pause`, terminal `close`), mandatory Platform Ops review for `PUBLIC` programs (`AdminProgramsController` + `PROGRAM_REVIEW_ADMIN_PORT`), Neon migration `20261230010000_day6_program_versions_lifecycle`, and Organization/Admin UI updates with `0` new deps (`76/76` tests, `0` CVEs). Reason: owner requested Day 6 build.
- 2026-12-30: Complete Day 6 security, bug, and error audit: atomic conditional `expectedFromStatus` status transitions (`409`), `P2002` version conflict handling (`409`), `MAX_VERSIONS_PER_PROGRAM = 100`, readiness check on live `PUBLISHED` version creation, block `verifyAsset` on `CLOSED` programs, rate-limit admin review/asset mutations, and fix UI version state flash/cleanup (`77/77` tests, `0` CVEs). Reason: owner requested Day 6 security check.
- 2026-12-30: Complete full Days 1–6 security, component, feature, and bug audit: added secret-free auth lifecycle audit events (`verify`/`login`/`logout`/`password reset`), remaining-TTL & `revokedAt`-guarded CSRF rotation, rate limits on org/member/draft/admin-audit routes, API/worker bootstrap credential redaction (`postgresql`/`postgres`/`redis`/`rediss`), `minio-init` `no-new-privileges:true`, CI `pnpm audit --audit-level=high` gate, `OrganizationWorkspace` double-submit `busy` guards, updated header badge & E2E smoke routes (`80/80` tests, `0` CVEs, clean live `200` checks). Reason: owner requested full Days 1–6 audit.
- 2026-12-30: Upgrade frontend architecture and `@sentinel/ui` design system before Day 7: approved adding `clsx`, `tailwind-merge`, `class-variance-authority`, and `lucide-react` (`0` CVEs, `659` deps); added `Button`, `Card`, `Input`/`Textarea`/`Select`/`Label`, `AlertBanner`, accessible `Tabs`, native `<dialog>` `ConfirmDialog`, `DataTableWrapper`, `PortalShell`, `PageHeader`, `MetricCard`, and `EmptyState`; redesigned `/`, `/auth`, and split `/researcher`, `/organization`, and `/admin` into 12 sidebar-driven sub-routes with confirmation modals on destructive actions. Reason: owner approved upgrading frontend structure and design before Day 7.
- 2026-12-30: Fix frontend & API performance bottlenecks: exposed ESM source entry in `packages/ui/package.json` (`sideEffects: false`) + `optimizePackageImports: ['lucide-react', '@sentinel/ui']` (removed full `935 KB` CJS `lucide-react` bundle; First Load JS dropped from `388–398 kB` to `108–130 kB`, `next build` compile `38.6s` → `5.0s`), enabled `next dev --turbopack`, switched Organization Portal to lazy per-tab loaders (deriving `selectedOrg` from `GET /organizations`), added non-blocking Neon pool warmup in `PrismaService`, and eliminated redundant sequential DB round-trips in `OrganizationsService`/`PrismaOrganizationRepository`/`ProgramsService` (passing `request.tenantContext.organization`, parallel `Promise.all` reads, direct `update` catching `P2025`). Reason: owner reported very slow navigation/loading and 100–1000+ ms API responses.
- 2026-12-30: Migrate Neon demo project from `aws-us-east-2` (`bitter-night-33316344`, deleted) to Singapore `aws-ap-southeast-1` (`wispy-sea-25285957`, `project-sentinel-sg`), enable TypeScript `incremental: true` in `packages/config/tsconfig/node.json`, parallelize `build:packages`, and add `pnpm start:demo` for instant precompiled UI navigation (`80/80` tests passing; live API/Neon test suite cut from `136.8s` → `70.0s`, cold start `4,100 ms` → `1,950 ms`). Reason: owner approved Option 1 to speed up dev startup and DB latency.
- 2026-12-30: UI follows UI_MASTER.md v2 (glass). Restyle and matching smoke test updates approved.
- 2026-12-31: Blue-and-white visual theme approved across all pages and portals (#F4F7FC canvas, #14213D/#46557A text, #2B4FA8/#213E86 primary/links, #776CD9->#5B87C4->#2A8FA0 gradient restricted to step markers/final CTA border/small accents, 5 cool panel tints, radial-gradient background shapes, blur(12px) glass with solid white fallback, calm solid white portals, preserved status/severity colors, logo unchanged).
- 2026-12-31: Upgraded project typography via next/font/google from Manrope/Inter/JetBrains Mono to Bricolage Grotesque (display/headings), Instrument Sans (body/UI), and IBM Plex Mono (code/tokens/IDs) per user approval.
