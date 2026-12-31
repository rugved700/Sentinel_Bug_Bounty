# ADR 001: Modular Monolith and Separate Worker

- **Date:** 2026-12-28
- **Status:** Accepted

## Context
Project Sentinel manages authorized bug bounty and vulnerability disclosure workflows with strict multi-tenant isolation, transactional integrity, and asynchronous evidence scanning and notification delivery.

## Decision
Build Project Sentinel as a **TypeScript modular monolith** (`apps/api`, NestJS REST API under `/api/v1` with OpenAPI) plus a **separately deployed background worker** (`apps/worker`, NestJS + BullMQ). Both processes share pure domain rules (`@sentinel/domain`) and contracts (`@sentinel/contracts`).

The API enforces explicit boundaries across 10 domain modules:
1. `identity-access`
2. `organizations-tenancy`
3. `researcher-profiles`
4. `programs`
5. `reports`
6. `triage`
7. `rewards`
8. `notifications`
9. `moderation`
10. `audit`

Modules communicate only through exported application interfaces or events — never by importing another module's repository or querying its tables directly.

## Consequences
- Avoids premature microservices operational complexity while keeping clear module ownership.
- Asynchronous jobs (ClamAV scanning, email notifications) scale independently from HTTP API traffic.
- All multi-step state writes commit inside single PostgreSQL transactions.
