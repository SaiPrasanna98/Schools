# BoardCheck — Architecture

**Status:** Draft for approval — 13 December 2026.  
**Stack table:** same as root `design.md` section 2 (pypdf instead of PyMuPDF in code).

## 1. Existing system (audit)

| Piece | Today | Keep / change |
| --- | --- | --- |
| `compose.yml` Nginx, web, api, postgres, keycloak, valkey, worker, beat, prometheus, grafana, loki | Present | Keep; add no extra runtimes |
| FastAPI bearer login `POST /api/auth/token` | Works | Keep |
| SQLAlchemy schools + seed from `js/schools.js` | Present | Keep seed as **migration of initial data only**; stop treating the file as the catalog |
| Eligibility Python functions | Port of `js/eligibility.js` | Replace with DB-driven evaluator; keep the four result meanings |
| Jobs in `app/jobs.py` | Monitor **seeded** URLs; discovery does not fetch NCES/Wikidata | Replace discovery; keep dispatcher + `job_schedules` table |
| Next.js pages | Sign-in, list, school, check, results, reminders, schedules | Expand to the page list in `requirements.md`; sign-in page is not a marketing home |
| sessionStorage token | Client cache of bearer token only | Keep for the token; **never** store profiles/schools there |
| SQLite local fallback | Used when Docker/Postgres is missing | Keep for laptop tests; production DATABASE_URL is PostgreSQL |
| Celery Beat 60s tick | Reads DB schedules | Keep |

Do **not** delete verified Exeter/Andover/Hotchkiss/Groton/Milton/St. Paul’s dates.

## 2. Runtime (unchanged shape)

Browser → Nginx → Next.js (`/`) and FastAPI (`/api/`). FastAPI ↔ Keycloak userinfo. FastAPI + Celery workers ↔ PostgreSQL. Celery Beat → Valkey → workers. Workers call **allow-listed** discovery URLs (NCES file URLs, Wikidata SPARQL, Wikipedia REST, then school domains). Prometheus scrapes `/metrics`. Loki takes API/worker logs.

No Kubernetes, Kafka, extra microservices, or vector DB.

## 3. Backend modules (Python packages)

| Package | Responsibility |
| --- | --- |
| `app.auth` | Bearer token, roles |
| `app.schools` | School CRUD for family/admin, search |
| `app.profiles` | Student profiles |
| `app.eligibility` | Generic rule evaluator |
| `app.recommend` | Weighted ranker |
| `app.tracker` | Saved schools, tasks, statuses |
| `app.discovery` | Source adapters: PSS, CCD, Wikidata, Wikipedia |
| `app.extract` | HTML/PDF extract → candidates |
| `app.review` | Approve/reject candidates |
| `app.jobs` | Named jobs + dispatcher |
| `app.notify` | In-app reminder rows |
| `app.audit` | Admin audit log |

HTTP routes stay thin. Engines are importable without FastAPI so Pytest can run them on SQLite.

## 4. Frontend

Next.js App Router. Tailwind + shadcn-style components. React Hook Form + Zod on every write form. TanStack Query for reads. Route groups: `(public)`, `(family)`, `(admin)`.

Family API calls send `Authorization: Bearer`. OpenAPI from FastAPI is the contract.

## 5. Data flow

1. **Discover:** adapter pulls a free list → upsert `schools` as `discovered` / `candidate` → enqueue official URL fetch if a website is known.
2. **Extract:** fetch official page → candidate rows (deadline, tests, GPA if printed).
3. **Review:** human approve → verified requirement/deadline rows → enqueue eligibility + recommendation recalc for affected profiles.
4. **Family:** save profile → `POST /api/checks` and `POST /api/recommendations` read **verified** rows only.
5. **Tracker:** family saves a school → tasks generated from verified document/test/interview requirements.

## 6. Config

Environment: `DATABASE_URL`, `VALKEY_URL`, `KEYCLOAK_*`, `CATALOG_JSON` (optional first seed), `DISCOVERY_USER_AGENT`, `CRAWL_DELAY_SECONDS`, `ALLOWED_DISCOVERY_HOSTS`. Job cadences stay in `job_schedules`. Recommendation weights stay in `recommendation_weights`.

## 7. Limits

- NCES files are **biennial / yearly**, not live. Discovery of *names* can be weekly; *deadlines* still need the school site.
- Many school sites block bots. Playwright + robots.txt will skip some hosts; those schools stay in the list with **Not verified yet**.
- Wikipedia is incomplete and not an official source for dates.
