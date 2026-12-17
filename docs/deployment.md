# BoardCheck — Deployment

**Status:** Draft for approval — 13 December 2026.

## Local (this Windows PC today)

Docker is **not** installed. Run:

1. `python tools/dev_identity.py` (port 9999)
2. API: `DATABASE_URL=sqlite:///./var/boardcheck.db`, Keycloak token URL pointing at the stand-in, uvicorn `:8000`
3. `npm run dev` in `services/web` `:3000`

This is a **dev stand-in**. Production is Compose + PostgreSQL + Keycloak.

## Compose (when Docker exists)

`docker compose up --build` → HTTP **8088**. Services: nginx, web, api, postgres, keycloak, valkey, worker, beat, prometheus, grafana, loki, promtail.

Family demo user: `family` / `family` (realm import). Admin: add realm user with role admin.

## Production

`docker compose -f compose.yml -f compose.prod.yml up -d --build`  
TLS: certificates at `/etc/letsencrypt/live/boardcheck/`. Jenkinsfile deploy stage.

## Backups

Volume `boardcheck-pg`. Daily job writes dump under a backup volume. Restore: `psql` into a new postgres container, then point `DATABASE_URL`.

## Ops notes

- Grafana `:3001` on local compose — do not publish Grafana to the world without auth in production.
- Let’s Encrypt renewal: certbot service in `compose.prod.yml`.
- API logs: `var/logs/boardcheck.log` → Promtail → Loki.
