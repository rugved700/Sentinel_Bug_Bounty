# Project Sentinel

**Multi-Tenant Bug Bounty & Vulnerability Disclosure Management Platform**

![Status](https://img.shields.io/badge/status-Day%206%20Complete%20%26%20Hardened-blue)
![Audit](https://img.shields.io/badge/pnpm%20audit-0%20vulnerabilities-15803d)
![Architecture](https://img.shields.io/badge/architecture-Modular%20Monolith%20%2B%20Worker-0f766e)
![Language](https://img.shields.io/badge/language-TypeScript-3178c6)
![Stack](https://img.shields.io/badge/stack-Next.js%20%7C%20NestJS%20%7C%20PostgreSQL%20%7C%20Redis%20%7C%20S3-1e293b)
![Tests](https://img.shields.io/badge/tests-80%2F80%20passing-15803d)

> [!IMPORTANT]
> Project Sentinel manages the **authorized** vulnerability research lifecycle — it is **not** an automated scanner, exploit marketplace, fund-custody/payment processor, or blanket authorization to test systems. Authorization comes strictly from each program's published scope and rules.
>
> **Current Repository Status:** **Day 6 Complete & Security-Hardened** for the **15-working-day core demo** ([DAILY_PLAN.md](./DAILY_PLAN.md)). The monorepo, CI, **Lakebase Postgres on Neon** migrations, hardened auth, **RFC 6238 TOTP MFA**, **Organizations & RBAC**, **Researcher Profiles**, **Admin Organization Verification**, **Programs, Asset Verification, Immutable Versioned Scope & Atomic Lifecycle** (PostgreSQL trigger `program_versions_immutable`, review, publish, pause, close), **append-only `AuditEvent`**, and **Next.js multi-page SaaS portals** (`/`, `/auth`, `/researcher/{,private-details,public-preview}`, `/organization/{,programs,members,audit}`, `/admin/{,assets,programs,audit}`) backed by `@sentinel/ui` (`Button`, `Tabs`, native `<dialog>` `ConfirmDialog`, `PortalShell`, `DataTableWrapper`) are active with **0 `pnpm audit` vulnerabilities** and **80/80 passing tests** (including all 5 live Neon integration suites). The 3-week core demo is **not** ready for real customers or live vulnerability reports until post-demo hardening, independent penetration testing, and legal review are complete.

---

## Table of Contents

- [Vision, Core Principles & Scope](#vision-core-principles--scope)
- [Portals & Roles](#portals--roles)
- [System Architecture & Module Boundaries](#system-architecture--module-boundaries)
- [Implemented API Endpoints (Through Day 3)](#implemented-api-endpoints-through-day-3)
- [Technology Stack & Local Service Ports](#technology-stack--local-service-ports)
- [Domain Workflows & Security Model](#domain-workflows--security-model)
- [Target Monorepo Structure](#target-monorepo-structure)
- [Local Setup & Commands](#local-setup--commands)
- [15-Day Build Plan & Governance](#15-day-build-plan--governance)
- [Reference Documents](#reference-documents)

---

## Vision, Core Principles & Scope

Organizations frequently handle security reports across scattered email threads and spreadsheets, while ethical researchers need clear authorization, scope boundaries, and predictable communication. Project Sentinel provides a structured, auditable, multi-tenant platform connecting organizations and researchers around explicitly scoped bug bounty and vulnerability disclosure programs (VDPs).

### Core Product & Security Principles

1. **Authorization First:** Scope, exclusions, rules, and safe-harbor text are versioned and explicitly acknowledged before any report is submitted.
2. **Confidential by Default:** Reports, evidence files, and private programs are private by default and never leak across unauthorized paths.
3. **Strict Tenant Isolation:** Every tenant-owned record traces to an explicit organization ownership path; browser-supplied tenant IDs are never trusted.
4. **Human Accountability:** Triage, severity assessment, duplicate confirmation, reward approval, and disclosure decisions are attributable to authorized humans and recorded in an append-only audit log.
5. **Quarantined Evidence Handling:** All uploaded attachments land in private quarantine storage, are checksummed and malware-scanned by a background worker, and are served only when clean through short-lived signed attachment URLs.
6. **Incremental Modular Monolith:** One NestJS REST API plus one separately deployed NestJS background worker sharing pure domain rules and contracts. No microservices.

### Scope Matrix

| Category | Capabilities |
| :--- | :--- |
| **3-Week Core Demo (Days 1–15)** | Registration, email verification, login/logout, password recovery; **TOTP MFA** for privileged roles; researcher profiles (public/private field separation); admin-verified organization workspaces & RBAC; asset ownership verification (**DNS TXT, HTTP file check, manual review**); public & private programs with immutable versioned scope/rules and mandatory acknowledgement; structured reports (3 open reports max per program for new researchers); 12-state report workflow; quarantined **ClamAV**-scanned evidence pipeline; triage inbox (researcher-visible comments vs. internal notes); **CVSS 4.0** scoring with recorded reasoning; reward proposal/approval/payment-status tracking; retry-safe in-app and email notifications; append-only audit trail. |
| **Deferred Post-Demo MVP ("Left for Later")** | Dispute & moderation UI screens (backend `DISPUTED` transition is in the Day 8 state machine), business-day SLA response timers & escalations, 90-day coordinated disclosure workflow, analytics dashboards, accessibility audit, backup/restore drills, cloud deployment, independent penetration test, pilot onboarding. |
| **Explicitly Out of Scope (`DO NOT BUILD`)** | Automated vulnerability scanning, broad asset discovery, autonomous exploitation; payment processing, fund custody, or cryptocurrency payouts; automatic public disclosure; auto-rejection for suspected AI use; native mobile apps, SAML/SSO, custom roles, advanced RBAC; billing, subscription limits, webhooks, API keys, external integrations, exports; rich reputation scoring. |

---

## Portals & Roles

Project Sentinel exposes a **public site** (product overview, registration, public program discovery) alongside three authenticated portals: **Researcher Portal**, **Organization Portal**, and **Platform Operations Portal**.

| Role | Portal | Access Scope | TOTP MFA Required |
| :--- | :--- | :--- | :---: |
| **Researcher** | Researcher | Own profile and reports; public programs; private programs only when invited/eligible. | Optional |
| **Organization Owner / Admin** | Organization | Organization workspace settings, team memberships, and program configuration. | **Required** |
| **Program Manager** | Organization | Assigned programs, scope/version management, and associated reports. | Optional |
| **Triage Analyst** | Organization | Assigned/authorized reports, comments, internal notes, and permitted triage transitions. | Optional |
| **Reward Approver** | Organization | Reward review, approval/rejection decisions, and payment-status tracking. | **Required** |
| **Platform Operations** | Platform Admin | Organization/asset verification, program review, moderation, disputes, and platform audit. Every privileged action requires a recorded reason and audit event. | **Required** |

---

## System Architecture & Module Boundaries

Project Sentinel uses a **TypeScript modular monolith** with explicit module boundaries and a **separately deployed background worker**.

```mermaid
flowchart TD
    subgraph Clients["Clients (Browser — Never Trusted for Authorization)"]
        Pub["Public Site"]
        Res["Researcher Portal"]
        Org["Organization Portal"]
        Adm["Platform Admin Portal"]
    end

    Web["apps/web (Next.js + React + Tailwind)"]
    API["apps/api (NestJS REST API /api/v1 + OpenAPI)"]

    subgraph Modules["10 Domain Modules"]
        M1["Identity & Access"]
        M2["Organizations & Tenancy"]
        M3["Researcher Profiles"]
        M4["Programs"]
        M5["Reports"]
        M6["Triage"]
        M7["Rewards"]
        M8["Notifications"]
        M9["Moderation"]
        M10["Audit"]
    end

    PG[("Lakebase Postgres (Neon) + Prisma")]
    Redis[("Redis + BullMQ")]
    S3[("Private S3 Storage (MinIO)")]
    Worker["apps/worker (Separate NestJS Worker)"]
    Mail["Mailpit (Local SMTP)"]
    AV["ClamAV (Malware Scan)"]

    Pub --> Web
    Res --> Web
    Org --> Web
    Adm --> Web
    Web --> API
    API --> Modules
    Modules --> PG
    Modules --> Redis
    Modules --> S3
    Redis --> Worker
    Worker --> PG
    Worker --> S3
    Worker --> Mail
    Worker --> AV
```

### Backend Module Boundaries

| Module | Owns | Strict Boundary |
| :--- | :--- | :--- |
| **Identity & Access** | Users, server-side sessions, TOTP MFA, roles, permission policies | Does not decide program or report outcomes. |
| **Organizations & Tenancy** | Workspaces, memberships, tenant context | Never trusts tenant IDs supplied by the browser. |
| **Researcher Profiles** | Public handle/visibility and separated private identity fields | Never exposes private identity fields via public endpoints. |
| **Programs** | Program lifecycle, visibility, invitations, versioned scope & asset verification | Private program access always verifies eligibility server-side. |
| **Reports** | Report creation, ownership, attachment metadata, status history | Never serves quarantined files or bypasses triage policy. |
| **Triage** | Assignment, public comments, internal notes, state transitions, CVSS 4.0 | Does not implicitly modify reward status. |
| **Rewards** | Reward proposal, approval/rejection, payment-status tracking | Does not hold, custody, or transfer funds in MVP. |
| **Notifications** | In-app/email preferences, templates, delivery attempts | Jobs must be idempotent and leak no sensitive report data. |
| **Moderation** | Organization/asset verification, abuse cases, disputes, privileged actions | Privileged actions require a recorded reason and audit event. |
| **Audit** | Append-only audit events and authorized aggregates | Ordinary application roles cannot update or delete history. |

### Engineering Interaction Rules

- **Thin controllers:** Validate input, extract authenticated context, invoke a single use case, and map the response.
- **Layered internals:** Application services orchestrate workflows; domain services enforce invariants; repositories encapsulate persistence.
- **Strict module isolation:** Modules communicate solely through exported application interfaces or domain events — never by importing another module's repository or querying its tables directly.
- **Transactional integrity:** Related writes commit in a single database transaction (e.g., report creation + initial status history + audit event). Use an **outbox pattern** wherever losing an event matters.
- **Safe background jobs:** Worker jobs are idempotent, retry-safe, and observable so retries never duplicate rewards, comments, or emails.

---

## Implemented API Endpoints (Through Day 6)

| Method & Path | Guards / Controls | Purpose |
| :--- | :--- | :--- |
| `GET /api/v1/health` | Public | Returns service status, UTC timestamp, and the 10 registered domain modules. |
| `GET /api/docs` | Disabled in prod unless `ENABLE_SWAGGER_DOCS=true` | Interactive OpenAPI/Swagger UI for testing endpoints. |
| `POST /api/v1/auth/register` | `AuthRateLimitGuard`, JSON-only (`415`), `64kb` cap (`413`), `no-store` | Registers account with `scrypt` hash, SHA-256 verification token, enumeration-safe `202`. |
| `POST /api/v1/auth/verify-email` | `AuthRateLimitGuard`, `no-store` | Consumes single-use verification token atomically (blocks expired/reused/suspended). |
| `POST /api/v1/auth/login` | `AuthRateLimitGuard`, `no-store` | Verifies credentials, revokes prior session cookie (fixation defense), sets `HttpOnly` `sentinel_session` + `sentinel_csrf`. |
| `GET /api/v1/auth/me` | `SessionAuthGuard`, `no-store` | Returns safe user DTO incl. `mfaEnabled`, `mfaVerifiedInSession`, `isPlatformOperations`. |
| `GET /api/v1/auth/csrf` | `SessionAuthGuard`, `no-store` | Rotates and returns a fresh session-bound CSRF token. |
| `POST /api/v1/auth/logout` | `SessionAuthGuard`, `CsrfGuard`, `no-store` | Revokes current session server-side and clears cookies (`Max-Age=0` + `Expires`). |
| `POST /api/v1/auth/password/forgot` | `AuthRateLimitGuard`, `no-store` | Issues single-use 30-min reset token with enumeration-safe `200` response. |
| `POST /api/v1/auth/password/reset` | `AuthRateLimitGuard`, `no-store` | Consumes reset token, updates password, and revokes **all** active sessions in one transaction. |
| `POST /api/v1/auth/mfa/enroll` | `SessionAuthGuard`, `CsrfGuard`, `AuthRateLimitGuard`, `no-store` | Generates pending RFC 6238 TOTP secret (stored AES-256-GCM encrypted). |
| `POST /api/v1/auth/mfa/confirm` | `SessionAuthGuard`, `CsrfGuard`, `AuthRateLimitGuard`, `no-store` | Confirms TOTP enrollment (replay-protected) and elevates current session. |
| `POST /api/v1/auth/mfa/verify` | `SessionAuthGuard`, `CsrfGuard`, `AuthRateLimitGuard`, `no-store` | Step-up TOTP verification (replay-protected) to elevate current session for privileged actions. |
| `POST /api/v1/organizations` | `SessionAuthGuard`, `CsrfGuard`, `MfaVerifiedGuard`, `no-store` | Creates org + `owner_admin` membership in one transaction and audits `organization.created`. |
| `GET /api/v1/organizations` | `SessionAuthGuard`, `no-store` | Lists only organizations where caller has an active membership. |
| `GET /api/v1/organizations/:organizationId` | `SessionAuthGuard`, `OrgRoleGuard` (`org:read`), `no-store` | Gets org details (MFA enforced for `owner_admin`/`reward_approver`). |
| `PATCH /api/v1/organizations/:organizationId` | `SessionAuthGuard`, `CsrfGuard`, `OrgRoleGuard` (`org:update`), `no-store` | Updates org name/domain (`owner_admin` + verified MFA) and audits change. |
| `GET /api/v1/organizations/:organizationId/members` | `SessionAuthGuard`, `OrgRoleGuard` (`org:members:list`), `no-store` | Lists org memberships (`owner_admin` or `program_manager`). |
| `POST /api/v1/organizations/:organizationId/members` | `SessionAuthGuard`, `CsrfGuard`, `OrgRoleGuard` (`org:members:manage`), `AuthRateLimitGuard`, `no-store` | Adds verified user with org role (`owner_admin` + MFA; protects last `owner_admin`) and audits addition. |
| `PATCH /api/v1/organizations/:organizationId/members/:membershipId` | `SessionAuthGuard`, `CsrfGuard`, `OrgRoleGuard` (`org:members:manage`), `no-store` | Updates role/status safely (blocks removing last `owner_admin`) and audits update. |
| `GET /api/v1/organizations/:organizationId/audit` | `SessionAuthGuard`, `OrgRoleGuard` (`org:audit:read`), `no-store` | Reads tenant-scoped append-only audit events (`owner_admin` + verified MFA). |
| `GET /api/v1/admin/audit` | `SessionAuthGuard`, `PlatformOpsGuard`, `no-store` | Reads platform audit events (`platform_operations` + verified MFA + `X-Admin-Reason` >= 8 chars); logs its own access. |
| `GET /api/v1/researchers/me/profile` | `SessionAuthGuard`, `no-store` | Returns authenticated researcher's profile (public + private identity fields). |
| `PUT /api/v1/researchers/me/profile` | `SessionAuthGuard`, `CsrfGuard`, `AuthRateLimitGuard`, `no-store` | Creates/updates profile (blocks control chars, reserved handles, non-`https://`/IP/internal URLs) and audits handle/visibility only. |
| `GET /api/v1/researchers/public/:handle` | `AuthRateLimitGuard`, `no-store` | Returns strict allowlisted public fields only (`handle`, `displayName`, `bio`, `websiteUrl`, `createdAt`); identical `404` for missing or private profiles. |
| `POST /api/v1/organizations/:organizationId/verification-request` | `SessionAuthGuard`, `CsrfGuard`, `OrgRoleGuard` (`org:update`), `AuthRateLimitGuard`, `no-store` | Submits domain/contact proof for admin review (`PENDING_VERIFICATION` / `SUSPENDED` only; never self-verifies). |
| `GET /api/v1/admin/organizations` | `SessionAuthGuard`, `PlatformOpsGuard`, `no-store` | Lists organizations for review (`limit` clamped `1..100`; `platform_operations` + verified MFA + `X-Admin-Reason`). |
| `POST /api/v1/admin/organizations/:organizationId/verification` | `SessionAuthGuard`, `CsrfGuard`, `PlatformOpsGuard`, `no-store` | Verifies, suspends, or returns an organization to pending review with recorded reason and audit event. |
| `GET /api/v1/auth/dev-outbox` | Fail-closed (`404` unless `ENABLE_DEV_OUTBOX=true` outside prod), `AuthRateLimitGuard` | Local demo helper to load synthetic verification/reset tokens before SMTP/Mailpit wiring. |
| `POST /api/v1/organizations/:organizationId/programs` | `SessionAuthGuard`, `CsrfGuard`, `OrgRoleGuard` (`program:manage`), `AuthRateLimitGuard`, `no-store` | Creates a program draft (`DRAFT`) inside an organization. |
| `GET /api/v1/organizations/:organizationId/programs` / `/:programId` | `SessionAuthGuard`, `OrgRoleGuard` (`org:read`), `no-store` | Lists or gets programs strictly scoped to the organization. |
| `PATCH /api/v1/organizations/:organizationId/programs/:programId` | `SessionAuthGuard`, `CsrfGuard`, `OrgRoleGuard` (`program:manage`), `no-store` | Updates a draft program's name, summary, or visibility. |
| `GET /api/v1/organizations/:organizationId/programs/:programId/publish-readiness` | `SessionAuthGuard`, `OrgRoleGuard` (`org:read`), `no-store` | Evaluates whether org and all in-scope assets are verified for publishing. |
| `POST /api/v1/organizations/:organizationId/programs/:programId/publish-preflight` | `SessionAuthGuard`, `CsrfGuard`, `OrgRoleGuard` (`program:manage`), `AuthRateLimitGuard`, `no-store` | Hard publish gate: returns `400` if org or any in-scope asset is unverified. |
| `POST /api/v1/organizations/:organizationId/programs/:programId/assets` | `SessionAuthGuard`, `CsrfGuard`, `OrgRoleGuard` (`program:manage`), `AuthRateLimitGuard`, `no-store` | Adds an unverified asset (max 100/program) with a unique `sentinel-verify=...` challenge token. |
| `GET /api/v1/organizations/:organizationId/programs/:programId/assets` | `SessionAuthGuard`, `OrgRoleGuard` (`org:read`), `no-store` | Lists assets and verification instructions for a program. |
| `POST /api/v1/organizations/:organizationId/programs/:programId/assets/:assetId/verify` | `SessionAuthGuard`, `CsrfGuard`, `OrgRoleGuard` (`program:manage`), `AuthRateLimitGuard`, `no-store` | Runs DNS TXT, IP-pinned SSRF-safe HTTP file check, or submits manual review request. |
| `GET /api/v1/admin/assets` | `SessionAuthGuard`, `PlatformOpsGuard`, `no-store` | Lists assets pending manual ownership review (`platform_operations` + MFA + `X-Admin-Reason`). |
| `POST /api/v1/admin/assets/:assetId/verification` | `SessionAuthGuard`, `CsrfGuard`, `PlatformOpsGuard`, `AuthRateLimitGuard`, `no-store` | Verifies, fails, or revokes an asset with recorded reason and audit event. |
| `POST /api/v1/organizations/:organizationId/programs/:programId/versions` | `SessionAuthGuard`, `CsrfGuard`, `OrgRoleGuard` (`program:manage`), `AuthRateLimitGuard`, `no-store` | Creates immutable version (`v1`, `v2`, ..., max 100) with frozen scope snapshot (blocked in `IN_REVIEW`/`CLOSED`; re-checks readiness on `PUBLISHED`). |
| `GET /api/v1/organizations/:organizationId/programs/:programId/versions` / `/:versionNumber` | `SessionAuthGuard`, `OrgRoleGuard` (`org:read`), `no-store` | Lists or reads immutable program versions (DB trigger blocks `UPDATE`). |
| `POST /api/v1/organizations/:organizationId/programs/:programId/submit-review` | `SessionAuthGuard`, `CsrfGuard`, `OrgRoleGuard` (`program:manage`), `AuthRateLimitGuard`, `no-store` | Submits verified program (with >= 1 version) for Platform Ops review. |
| `POST /api/v1/organizations/:organizationId/programs/:programId/publish` | `SessionAuthGuard`, `CsrfGuard`, `OrgRoleGuard` (`program:manage`), `AuthRateLimitGuard`, `no-store` | Publishes private drafts or resumes paused programs (blocks public direct publish from `DRAFT`). |
| `POST /api/v1/organizations/:organizationId/programs/:programId/pause` / `/close` | `SessionAuthGuard`, `CsrfGuard`, `OrgRoleGuard` (`program:manage`), `AuthRateLimitGuard`, `no-store` | Pauses a published program or permanently closes a program (atomic transitions). |
| `GET /api/v1/admin/programs` | `SessionAuthGuard`, `PlatformOpsGuard`, `no-store` | Lists programs for publication review (`platform_operations` + MFA + `X-Admin-Reason`). |
| `POST /api/v1/admin/programs/:programId/review` | `SessionAuthGuard`, `CsrfGuard`, `PlatformOpsGuard`, `AuthRateLimitGuard`, `no-store` | Approves & publishes or rejects a program back to `DRAFT` with recorded reason and audit event. |

*(Note: Outgoing verification/reset emails currently use `InMemoryOutboxAuthMailer` until Docker Mailpit and Day 13 notifications are wired.)*

---

## Technology Stack & Local Service Ports

> [!NOTE]
> **Database & Cloud Hosting Decision:** The primary database is **Lakebase Postgres on Neon** (isolated project `project-sentinel`, pooled `DATABASE_URL` + direct `DATABASE_URL_UNPOOLED` for Prisma; **synthetic demo data only** during the 3-week demo). Neon is used strictly as PostgreSQL — no browser Data API is enabled, and all auth/sessions/RBAC stay in NestJS. Full production cloud hosting/region selection remains post-demo. AWS Amplify Data (DynamoDB/AppSync) was evaluated and rejected as unsuitable for Project Sentinel's relational PostgreSQL schema, transactional outbox, independent NestJS worker/ClamAV pipeline, and strict server-side authorization model.

### Stack Overview

| Layer | Technology | Role |
| :--- | :--- | :--- |
| **Frontend** | Next.js (`15.5.31`) + React + TypeScript, Tailwind CSS | Public site and Researcher, Organization, and Platform Admin portals. Security headers & `poweredByHeader: false`. |
| **Backend API** | NestJS + TypeScript, REST `/api/v1` + OpenAPI/Swagger | Authentication, tenant-scoped authorization, `ValidationPipe`, OWASP headers, `64kb` body cap, `SafeHttpExceptionFilter`. |
| **Background Worker** | Separate NestJS process (`BullMQ 6.9.3`) | Asynchronous email delivery, ClamAV scanning, notifications, retries (bounded idempotency cache, safe Redis standby mode). |
| **Database & ORM** | Lakebase Postgres (Neon) + Prisma (`6.19.3`) | Pooled `DATABASE_URL` for runtime queries, direct `DATABASE_URL_UNPOOLED` (`directUrl`) for migrations, transactions, append-only audit, RLS evaluation. |
| **Cache & Queue** | Redis + BullMQ (`6.9.3`) | Background job queues, retry handling, rate limiting, caching. |
| **Object Storage** | Private S3-compatible storage (MinIO locally) | Quarantined and approved clean evidence storage. |
| **Local Security & Email** | ClamAV, Mailpit | Real malware scanning and local SMTP capture during development. |
| **Monorepo & CI** | `pnpm` workspaces (`@sentinel/*`, `pnpm@9.15.9`), Docker Compose, GitHub Actions | Lean workspace management without Turborepo/Nx overhead; `pnpm audit`: **0 vulnerabilities**. |
| **Testing** | Jest, Supertest, Playwright | Unit, API/security integration, and end-to-end tests. |
| **Observability** | Structured NestJS logging & health checks *(OpenTelemetry/Sentry deferred post-demo)* | Request/worker health visibility without premature SDK overhead. |

### Local Development Port Map

| Service | Host Address | Notes |
| :--- | :--- | :--- |
| `apps/web` (Next.js) | `http://localhost:3000` | Web portals and public site. |
| `apps/api` (NestJS API) | `http://localhost:4000/api/v1` | REST API base URL. |
| `apps/api` OpenAPI Docs | `http://localhost:4000/api/docs` | Interactive Swagger docs (disabled in prod unless `ENABLE_SWAGGER_DOCS=true`). |
| `PostgreSQL` (Primary) | Neon `project-sentinel` (TLS) | Lakebase Postgres via `DATABASE_URL` (pooled) and `DATABASE_URL_UNPOOLED` (direct for migrations). Optional offline local Docker fallback: `127.0.0.1:5433` via `--profile local-db`. |
| `Redis` (Docker) | `127.0.0.1:6379` | BullMQ broker and rate-limit store (localhost-only, `no-new-privileges:true`). |
| `MinIO` S3 API / Console | `http://127.0.0.1:9000` / `http://127.0.0.1:9001` | Private quarantine & clean evidence buckets (localhost-only). |
| `Mailpit` SMTP / Web UI | `127.0.0.1:1025` / `http://127.0.0.1:8025` | Captures outgoing verification/notification emails (localhost-only). |
| `ClamAV` Daemon | `127.0.0.1:3310` | Malware scanning daemon invoked by `apps/worker` (localhost-only). |

---

## Domain Workflows & Security Model

### Report State Machine

Project Sentinel enforces **12 distinct report states** (`CLAUDE.md` §6): `SUBMITTED`, `TRIAGE`, `NEEDS_INFORMATION`, `ACCEPTED`, `RESOLVED`, `DUPLICATE`, `REJECTED`, `INFORMATIVE`, `OUT_OF_SCOPE`, `SPAM`, `WITHDRAWN`, and `DISPUTED`.

Below, **"Closed"** refers collectively to `REJECTED`, `DUPLICATE`, `INFORMATIVE`, `OUT_OF_SCOPE`, or `SPAM`.

```mermaid
stateDiagram-v2
    [*] --> SUBMITTED
    SUBMITTED --> TRIAGE: Analyst / PM
    SUBMITTED --> SPAM: Analyst / PM
    SUBMITTED --> WITHDRAWN: Researcher
    TRIAGE --> NEEDS_INFORMATION: Analyst / PM
    TRIAGE --> ACCEPTED: Analyst / PM
    TRIAGE --> Closed: Analyst / PM (REJECTED / DUPLICATE / INFORMATIVE / OUT_OF_SCOPE / SPAM)
    TRIAGE --> WITHDRAWN: Researcher
    NEEDS_INFORMATION --> TRIAGE: Auto on researcher reply
    NEEDS_INFORMATION --> WITHDRAWN: Researcher
    ACCEPTED --> RESOLVED: Program Manager
    RESOLVED --> TRIAGE: Program Manager (with reason)
    RESOLVED --> DISPUTED: Researcher (within 14 days)
    Closed --> DISPUTED: Researcher (within 14 days)
    DISPUTED --> TRIAGE: Platform Ops / 2nd Reviewer
    DISPUTED --> Closed: Platform Ops / 2nd Reviewer (previous state)
    DISPUTED --> RESOLVED: Platform Ops / 2nd Reviewer (previous state)
```

| From | To | Authorized Actor |
| :--- | :--- | :--- |
| `SUBMITTED` | `TRIAGE`, `SPAM` | Triage analyst, program manager |
| `SUBMITTED`, `TRIAGE`, `NEEDS_INFORMATION` | `WITHDRAWN` | Reporting researcher |
| `TRIAGE` | `NEEDS_INFORMATION`, `ACCEPTED`, or any closed state (`REJECTED`, `DUPLICATE`, `INFORMATIVE`, `OUT_OF_SCOPE`, `SPAM`) | Triage analyst, program manager |
| `NEEDS_INFORMATION` | `TRIAGE` | Automatic on researcher reply |
| `ACCEPTED` | `RESOLVED` | Program manager |
| `RESOLVED`, any closed state | `DISPUTED` | Reporting researcher, within 14 days |
| `DISPUTED` | `TRIAGE` or previous state | Platform operations, second reviewer |
| `RESOLVED` | `TRIAGE` | Program manager, with recorded reason |

- Any transition not listed above is **rejected**.
- Every transition is permission-checked, timestamped in UTC, and recorded in `ReportStatusHistory` and `AuditEvent`.
- **Report status**, **Reward status** (`PROPOSED`, `APPROVED`, `REJECTED`, `PAID`), and **Disclosure status** are tracked independently. Reports are never silently deleted.

### Quarantined Evidence Pipeline

```mermaid
sequenceDiagram
    participant Client as Client Browser
    participant API as apps/api (NestJS)
    participant S3 as Private S3 (MinIO)
    participant Q as Redis / BullMQ
    participant Worker as apps/worker
    participant AV as ClamAV

    Client->>API: 1. Request upload intent (reportId, metadata)
    API->>API: 2. Check report access, MIME allowlist & size limits
    API-->>Client: 3. Return short-lived upload URL (quarantine bucket)
    Client->>S3: 4. Direct upload to private quarantine key
    API->>Q: Enqueue scan job (idempotent)
    Q->>Worker: Deliver scan job
    Worker->>S3: Fetch quarantined object & compute SHA-256 checksum
    Worker->>AV: 5. Malware scan + actual metadata verification
    Worker->>S3: 6. Promote clean file (quarantine rejected/infected files)
    Worker-->>API: Mark EvidenceFile scan state (CLEAN / INFECTED / FAILED)
    Client->>API: 7. Request download intent
    API->>API: Fresh auth check + verify scan state == CLEAN
    API-->>Client: Short-lived signed URL (Content-Disposition: attachment, X-Content-Type-Options: nosniff)
```

### Security Invariants Checklist

- [x] **Deny by default (Day 3):** Server-side `OrgRoleGuard` & `PlatformOpsGuard` deny by default, scope strictly by route param (never headers/body), and are covered by cross-tenant and wrong-role tests.
- [ ] **Tenant isolation:** Explicit organization ownership enforced in API repositories; PostgreSQL Row-Level Security (RLS) evaluation remains post-demo defense-in-depth.
- [ ] **No private-program leakage:** Eligibility is enforced identically across list, detail, search, notifications, APIs, and error responses *(Day 7)*.
- [x] **Secure auth, sessions & MFA (Days 2–3):** Server-side SHA-256-hashed sessions in Neon, `HttpOnly`/`SameSite=Lax` cookies, session-bound CSRF (`timingSafeEqual`), `415`/`413` body guards, `Cache-Control: no-store`, session-fixation revocation, bounded per-IP/per-email rate limits, and **RFC 6238 TOTP MFA** (AES-256-GCM encrypted at rest + replay protection) enforced for `owner_admin`, `reward_approver`, and `platform_operations`.
- [ ] **Safe evidence handling:** Upload allowlists/size limits, private quarantine, worker checksum + ClamAV scan, clean-only downloads served as attachments with `nosniff` *(Day 9)*.
- [x] **Immutable audit trail (Day 3):** `AuditEvent` is append-only at both repository and PostgreSQL trigger level (`audit_events_append_only` blocks `UPDATE`/`DELETE`), with sensitive metadata key redaction.
- [x] **Zero sensitive leakage (baseline):** No secrets/PII in Git, credential-redacting `SafeHttpExceptionFilter`, OWASP security headers on API & web, **0 `pnpm audit` CVEs**, localhost-only Docker port bindings.
- [x] **Safe data formats (UTC active):** All database timestamps stored in UTC `TIMESTAMPTZ` *(ISO 4217 monetary amounts added on Day 12)*.

---

## Target Monorepo Structure

```text
Sentinel_Bug_Bounty/
├── apps/
│   ├── web/                       # Next.js + Tailwind portals and public site
│   ├── api/                       # NestJS REST API (/api/v1 + OpenAPI)
│   └── worker/                    # Separate NestJS BullMQ background worker
├── packages/
│   ├── domain/                    # Pure business rules shared by api and worker
│   ├── contracts/                 # Shared DTOs, schemas, and API types
│   ├── config/                    # Shared TypeScript and ESLint configs
│   └── ui/                        # Shared React UI components
├── infra/
│   ├── docker/                    # docker-compose.yml (Redis, MinIO, Mailpit, ClamAV; optional local-db Postgres profile)
│   ├── environments/              # Environment templates/configs
│   └── infrastructure-as-code/    # Future IaC definitions
├── docs/
│   ├── product/
│   ├── architecture/
│   ├── adr/                       # Architecture Decision Records (001, 002, 003)
│   ├── security/
│   │   └── security-baseline-and-audits.md  # Active controls & audit history
│   └── runbooks/
├── tests/
│   └── e2e/                       # Playwright end-to-end tests
├── .github/
│   └── workflows/                 # GitHub Actions CI
├── CLAUDE.md                      # Non-negotiable build, security & scope rules
├── DAILY_PLAN.md                  # 15-working-day core demo schedule & progress log
├── Project_Sentinel_v1.1.docx     # Full planning baseline reference
└── README.md                      # This document
```

---

## Local Setup & Commands

> [!NOTE]
> The database runs on **Lakebase Postgres on Neon** (`project-sentinel-sg`, `aws-ap-southeast-1`), so no local PostgreSQL container is required. Start Docker Compose services (`redis`, `minio`, `mailpit`, `clamav`) when working on background queues, evidence uploads, emails, or malware scanning.

### Prerequisites

- **Node.js** `>= 20.19` (`22` in CI)
- **pnpm** `9.15.9` via Corepack (on Windows PowerShell, enable user-level shim once: `corepack enable --install-directory "$env:APPDATA\npm" pnpm`; on macOS/Linux: `corepack enable`)
- **Neon CLI** (`neon`) for linking and pulling `DATABASE_URL` / `DATABASE_URL_UNPOOLED` into `.env`
- **Docker Desktop** (optional until needed for Redis, MinIO, Mailpit, and ClamAV; allocate at least **4 GB RAM** when running ClamAV)
- **Git**

### Standard Workspace Commands

```bash
# 1. Install workspace dependencies
pnpm install

# 2. Link Neon and pull pooled + direct database URLs into .env (synthetic demo data only)
neon link --project-id wispy-sea-25285957 --branch main --no-config -y

# 3. Validate, generate Prisma client, and deploy migrations (uses DATABASE_URL_UNPOOLED)
pnpm db:validate
pnpm db:generate
pnpm db:deploy

# 4. (Optional, when needed) Start local backing services (Redis, MinIO, Mailpit, ClamAV)
docker compose -f infra/docker/docker-compose.yml up -d
# Optional offline local PostgreSQL fallback (127.0.0.1:5433):
# docker compose -f infra/docker/docker-compose.yml --profile local-db up -d postgres

# 5. Run web, api, and worker together in development mode (Turbopack)
pnpm dev

# 5b. Instant precompiled demo mode (after running `pnpm build` once)
pnpm start:demo

# 6. Quality & security gates (matches GitHub Actions CI)
pnpm audit
pnpm lint
pnpm typecheck
pnpm test
pnpm test:e2e
pnpm build
```

---

## 15-Day Build Plan & Governance

For the 3-week core demo, [DAILY_PLAN.md](./DAILY_PLAN.md) sets the order of work, while [CLAUDE.md](./CLAUDE.md) governs all scope, architecture, and security rules.

| Week | Day | Build | Done When | Status |
| :--- | :---: | :--- | :--- | :---: |
| **Week 1:** Foundation & Programs | 1 | Confirm decisions, monorepo, web/api/worker skeletons, Docker services, CI | All apps start; CI passes | Done |
| | 2 | Registration, email verification, login, logout, password reset | Auth tests pass | Done |
| | 3 | MFA, organizations, memberships, roles, permission checks, audit base | Cross-tenant and wrong-role tests pass | Done |
| | 4 | Researcher profile, organization verification by admin, web screens for days 2–4 | A verified organization can be set up in the browser | Done |
| | 5 | Program drafts, assets, asset verification (DNS TXT, HTTP file check, manual review) | Unverified asset cannot be published | Done |
| **Week 2:** Publish & Report | 6 | Versioned scope and rules, review, publish, pause, close | Old versions stay unchanged | Done |
| | 7 | Public directory, private invitations, eligibility, rules acknowledgement | Private programs do not leak | Pending |
| | 8 | Report submission, open-report limit, state machine and history | Every allowed and forbidden transition is tested | Pending |
| | 9 | Evidence upload: quarantine, scan, signed download | Only clean files can be downloaded | Pending |
| | 10 | Triage inbox, assignment, comments, internal notes, information requests | Researcher can never see internal notes | Pending |
| **Week 3:** Finish the Flow | 11 | CVSS 4.0 severity (ask before adding a library), duplicates, spam | Reasoning is recorded | Pending |
| | 12 | Reward proposal, approval, payment status | Only approvers with MFA can approve | Pending |
| | 13 | In-app and email notifications for key events | Jobs are safe to retry; no sensitive data in emails | Pending |
| | 14 | End-to-end tests of the whole journey, security review of access and uploads | Critical findings fixed | Pending |
| | 15 | Fix bugs, seed demo data, write setup guide, run demo | A new machine can run it from the guide | Pending |

### Definition of Done

Every completed task must meet [CLAUDE.md §11](./CLAUDE.md):

- Strictly in scope, respects module boundaries, and enforces server-side authorization.
- Includes unit and API tests — including **cross-tenant** and **wrong-role** negative tests.
- Passes `lint`, `typecheck`, tests, and migration validation.
- Updates documentation and the **Progress** log in [DAILY_PLAN.md](./DAILY_PLAN.md) when behavior changes.
- **Controlled-beta targets (post-demo reference):** 99.5% monthly availability, common read API p95 < 500 ms, RPO 1 hour, RTO 8 hours, no unaccepted critical/high security findings.

---

## Reference Documents

- **[CLAUDE.md](./CLAUDE.md)** — Authoritative build rules, architecture invariants, security checklist, conflict resolutions, and decision log.
- **[DAILY_PLAN.md](./DAILY_PLAN.md)** — Day-by-day 15-working-day core demo schedule, deferred items, and progress log.
- **[UI.md](./UI.md)** — Complete current frontend, `@sentinel/ui` design system, route-by-route, and improvement specification.
- **[docs/security/security-baseline-and-audits.md](./docs/security/security-baseline-and-audits.md)** — Active security controls and audit/remediation log.
- **Architecture Decision Records:** [ADR 001](./docs/adr/001-modular-monolith-and-worker.md), [ADR 002](./docs/adr/002-database-and-tenancy.md), [ADR 003](./docs/adr/003-auth-sessions-and-totp-mfa.md).
- **[Project_Sentinel_v1.1.docx](./Project_Sentinel_v1.1.docx)** — Full 15-page product, architecture, risk, and roadmap planning baseline.
