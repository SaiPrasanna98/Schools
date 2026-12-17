# BoardCheck — Overall Project Document

**Purpose:** Single handoff doc for humans or another AI. Start here, then open the linked detail files only as needed.  
**Last updated:** 17 December 2026  
**Product cycle shown:** Fall 2027 entry  
**Canonical workspace (only allowed location):** `C:\Downloads\Projects\boardcheck`  
Do **not** keep or edit a copy under `C:\Users\vinod\...`.

---

## 1. What it is

BoardCheck is a **US boarding school** (grades **6–PG**) discovery, eligibility, and fit-ranking web app for families who already live in the United States.

- Lists boarding schools and verified application deadlines for Fall 2027  
- Lets a signed-in family save a **student profile**, run **eligibility** against published rules, and get a separate **fit ranking** (not admission odds)  
- Helps track shortlists, checklists, deadlines, and a printable family report  
- Does **not** submit applications, fees, or documents to schools  

It is **not** a college finder and **not** an admissions office.

---

## 2. Explicit non-goals

- Paid school data APIs (Niche, GreatSchools, Tavily, etc.)  
- ML ranking or “admission probability” framing  
- International / visa / TOEFL flows  
- Email or SMS (in-app notifications only for now)  
- Inventing unpublished GPA, test cutoffs, or dates  

---

## 3. Stack (current)

| Layer | Tech |
| --- | --- |
| Frontend | Next.js (App Router), React, TypeScript, Tailwind, TanStack Query |
| Backend | FastAPI (Python), Pydantic, SQLAlchemy |
| Local DB | SQLite (`services/api/var/boardcheck.db`) when Postgres is not configured |
| Production DB | PostgreSQL (Compose) |
| Auth | Keycloak in Compose; local **`BOARDCHECK_DEV_AUTH=1`** (users `family`/`family`, `admin`/`admin`) |
| Jobs | Celery + Beat + Valkey in Compose; admin can also trigger jobs via API |
| Live search | **SearXNG** (self-hosted, free) — `SEARXNG_BASE_URL` |
| Other discovery | NCES PSS/CCD, Wikipedia/Wikidata, official school pages |
| Tests | Pytest (API), Vitest (web), Playwright e2e under `services/web/e2e` |

Root `spec.md` and `design.md` are **archived**. Active specs live under `docs/`.

---

## 4. Repo map

```
boardcheck/
  compose.yml                 # Full stack + searxng service
  infra/searxng/settings.yml  # SearXNG JSON API enabled
  js/schools.js               # Initial catalog seed only (not the live source of truth)
  tasks.md                    # Task status / what’s done
  docs/                       # Authoritative product + design docs
  services/api/               # FastAPI app (app/, tests/, var/)
  services/web/               # Next.js UI (app/, components/, e2e/)
  tools/                      # Dev helpers (e.g. identity stand-in)
```

---

## 5. Main user surfaces

| Route | Who | What |
| --- | --- | --- |
| `/` | Guest | Marketing / sign-in |
| `/schools` | Guest | Discover catalog; state, grade, deadline, tuition filters |
| `/states` | Guest | Map-style directory by US state |
| `/deadlines`, `/calendar` | Guest | Verified dates |
| `/dashboard` | Signed-in | Workspace: profile, eligibility summary, fit preview, **deadline countdown** |
| `/check`, `/results` | Signed-in | Eligibility run (four outcomes) |
| `/recommended` | Signed-in | Fit ranking; regenerate **defaults into compare of top 3** |
| `/compare` | Signed-in | Side-by-side 2–3 schools (`?ids=`) |
| `/tracker` (`/saved` redirects here) | Signed-in | Shortlist: status, **notes/tags**, **checklist** (SSAT, interview, transcript, fee…) |
| `/profiles` | Signed-in | Sibling profiles; **Student switcher also in top nav** |
| `/report` | Signed-in | Print / Save PDF: eligibility + top 10 fits |
| `/admin/*` | Admin | Jobs, discovery, review, schedules, weights, users |

---

## 6. Core product rules

1. **Eligibility ≠ recommendations.** Eligibility uses verified published rules. Fit % is weighted suitability only — never admission chance.  
2. **Family-facing schools** must pass boarding / open filters (`family_facing`); colleges and non-boarding entities stay out or in exclusions.  
3. Unverified dates show **Not verified yet**. Do not invent facts.  
4. Keep the six historically verified schools’ Fall 2027 dates (Exeter, Andover, Hotchkiss, Groton, Milton, St. Paul’s).  
5. One Keycloak (or dev) login can hold **multiple sibling profiles**; activate copies payload onto the active user account.

---

## 7. Discovery and SearXNG (current state)

**Wired in code**

- `services/api/app/searxng.py` — search client + daily budget  
- `services/api/app/discovery.py` — `discover_schools_online` uses SearXNG when `BOARDCHECK_LIVE_DISCOVERY` is on and `SEARXNG_BASE_URL` is set  
- Compose service `searxng` on host port **8080**  
- Tavily removed; prefer free self-hosted search  

**Also used:** NCES (capped live zip when enabled), Wikipedia/Wikidata adapters, official URL monitor for tuition/deadlines.

**As of 17 Dec 2026 on this PC**

