# ADR 002: Shared-Schema Multi-Tenancy on Lakebase Postgres (Neon)

- **Date:** 2026-12-28
- **Status:** Accepted

## Context
Project Sentinel requires real PostgreSQL with relational integrity, ACID transactions, append-only audit logs, and future PostgreSQL Row-Level Security (RLS) evaluation. During the 3-week core demo, Docker is not yet running locally, and the owner requested using Neon for PostgreSQL before Day 2.

## Decision
- Use **Lakebase Postgres on Neon** (isolated project `project-sentinel`, `bitter-night-33316344`, region `aws-us-east-2`, org `RD`) as the primary PostgreSQL database via **Prisma**.
- Configure both connection strings in `.env`:
  - `DATABASE_URL` — pooled (`-pooler` via PgBouncer) for application runtime queries.
  - `DATABASE_URL_UNPOOLED` — direct/unpooled (`directUrl` in `schema.prisma`) for Prisma schema migrations and `pg_dump`/session-state operations.
- Use Neon **strictly as the PostgreSQL database**:
  - Do **not** enable the browser-facing Data API.
  - Keep all authentication, server-side cookie sessions, TOTP MFA, RBAC, and object authorization inside our NestJS `identity-access` module.
  - Store **synthetic demo data only** during the 3-week core demo.
- Use a shared PostgreSQL schema with explicit organization ownership paths on every tenant-owned row, deny-by-default server-side guards, and evaluate PostgreSQL RLS as defense-in-depth.
- Keep `redis`, `minio`, `minio-init`, `mailpit`, and `clamav` in `infra/docker/docker-compose.yml` for when Docker is started, with an optional local PostgreSQL fallback under `--profile local-db`.

## Consequences
- Real PostgreSQL migrations and database-backed tests can run immediately without local Docker Postgres.
- Pooled vs. direct separation prevents PgBouncer migration errors (`prepared statement already exists` / session-state mismatches).
- Production hosting, data residency, and commercial database tiering remain post-demo decisions.
