# BoardCheck — Security

**Status:** Draft for approval — 13 December 2026.

## Auth

- Keycloak password grant → bearer access token. No session cookie, **no CSRF**.
- Client may keep the token in sessionStorage (not the database of record).
- FastAPI checks userinfo on protected routes. Roles from realm: family, reviewer, admin.
- Production Keycloak: ssl required; local realm may use `sslRequired none`.

## Data about minors

- Store the minimum the family typed. No SSN, no medical records.
- Account deletion (`DELETE` account settings) removes profiles, checks, recommendations, saved schools, notifications for that user.
- HTTPS in production (Let’s Encrypt). Local HTTP allowed.

## Crawler

- SSRF: only http/https, no link-local/private IPs, host allow-list for discovery adapters, school fetches limited to registered `admissions_url` / `application_url` domain.
- robots.txt respected.
- Do not send Keycloak tokens to school sites.

## App

- Pydantic + Zod validation.
- SQLAlchemy parameters, no string-built SQL.
- Secrets only in environment: `KEYCLOAK_CLIENT_SECRET`, `DATABASE_URL`.
- `/metrics` unauthenticated inside the Compose network; Nginx must not publish `/metrics` on the public server in `compose.prod.yml` (or restrict by IP). **Gap in current nginx.conf:** `/metrics` is not separately blocked — fix in TASK-OPS-2.

## Dependencies

Jenkins or a scheduled job runs `pip audit` / `npm audit` and records the log. No auto-upgrade without a task.
