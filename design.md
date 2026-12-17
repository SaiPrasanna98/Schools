# BoardCheck — Design

**Status:** Archived 13 December 2026. Stack table in section 2 still applies. Runtime architecture for the new product is `docs/architecture.md`.  
**Replaces:** the December 1 design that kept the catalog in a JavaScript file and kept student answers in the browser.

The product requirements stay in `spec.md`. This file is the technology stack and the system architecture.

## 1. What changed

BoardCheck is a hosted web application. Families sign in. Student profiles, eligibility checks, and the school catalog are stored in PostgreSQL. A scheduled collection pipeline reads school websites and proposes dates and rules. A reviewer confirms a date before a family sees it as verified.

The December 1 site (plain HTML, a Node static file server, and `js/schools.js`) is the retired prototype. It is not the architecture below.

## 2. Final technology stack

| Category | Technology | Purpose | License cost |
| --- | --- | --- | --- |
| Frontend framework | Next.js | Application framework | Free |
| Frontend library | React | User interface | Free |
| Language | TypeScript | Type-safe frontend development | Free |
| Styling | Tailwind CSS | Responsive design | Free |
| UI components | shadcn/ui | Reusable components | Free |
| Forms | React Hook Form | Form management | Free |
| Frontend validation | Zod | Input validation | Free |
| Server state | TanStack Query | API data management | Free |
| Backend framework | FastAPI | REST APIs and business logic | Free |
| Backend language | Python | Backend and automation | Free |
| Backend validation | Pydantic | Request and response validation | Free |
| Database | PostgreSQL | Persistent data storage | Free |
| ORM | SQLAlchemy | Database operations | Free |
| Database migrations | Alembic | Database schema management | Free |
| Authentication | Keycloak | Authentication and RBAC | Free |
| Web crawling | Scrapy | School discovery and monitoring | Free |
| HTML extraction | BeautifulSoup | Extract school information | Free |
| Browser automation | Playwright | JavaScript-rendered websites | Free |
| PDF extraction | PyMuPDF | Admissions document extraction | Free* |
| Background processing | Celery | Asynchronous tasks | Free |
| Job scheduling | Celery Beat | Recurring background jobs | Free |
| Message broker | Valkey | Task queue and caching | Free |
| API documentation | OpenAPI / Swagger | API documentation | Free |
| Backend testing | Pytest | Unit and integration testing | Free |
| Frontend testing | Vitest | Component and logic testing | Free |
| End-to-end testing | Playwright | Complete workflow testing | Free |
| Containerization | Docker Engine | Container management | Free |
| Container orchestration | Docker Compose | Multi-container deployment | Free |
| Reverse proxy | Nginx | Routing and security | Free |
| Metrics | Prometheus | Application monitoring | Free |
| Monitoring dashboard | Grafana OSS | System health dashboards | Free |
| Logging | Python logging + Grafana Loki | Centralized logs | Free |
| Version control | Git | Source code management | Free |
| CI/CD | Jenkins | Automated builds and deployment | Free |
| SSL | Let's Encrypt | HTTPS certificates | Free |

\*PyMuPDF uses AGPL/commercial dual licensing. PDF extraction uses **pypdf** under its permissive license unless a commercial PyMuPDF license is added. The rest of the table stays as chosen.

## 3. Final system architecture

### 3.1 Runtime containers

Docker Compose runs one stack. Nginx is the only public entry. It terminates Let's Encrypt HTTPS and routes by path.

| Container | Role |
| --- | --- |
| Nginx | HTTPS, routing `/` to Next.js and `/api/` to FastAPI |
| Next.js | React pages, forms, and TanStack Query calls |
| FastAPI | REST API, eligibility rules, review actions |
| PostgreSQL | Schools, sources, profiles, checks, crawl runs |
| Keycloak | Sign-in and roles: family, reviewer, admin |
| Valkey | Celery broker and short-lived cache |
| Celery worker | Crawl, extract, and eligibility jobs |
| Celery Beat | Reads job schedules from PostgreSQL and enqueues them. Cadence is configurable. |
| Prometheus | Metrics from FastAPI, workers, and Postgres |
| Grafana | Dashboards |
| Loki | Log store for API and worker logs |
| Jenkins | Builds images and deploys the Compose stack. Jenkins runs beside the stack, not inside the public site. |

```mermaid
flowchart LR
  browser[Browser]
  nginx[Nginx]
  web[Next.js]
  api[FastAPI]
  kc[Keycloak]
  db[(PostgreSQL)]
  valkey[Valkey]
  beat[Celery Beat]
  worker[Celery worker]
  sites[School websites and PDFs]

  browser --> nginx
  nginx --> web
  nginx --> api
  web --> api
  browser --> kc
  api --> kc
  api --> db
  api --> valkey
  beat --> valkey
  worker --> valkey
  worker --> db
  worker --> sites
```

### 3.2 Request path