- Docker Desktop is installed  
- SearXNG container can run: `docker compose up -d searxng` → `http://127.0.0.1:8080`  
- Local API should be started with:
  - `SEARXNG_BASE_URL=http://127.0.0.1:8080`
  - `BOARDCHECK_LIVE_DISCOVERY=1`
  - `BOARDCHECK_DEV_AUTH=1` (laptop only)

Without SearXNG running, discovery falls back to NCES/Wikipedia/fixtures/seed. Sample tuition text exists for a few verified schools so Discover budget filters are usable before live scrape fills more.

---

## 8. How to run locally (Windows laptop)

**API (typical)**

```text
cd services/api
set BOARDCHECK_DEV_AUTH=1
set BOARDCHECK_LIVE_DISCOVERY=1
set SEARXNG_BASE_URL=http://127.0.0.1:8080
set KEYCLOAK_TOKEN_URL=http://127.0.0.1:9/token
set KEYCLOAK_CLIENT_ID=boardcheck-api
set KEYCLOAK_CLIENT_SECRET=dev
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

**Web**

```text
cd services/web
npm run dev
```

→ UI `http://127.0.0.1:3000`, API `http://127.0.0.1:8000`

**SearXNG only**

```text
cd <repo root>
docker compose up -d searxng
```

**Full Compose** (Postgres, Keycloak, workers, etc.): see `docs/deployment.md` and root `compose.yml`. Prefer Compose for production-like runs; SQLite + DEV_AUTH is for laptop demos.

---

## 9. Important environment variables

| Variable | Meaning |
| --- | --- |
| `DATABASE_URL` | Postgres in Compose; omit → SQLite under `var/` |
| `BOARDCHECK_DEV_AUTH` | `1` = password login without real Keycloak (never in production) |
| `BOARDCHECK_LIVE_DISCOVERY` | `1` = try live discovery; `0` = fixtures/offline-friendly |
| `SEARXNG_BASE_URL` | e.g. `http://127.0.0.1:8080` |
| `SEARXNG_DAILY_BUDGET` | Cap SearXNG queries per day (default 30) |
| `KEYCLOAK_*` | Token URL, client id/secret when not using DEV_AUTH |
| `CATALOG_JSON` | Optional bundled seed JSON |

---

## 10. Implementation status (snapshot)

| Area | Status |
| --- | --- |
| Public browse / by-state map / deadlines | Done |
| Eligibility + results | Done |
| Fit ranking + compare-after-rank | Done |
| Shortlist notes, tags, checklist | Done |
| Dashboard deadline countdown | Done |
| Discover tuition / max-budget filters | Done (limited tuition text until more scrape) |
| Sibling profiles + nav switcher | Done |
| Family print report | Done |
| Admin jobs / review / weights | Done |
| SearXNG wiring | Done |
| SearXNG running locally | Done when Docker + `compose up -d searxng` |
| Always-on Celery/Postgres production deploy | Still the main open ops step |
| Free cloud deploy (Vercel + Render + Postgres) | Planned / not finished as default |

Task detail: `tasks.md`.

---

## 11. Doc index (what to open next)

| File | Use when you need… |
| --- | --- |
| **`docs/OVERVIEW.md`** (this file) | Whole-project briefing |
| `docs/requirements.md` | Product requirements (active) |
| `docs/architecture.md` | Runtime modules and data flow |
| `docs/school-discovery-design.md` | Discovery sources and pipeline |
| `docs/data-pipeline.md` | Extract / refresh jobs |
| `docs/eligibility-engine.md` | Four eligibility outcomes |
| `docs/recommendation-engine.md` | Weights and fit scoring |
| `docs/api-specification.md` | HTTP API contract |
| `docs/database-design.md` | Schema |
| `docs/deployment.md` | Compose / prod deploy |
| `docs/security.md` | Auth, roles, crawl safety |
| `docs/testing.md` | How to test |
| `docs/history.md` | Older plan archive |
| `tasks.md` | Task-by-task completion |
| Root `spec.md` / `design.md` | **Archived** — do not implement from these |

---

## 12. Prompt to give another AI

Copy/paste:

> You are working on **BoardCheck**, a US boarding-school (6–PG) eligibility and fit app — not colleges.  
> Read **`docs/OVERVIEW.md` first**, then `docs/requirements.md`, `docs/architecture.md`, and `tasks.md`.  
> Treat `docs/` as current. Ignore archived root `spec.md` / `design.md` unless asked for history.  
> Prefer free sources (NCES, Wikipedia/Wikidata, SearXNG, official school sites). No paid school APIs.  
> Fit score ≠ admission odds. Do not invent unpublished dates/rules.  
> Local laptop often uses SQLite + `BOARDCHECK_DEV_AUTH=1`; production shape is Compose + Postgres + Keycloak.  
> Prefer editing existing files; keep family UX visible (shortlist notes/checklist, compare after rank, countdown, map, report, sibling switcher).

---

## 13. Contacts / conventions

- Prefer artifacts under project paths above; workspace policy may restrict writing under the user profile outside the opened project.  
- No CSRF in this app’s current auth model (bearer token).  
- Product framing: boarding schools only, grades 6–PG, Fall 2027.
