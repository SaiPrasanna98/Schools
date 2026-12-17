# BoardCheck — Saved prior plans

This file freezes what you asked for in earlier turns so the new plan does not lose it. The **active** plan is `docs/requirements.md` and the other files listed there. Do not treat this file as the build spec.

Date of this archive: 13 December 2026.

## Conversation thread

All of this came from the BoardCheck chat that started as “list boarding schools, eligibility, last date” and ended as a dynamic discovery + recommendation platform.

## Plan A — First product ask (before accounts)

You asked for an app that lists boarding schools, checks eligibility, and shows application last dates.

Locked answers from that round:

- Country: **USA only**.
- Users: **parents and students**.
- Job: **both** a searchable list **and** an eligibility checker.
- Use: **information and official links only**. BoardCheck does **not** file applications.
- Applicants: students **already living in the US**.
- Coverage: **all** US boarding schools (grades 6–PG, 5-day counts, public / military / religious / arts included).
- Dates must come from **each school’s own admissions page**. Unverified dates say **Not verified yet**.
- Strongest result: **Meets published rules**, not an offer of admission.
- No CSRF tokens.

A static HTML prototype was built (`index.html`, `js/schools.js`, `js/eligibility.js`). That prototype is **retired** as the product, but the catalog file may still be used as **initial** data only.

## Plan B — Enterprise stack (approved 11 December 2026)

You rejected “no accounts / browser-only / no shortlists.” You supplied the free stack:

Next.js, React, TypeScript, Tailwind, shadcn/ui, React Hook Form, Zod, TanStack Query, FastAPI, Python, Pydantic, PostgreSQL, SQLAlchemy, Alembic, Keycloak, Scrapy, BeautifulSoup, Playwright, PyMuPDF (implementation uses **pypdf** unless a commercial PyMuPDF license is added), Celery, Celery Beat, Valkey, OpenAPI, Pytest, Vitest, Playwright e2e, Docker, Compose, Nginx, Prometheus, Grafana OSS, Python logging + Loki, Git, Jenkins, Let’s Encrypt.

Architecture: Nginx → Next.js + FastAPI; PostgreSQL is the record; Keycloak bearer tokens; Celery jobs with **schedules in PostgreSQL**, not hardcoded.

Fifteen background processes (discover weekly, deadlines/exams/eligibility daily, tuition and new cycles weekly, source checks daily, duplicates after discovery, changes after crawl, validate after extraction, recalc after approved changes, reminders hourly, retry automatic, backup daily, health every minute).

You replied **approved**. `spec.md` and `design.md` at the repo root are this plan. Code for TASK-005 through TASK-009 was started against it.

What that plan still **did not** include: ranking “best” schools, GPA matching, a large parent/admin portal, or discovering schools **beyond** a seeded file.

## Plan C — “Implement full” (11 December 2026)

You asked to recheck everything you gave and implement it. The code that exists today is that slice: seed from `js/schools.js`, eligibility port, sign-in, school list, check, results, reminder rows, candidate review, job_schedule rows, Compose ops configs. Docker is not installed on the build PC, so local run uses SQLite + a Keycloak stand-in.

## Plan D — Revised vision (13 December 2026) — now the active plan

You said the current app is not the product: no frozen catalog, online discovery, richer profiles, eligibility **and** a separate recommendation page, application tracking, full public/parent/admin pages.

Follow-up answers (13 December 2026):

- Discovery: **free** government files and **free** APIs, plus official school HTML/PDF and robots.txt. **No paid APIs.** Do not use sources that ban commercial products.
- Recommendations: **weighted score**. Eligibility first. No machine learning in this version.
- International / TOEFL: **out**. US-resident students only.
- Extra legal “parent owns account + consent product”: **out**. One signed-in user with student profile(s) in PostgreSQL.

## What never changed across A–D

- Name: BoardCheck.
- US boarding schools, grades 6–PG.
- Do not submit applications to schools.
- Do not invent unpublished dates, GPA cutoffs, or test scores.
- Official apply link on the school record.
- Bearer auth, no CSRF.
- Reviewer confirms uncertain facts before families see them as verified.
- Failed crawls must not wipe verified data.
- Email/SMS sending is **not** in the stack; reminders are in-app records until a provider is approved.