1. The browser loads the Next.js app through Nginx.
2. Sign-in goes to Keycloak. Next.js receives an access token and sends it to FastAPI as `Authorization: Bearer`.
3. FastAPI checks the token with Keycloak and reads the role.
4. Zod validates the form in the browser. Pydantic validates the same payload on the API. SQLAlchemy reads and writes PostgreSQL.
5. TanStack Query loads schools, the saved profile, and results from the API. The browser is a cache of the latest response. PostgreSQL is the record.

There is no CSRF token. The API does not use a session cookie for authorization.

### 3.3 Roles

| Role | Can do |
| --- | --- |
| family | Search schools, save one student profile, run a check, open past results |
| reviewer | See extracted dates and rules, mark a fact verified or rejected, with the source URL |
| admin | Manage schools, exclusions, users' roles, and collection schedules |

A date is shown to a family only after a reviewer marks it verified, or the extractor stored it as unverified and the page says **Not verified yet**. A crawled date is never shown as fact on arrival.

### 3.4 Data held in PostgreSQL

- School, campus, exclusions, and official URLs
- Published rules by entering grade: boarding grades, gender, age, residency, tests
- Dates for the entry year: early decision, last application date, priority, rolling, financial aid, decision, reply
- For every date: source URL, last-checked time, verified or not, reviewer, and the page wording when the year was inferred from a named 2027-28 cycle
- Keycloak subject id, role, and the family profile (grade, date of birth, gender, state, tests, lives in the United States)
- Saved eligibility result for that profile and entry year
- Crawl run, page snapshot reference, and extracted candidate before review
- Job schedule: job name, enabled flag, cadence, and retry policy. An admin changes these in the app. Workers read the saved row.

Alembic owns schema changes.

### 3.5 Collection path

Celery Beat reads the saved schedule and enqueues a due job on Valkey. A worker runs it. The clock times below are the defaults seeded into PostgreSQL, not values written into code.

1. Scrapy discovers and fetches admissions URLs for US boarding schools.
2. BeautifulSoup reads static HTML.
3. Playwright runs when the admissions content is rendered in the browser.
4. pypdf reads text from an admissions PDF when the deadline is only in a document.
5. The worker writes a candidate row: field, value, source URL, and fetch time. It does not flip a family-facing date to verified.
6. A reviewer accepts or rejects the candidate in the Next.js review screen. Accept writes the verified school record.

Failed fetches and rejected candidates stay in the run log. Grafana and Loki show job failures. Prometheus counts pages fetched, candidates waiting, and API errors.

### 3.6 Eligibility path

FastAPI runs the check. The four results in `spec.md` stay the same: meets published rules, you can still finish this, does not meet a published rule, not enough information.

The API loads the saved profile and the verified catalog, writes the result set, and returns it. Next.js renders the groups. A later visit reloads the stored result until the family runs the check again.

### 3.7 Build and deploy

Git is the source. Jenkins runs Vitest, Pytest, and the Playwright end-to-end suite, builds the images, and updates the Compose deployment. Nginx serves the public HTTPS name with a Let's Encrypt certificate.

OpenAPI from FastAPI is the API contract. The TypeScript client follows that schema.

### 3.8 What this architecture does not add

BoardCheck still does not file an application with a school. The stack has no separate email or SMS provider. The hourly reminder job writes a reminder on the family account, which the app shows. Sending that reminder as email or SMS waits until a provider is added.

## 6. Automated background processes

Celery workers run every process below. Celery Beat starts the ones that follow a clock. The others start when the named step finishes. Both kinds are rows in PostgreSQL: an admin can enable, disable, or change the cadence without a new deploy. A code change is not required to move “daily” to “every six hours.”

The suggested schedule is the default seed.

| Background process | Suggested schedule |
| --- | --- |
| Discover new boarding schools | Weekly |
| Monitor admission deadlines | Daily |
| Monitor entrance exam requirements | Daily |
| Monitor eligibility requirements | Daily |
| Monitor tuition and fees | Weekly |
| Detect new admissions cycles | Weekly |
| Check official source availability | Daily |
| Identify duplicate schools | After discovery |
| Detect changed school information | After each crawl |
| Validate extracted information | After each extraction |
| Recalculate affected eligibility results | After approved changes |
| Generate deadline reminders | Hourly |
| Retry failed background jobs | Automatically |
| Database backup | Daily |
| Application health checks | Every minute |

Clock jobs use the saved cadence. “After discovery,” “after each crawl,” “after each extraction,” and “after approved changes” run when that step completes. “Automatically” means a failed job is re-queued with the saved retry count and backoff, and a sweeper re-queues jobs left in the failed state. Health checks also feed Prometheus. The daily backup is a database dump on the saved schedule.

Tuition and fees collected by the weekly job are stored as published figures. They are not a comparison or award calculator. Reminder rows are created for saved schools whose deadline falls inside the family’s reminder window. A reviewer still confirms a changed date before it is shown as verified, and only that approval triggers a recalculation of affected checks.
