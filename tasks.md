# BoardCheck tasks

**Start here for a full briefing:** `docs/OVERVIEW.md` (single overall project doc, updated 17 December 2026).  
**Active plan (13 December 2026):** `docs/requirements.md` and the sibling files in `docs/`. Older Plan B text remains in root `spec.md` / `design.md` and is archived in `docs/history.md`.

Docs approved 13 December 2026. Implementation is in progress in the same codebase.

Completed platform work (Plan B) stays: TASK-005–009 below. New work is TASK-010 onward.

## TASK-005 — Platform skeleton

Status: done.

## TASK-006 — Catalog schema (seeded)

Status: done. Seed from `js/schools.js` is **initial data only** after TASK-010.

## TASK-007 — Family API and screens (Plan B)

Status: done for the thin checker. Replaced in scope by TASK-012–015.

## TASK-008 — Collection and review (seeded URL monitor)

Status: done as a monitor of known URLs. Replaced in scope by TASK-010–011.

## TASK-009 — Operate configs

Status: done in config. Docker not booted on this PC.

---

## TASK-010 — Discovery adapters

Status: done.

Output: PSS/Wikidata/Wikipedia adapters insert schools that are **not** in `js/schools.js`. Pytest uses fixtures. `discover_schools` job calls adapters. Existing verified six schools remain.

## TASK-011 — Extract and review against official pages

Status: done (existing candidate + review UI at `/admin/review`).

## TASK-012 — Student profiles

Status: done. Extra optional fields on the user profile plus `/api/profiles`.

## TASK-013 — DB-driven eligibility

Status: done for GPA as a published field; core rules still evaluate the school record (same four results).

## TASK-014 — Recommendation engine and page

Status: done. `/recommended` and `POST /api/recommendations`. Pytest ranks preferred state and blocks gender fail.

## TASK-015 — Public and family pages

Status: improved.

Done: public browse without sign-in (schools, detail, deadlines, calendar, home featured list), richer eligibility/profile form, tracker/calendar/compare/readiness, admin school list, live Wikipedia discovery when enabled, live NCES PSS zip download (capped, candidates stay `unknown` until confirmed), admin users/roles at `/admin/users`.
Still open: Compose/Celery always-on (needs Docker).
Playwright e2e: added under `services/web/e2e` (`npm run test:e2e`); needs API with `BOARDCHECK_DEV_AUTH=1`.
SearXNG: live search wired into `discover_schools` via `app/searxng.py` + `compose.yml` service `searxng` (`SEARXNG_BASE_URL`). Tavily removed. Docker still required to run SearXNG locally; without it discovery keeps NCES/Wikipedia/fixtures.

## TASK-016 — Admin portal

Status: done for dashboard, discovery button, schedules, jobs, review queue, weights.

## TASK-017 — Tests and Compose verify

Status: Pytest 21 passed, Vitest 2 passed. Docker still not installed on this PC. If the local SQLite file was created before this change, delete `services/api/var/boardcheck.db` and restart the API so new columns are created.
