# BoardCheck — Testing

**Status:** Draft for approval — 13 December 2026.

## Layers

| Layer | Tool | Must cover |
| --- | --- | --- |
| Unit | Pytest | Eligibility evaluator, weighted ranker, date honesty, duplicate keys |
| Unit | Vitest | Zod schemas for profile, check, recommendation prefs |
| API | Pytest + TestClient | Auth no cookie, school search from DB, eligibility, recommendations, 403 family on admin weights |
| Discovery | Pytest | Adapter parses a **fixture** PSS/Wikidata JSON; inserts a school **not** in js/schools.js |
| Extract | Pytest | HTML fixture → candidate, does not auto-verify; empty fetch does not clear verified date |
| E2E | Playwright | Sign in, open home, discover, run eligibility, open Recommended Schools, see official apply link |

## Fixtures

Do not hit live NCES or school sites in CI. Store anonymized HTML/CSV snippets under `services/api/tests/fixtures/`.

## Local Playwright

1. API with `BOARDCHECK_DEV_AUTH=1` and `BOARDCHECK_LIVE_DISCOVERY=0` (family/family sign-in without Keycloak).
2. Web on port 3000 (`npm run dev` in `services/web`).
3. `npm run test:e2e` in `services/web`.

Specs live in `services/web/e2e/`. They cover guest discover + Exeter apply link, then sign-in → eligibility → recommended schools.

## Jenkins

`pytest services/api/tests` then `npm test` in web then Playwright against Compose (or the local stack above).

## Definition of done for a task

Tests for that task exist and pass. No task is “done” on docs alone after implementation starts.
