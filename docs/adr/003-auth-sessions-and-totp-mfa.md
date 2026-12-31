# ADR 003: Server-Side Cookie Sessions and TOTP MFA

- **Date:** 2026-12-29 (updated post-Day 3)
- **Status:** Accepted

## Context
Project Sentinel stores confidential vulnerability reports, private program definitions, and reward approval records. Token theft, session fixation, CSRF, credential stuffing, or compromised privileged accounts would create severe impact.

## Decision
- **Session Storage (Implemented Day 2):** Store server-side sessions in PostgreSQL (`user_sessions` on Lakebase Postgres / Neon). Store **only SHA-256 hex hashes** (`token_hash`, `csrf_token_hash`) — never raw session, CSRF, verification, or password-reset tokens.
- **Cookie & CSRF Controls (Implemented Day 2 + Security Audit):**
  - Issue `sentinel_session` with `HttpOnly`, `SameSite=Lax`, `Path=/`, and `Secure` (in production).
  - Issue session-bound `sentinel_csrf` (`SameSite=Lax`, `Path=/`, `Secure` in production) and verify `x-csrf-token` against `session.csrfTokenHash` via constant-time `timingSafeEqual`.
  - Reject non-JSON write payloads (`POST`/`PUT`/`PATCH`/`DELETE`) with `415 Unsupported Media Type` to block cross-origin HTML `<form>` Login CSRF, cap JSON bodies at `64kb` (`413`), and send `Cache-Control: no-store` / `Pragma: no-cache` on all `/api/v1/auth/*` responses.
  - Clear both cookies on logout using `Max-Age=0` and `Expires=Thu, 01 Jan 1970 00:00:00 GMT`.
- **Password Hashing & Session Lifecycle (Implemented Day 2 + Security Audit):**
  - Hash passwords with Node built-in `node:crypto` `scrypt` (`N=16384`, `r=8`, `p=1`, 64-byte key, 16-byte random salt) with strict parameter bounds checks during verification.
  - Run `scrypt` unconditionally during `register` and dummy `scrypt` verification for unknown emails during `login` to minimize timing-based account enumeration.
  - Catch concurrent duplicate registration races (`P2002` / `DuplicateEmailError`) and return identical generic `202` responses.
  - Revoke any pre-existing `sentinel_session` cookie on re-login (session-fixation defense) and revoke all active sessions inside one transaction on password reset.
  - Block suspended accounts from logging in or consuming verification/reset tokens.
  - Enforce bounded per-IP and per-email sliding-window rate limits (`429` + `Retry-After`) keyed by controller/handler name.
- **TOTP MFA (Implemented Day 3):** Require **TOTP (RFC 6238, HMAC-SHA1, 6-digit, 30s period, ±1 step window)** multi-factor authentication implemented with Node built-in `node:crypto`:
  - Secrets are encrypted at rest with **AES-256-GCM** (`v1$<iv>$<tag>$<cipher>`) using `MFA_ENCRYPTION_KEY` (fail-closed in production when missing or `< 32` chars).
  - Strict replay protection via atomic `mfa_last_used_step` updates inside PostgreSQL transactions.
  - Per-authenticated-user rate limiting (`AuthRateLimitGuard` keyed by `user.id`, in addition to IP/email) on `/api/v1/auth/mfa/{enroll,confirm,verify}` to prevent rotating-IP brute-force attacks against 6-digit TOTP codes and enrollment spam.
  - Session-level step-up state stored on `user_sessions.mfa_verified_at`; fresh logins must verify `/api/v1/auth/mfa/verify` before privileged actions.
  - Enforced server-side for `platform_operations` (with mandatory `X-Admin-Reason` >= 8 chars), `owner_admin`, and `reward_approver`.

## Consequences
- No bearer session tokens are exposed to browser `localStorage`.
- Immediate session invalidation is enforced on logout, re-login, password reset, or account suspension.
- Privileged actions are strictly gated on enrolled and session-verified MFA server-side.
