# Wanderly — Security Design and Operations

This document describes how authentication and authorization work, the decisions taken during the
security review, and what must be configured outside the repository before a production deployment.

## 1. Architecture

| Layer | Implementation |
| --- | --- |
| Frontend | Next.js 16 (App Router), React 19, Zustand |
| Backend | Spring Boot 3.5, Spring Security 6.5, Java 21 target |
| Database | PostgreSQL 14+ via Spring Data JPA / Hibernate 6 |
| Session model | Stateless bearer JWT; no server session, no cookies |
| Password hashing | BCrypt, strength 12 (`BCryptPasswordEncoder`) |
| Google sign-in | Google Identity Services button → ID token verified server-side with `google-api-client` |

### Request flow

1. The browser holds a signed access token and sends it as `Authorization: Bearer <token>`.
2. `RequestIdFilter` assigns a correlation ID, `RequestSizeLimitFilter` rejects oversized bodies, and
   `AuthRateLimitFilter` throttles authentication endpoints.
3. `JwtAuthFilter` verifies the signature, issuer, audience, expiry, token type, and the token's
   session epoch, then loads the user and grants `ROLE_USER` (plus `ROLE_SUPER_ADMIN` when set).
4. `SecurityConfig` denies every unlisted route by default and restricts `/api/admin/**` to
   `ROLE_SUPER_ADMIN`.
5. Per-object authorization is enforced in services (`TripAccessService`) using trip membership, not
   by trusting any client-supplied identifier.

### Token model

There is a **single access token and no refresh token**. Refresh-token rotation, replay detection,
and token families are therefore not applicable. The usual weakness of that design — an unrevocable
stateless token — is addressed with a session epoch: `users.sessions_valid_from` is compared against
the `sv` claim on every request, so a password change or a forced sign-out invalidates every token
issued earlier. Lifetime is `JWT_EXPIRATION_MS` (default 8 hours); lower it if the product can
tolerate more frequent re-authentication.

The token is stored in `localStorage` by the existing frontend architecture. This is a deliberate,
documented residual risk: any successful XSS becomes an account-takeover primitive. The compensating
controls are a nonce-based Content Security Policy with `strict-dynamic`, server-side revocation, and
re-authentication requirements on sensitive operations. Moving to `HttpOnly` cookies would require
introducing CSRF protection and reworking the WebSocket handshake, and is recommended as a follow-up
rather than an emergency fix.

## 2. Google account-linking policy

Email is treated as a mutable attribute; the Google `sub` claim is the only stable identifier. The
implemented policy for each case:

| Case | Behaviour |
| --- | --- |
| New Google user signs in | Account created with `auth_provider=GOOGLE`, no password, never privileged. |
| A password account exists with the same email | **Refused** (409). The user must sign in with their password and connect Google from their profile. This prevents takeover by anyone who can obtain a Google account bearing that address. |
| A Google-linked account adds a password | Allowed via profile; no current-password prompt because none exists, and the change revokes existing sessions. |
| A user's Google email changes | Login still resolves by `sub`; the stored email is **not** rewritten. |
| Google access revoked or account disabled | Verification fails and login is refused; existing app tokens stay valid until expiry unless revoked, so use "sign out everywhere" when needed. |
| A different Google identity claims a linked account | **Refused** (409, `subject-mismatch`). |
| Unlinking the only login method | **Refused**; a password must be set first. |

Linking and unlinking require the current password when the account has one, and are blocked for
frozen accounts. Google profile name and picture are display-only defaults; they can never change an
email address, role, or account flag. The picture URL is accepted only from Google/Cloudinary hosts.

## 3. Not implemented

These flows do **not** exist in the product, and were not silently added:

- **Email verification.** Addresses are unverified for password signups. Consequence: an address the
  user does not control can be registered. Because Google sign-in cannot auto-link to a password
  account, this cannot be escalated into a takeover of a Google-owned identity.
- **Password reset / account recovery.** There is no reset endpoint and no email transport
  configured, so there is no reset token to leak or replay. Password changes require the current
  password. A super admin can create accounts but cannot read or reset an existing password.

If either is added later, revisit rate limiting, single-use hashed tokens, a configured base URL for
links (never the `Host` header), and session revocation on completion.

## 4. Required configuration

Configuration is split so that server secrets are never loaded by the frontend build:
`backend/.env` holds all server-side values, and `frontend/.env.local` holds only `NEXT_PUBLIC_*`
values, which Next.js compiles into the browser bundle. See the matching `.env.example` in each
directory. Security-relevant variables (all backend):

| Variable | Purpose |
| --- | --- |
| `JWT_SECRET` | HMAC key, 32+ bytes of randomness. Startup fails if missing, short, or a known-leaked value. |
| `JWT_ISSUER`, `JWT_AUDIENCE` | Validated on every token; changing either invalidates existing tokens. |
| `JWT_EXPIRATION_MS` | Access-token lifetime. |
| `SECURITY_PRODUCTION` | `true` in production: enables HSTS and enforces startup assertions. |
| `TRUST_PROXY_HEADERS` | `true` **only** when a trusted reverse proxy sets `X-Forwarded-For`; otherwise clients could spoof it to evade rate limits. |
| `CLIENT_ORIGIN` | Exact CORS/WebSocket origin allowlist, comma-separated. No wildcards. |
| `AUTH_RATE_LIMIT_REQUESTS`, `AUTH_RATE_LIMIT_WINDOW_SECONDS` | Auth throttle. |
| `MAX_REQUEST_BYTES` | Request-body ceiling. |
| `GOOGLE_CLIENT_ID` | Audience for ID-token validation. |
| `GOOGLE_HOSTED_DOMAIN` | Set only to restrict sign-in to one Workspace domain. |
| `JPA_DDL_AUTO` | `validate` (the default). Flyway owns the schema via `backend/src/main/resources/db/migration`; Hibernate never issues DDL, so the application role needs no DDL rights. |
| `SUPER_ADMIN_EMAIL`, `SUPER_ADMIN_PASSWORD` | Bootstrap only. Unset `SUPER_ADMIN_PASSWORD` after first start. |

## 5. Deployment requirements

The application cannot enforce these itself:

- Terminate HTTPS in front of the app and redirect HTTP to HTTPS. Enable `SECURITY_PRODUCTION=true`
  only once HTTPS is correct, because it turns on a one-year HSTS policy.
- Set `TRUST_PROXY_HEADERS=true` only behind a proxy that overwrites `X-Forwarded-For`.
- Give the application a database role that is not the owner and has no DDL rights (see the grant
  block at the end of the migration script).
- Keep env files out of images and version control; inject secrets from the platform's secret
  manager, which overrides file values. `backend/.env` and `frontend/.env.local` are `0600` and
  gitignored. Do not mount `backend/.env` into the frontend container.
- Restrict the database port to the application's network only.
- Ship logs to a store that retains the `requestId` correlation field and alert on `security.audit`
  events such as `ACCOUNT_LOCKED`, `RATE_LIMITED`, and `TOKEN_REJECTED`.
- In the Google Cloud console, list only the exact production origin under Authorized JavaScript
  origins and keep the client secret out of the frontend (the ID-token flow does not need it).

## 6. Verification

```bash
cd backend && mvn test        # security suite: signup, login, tokens, authorization, Google, headers
cd frontend && npm audit --omit=dev && npm run build
```

`.github/workflows/security.yml` runs the same checks plus an OWASP dependency scan and a Gitleaks
secret scan on every push and weekly.
