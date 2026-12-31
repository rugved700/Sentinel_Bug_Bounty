# Project Sentinel: 3-week build plan (15 working days)

**Goal:** a working core demo. It is NOT ready for real vulnerability reports or real customers.
CLAUDE.md rules still apply. For these 3 weeks, this file sets the order of work instead of the phases in CLAUDE.md section 12.

## Daily prompt (copy, change the day number)
> Read CLAUDE.md and DAILY_PLAN.md. Do Day N only. Show me your plan and wait for approval. After building, run the tests, show the results and list anything unfinished. Update all affected .md files.

## Decisions to confirm on Day 1 (proposed)
- Auth: server-side sessions in secure HTTP-only cookies; TOTP for MFA.
- Database: Lakebase Postgres on Neon (isolated project-sentinel; pooled DATABASE_URL + direct DATABASE_URL_UNPOOLED for Prisma; synthetic demo data only).
- Local services (Docker Compose, started when needed): Redis, MinIO (storage), Mailpit (email), ClamAV (malware scan); optional local Postgres under local-db profile.
- Cloud hosting: decide later.

## Week 1: foundation and programs
| Day | Build | Done when | Status |
|---|---|---|---|
| 1 | Confirm decisions, monorepo, web/api/worker skeletons, Docker services, CI | All apps start; CI passes | Done (Day 1) |
| 2 | Registration, email verification, login, logout, password reset | Auth tests pass | Done (Day 2) |
| 3 | MFA, organizations, memberships, roles, permission checks, audit base | Cross-tenant and wrong-role tests pass | Done (Day 3) |
| 4 | Researcher profile, organization verification by admin, web screens for days 2–4 | A verified organization can be set up in the browser | Done (Day 4) |
| 5 | Program drafts, assets, asset verification (DNS TXT, manual review) | Unverified asset cannot be published | Done (Day 5) |

## Week 2: publish and report
| Day | Build | Done when | Status |
|---|---|---|---|
| 6 | Versioned scope and rules, review, publish, pause, close | Old versions stay unchanged | Done (Day 6) |
| 7 | Public directory, private invitations, eligibility, rules acknowledgement | Private programs do not leak | Pending |
| 8 | Report submission, open-report limit, state machine and history | Every allowed and forbidden transition is tested | Pending |
| 9 | Evidence upload: quarantine, scan, signed download | Only clean files can be downloaded | Pending |
| 10 | Triage inbox, assignment, comments, internal notes, information requests | Researcher can never see internal notes | Pending |

## Week 3: finish the flow
| Day | Build | Done when | Status |
|---|---|---|---|
| 11 | CVSS 4.0 severity (ask before adding a library), duplicates, spam | Reasoning is recorded | Pending |
| 12 | Reward proposal, approval, payment status | Only approvers with MFA can approve | Pending |
| 13 | In-app and email notifications for key events | Jobs are safe to retry; no sensitive data in emails | Pending |
| 14 | End-to-end tests of the whole journey, security review of access and uploads | Critical findings fixed | Pending |
| 15 | Fix bugs, seed demo data, write setup guide, run demo | A new machine can run it from the guide | Pending |

## Left for later
Disputes and moderation screens, response timers and escalation, disclosure workflow, analytics, accessibility audit, backup and restore tests, production deployment, independent penetration test, pilot.
Before real users, all of these and the rest of the MVP in CLAUDE.md must be done, plus legal review.

## If a day runs late
Move the unfinished work to the next day and drop screen polish first. Never drop permission checks or tests.

## Progress
Add one short line after each day or security audit (`Finished | Not finished | Problems` — required info only):
- **Day 1:** Finished: Monorepo, shared packages, `web`/`api`/`worker` skeletons, Prisma baseline, Docker Compose config, CI. | Not finished: Live Docker run & Playwright browsers (deferred). | Problems: Fixed Corepack `pnpm@9.15.9` pin & Windows `pnpm` shim.
- **Day 2:** Finished: Neon Postgres link, registration, email verification, login, logout, password reset (`22/22` tests). | Not finished: Live SMTP delivery (deferred to Docker/Day 13). | Problems: Fixed `auth-context` import & dynamic repo factory.
- **Day 1–2 Security Audit:** Finished: Patched 50 dependency CVEs to 0, added OWASP headers, `415`/`413` body guards, safe error filter, auth timing/fixation/rate-limit hardening, localhost Docker ports (`31/31` tests). | Not finished: None in Day 1–2 scope. | Problems: Fixed `effect@^3.22.1` override, `413`/`400` filter status, `useBodyParser` strict-pnpm import & Windows `pnpm dev` filter.
- **Day 3:** Finished: RFC 6238 TOTP MFA (AES-256-GCM + replay protection), orgs/memberships/RBAC guards, `platform_operations` reason guard, append-only `AuditEvent` DB trigger, and pre-Day-4 security hardening (`51/51` tests, `0` CVEs, 0 new deps). | Not finished: Profiles, admin org verification, and UI screens (Day 4). | Problems: Fixed UUID guard-before-pipe `500`, per-user MFA rate limits, `upsertMembership` owner-demotion bypass, and `SUSPENDED` org checks.
- **Day 4:** Finished: Separated public/private `ResearcherProfile`, org verification proof & admin `ModerationModule`, fail-closed `dev-outbox`, Neon migration `20261229010000`, web screens (`/`, `/auth`, `/researcher`, `/organization`, `/admin`), and Day 4 security hardening (`62/62` tests, `0` CVEs, 0 new deps). | Not finished: Program drafts & asset verification (Day 5). | Problems: Hardened URL/control-char checks, public/proof rate limits, bounded admin queue, CSRF/state cleanup, and `P2025` race.
- **Day 5:** Finished: Program drafts, assets, DNS TXT / IP-pinned SSRF-safe HTTP file / manual asset verification (`ProgramsModule` + `AdminAssetsController`), publish-readiness gate, Neon migration `20261230000000`, Organization/Admin UI updates, and Day 5 security hardening (`73/73` tests, `0` CVEs, 0 new deps). | Not finished: Versioned scope, rules, review & publish lifecycle (Day 6). | Problems: Fixed DNS-rebinding TOCTOU, NAT64 dotted-tail IPv6 SSRF, asset caps, verified-asset downgrade, and cross-org UI state reset.
- **Day 6:** Finished: Immutable `ProgramVersion` snapshots (Neon DB `BEFORE UPDATE` trigger), atomic lifecycle transitions, `AdminProgramsController`, Neon migration `20261230010000`, Day 6 security hardening, multi-page `@sentinel/ui` portal redesign (`14` routes), and perf optimization + Singapore Neon (`wispy-sea-25285957`, `108–130 kB` First Load JS, Turbopack/`start:demo`, `80/80` tests in `70s`, `0` CVEs). | Not finished: Public directory, private invitations, eligibility & rules acknowledgement (Day 7). | Problems: Fixed `935 KB` CJS icon bundling, eager org waterfalls, US-East RTT, and TOCTOU races.
- **Frontend Security Hardening:** Finished: Added `input-security.ts`, strict allowlists/`maxLength` on all forms, `api-client.ts` path/cookie/header/64KB/20s guards, `isRenderableHttpsUrl` link defense, upgraded anti-malware CSP & CORP headers, and E2E SQLi/XSS/CSP test (`7/7` E2E, `0` CVEs, `29/29` routes, `103–138 kB`). | Not finished: Day 7 program directory & Day 9 ClamAV upload scanning. | Problems: Fixed ESLint `URL` import in `next.config.mjs`; 4 live Neon API suites hit Prisma 5s tx timeout remotely (API unchanged).
