# BoardCheck — Database design

**Status:** Draft for approval — 13 December 2026.  
Production truth: **PostgreSQL**. Alembic owns schema. Local tests may use SQLite with the same models.

## 1. Keep from today

`schools` (including verified date columns), `exclusions`, `users`, `eligibility_runs`, `candidates`, `job_schedules`, `job_runs`, `reminders`.

Alembic **002** (after approval) adds the tables below. Do not drop existing school ids (`phillips-exeter-academy-nh`, …).

## 2. New / extended tables

### Identity

- **users** — Keycloak `subject`, username, role (`family` | `reviewer` | `admin`).
- **student_profiles** — `user_id`, display name, lives_in_us, current_grade, entering_grade, dob, gender, us_state, entry_year, gpa, gpa_scale, tests JSON, interests JSON, activities JSON, sports JSON, preferred_states JSON, boarding_preference, school_types JSON, annual_budget, wants_aid, updated_at.

### Schools

- **schools** — identity + location + website + boarding flags + `status` (`open` | `closed` | `day_only` | `duplicate` | `unknown`) + `duplicate_of` + `list_source`.
- **school_sources** — school_id, kind (`nces_pss` | `nces_ccd` | `wikidata` | `wikipedia` | `official_html` | `official_pdf` | `legacy_seed`), external_id, url, last_success_at, last_http_status, robots_allowed.
- **admissions_cycles** — school_id, entry_year, label (e.g. 2027-28), status (`current` | `retired`).
- **school_requirements** — school_id, cycle_id, kind (`grade` | `age` | `gender` | `residency` | `gpa` | `test` | `document` | `interview` | `recommendation` | `fee` | `other`), operator, value JSON, grade_scope, mandatory, verified, source_url, last_checked, reviewer_id.
- **school_deadlines** — school_id, cycle_id, kind (`application` | `early_decision` | `priority` | `financial_aid` | `decision` | `reply`), date_iso, rolling, verified, source_url, last_checked, year_basis.
- **school_programs** — academics, activities, sports text/JSON, verified flag, source.
- **school_costs** — tuition_text, boarding_fee_text, aid_text, source, verified, last_checked. (Published text only; not a calculator.)
- **school_portals** — portal_name, application_url, admissions_url.

### Pipeline

- **discovery_runs** — source, started_at, counts inserted/updated/failed.
- **candidates** — already exists; add `cycle_id`, `requirement_kind`, `raw_snippet`.
- **change_events** — old_value, new_value, school_id, field, status (`pending` | `approved` | `rejected`).
- **job_schedules / job_runs** — keep.

### Family product

- **eligibility_runs** — keep; point at `profile_id`.
- **eligibility_result_items** — run_id, school_id, status, satisfied JSON, missing JSON, failed JSON, actions JSON.
- **recommendation_runs** — profile_id, created_at, weight_snapshot JSON.
- **recommendation_items** — run_id, school_id, rank, score, band (`confirmed` | `conditional` | `uncertain`), reasons JSON, completeness 0–1.
- **recommendation_weights** — key, weight, enabled (admin-editable).
- **saved_schools** — profile_id, school_id.
- **applications** — saved_school_id, status, notes.
- **application_tasks** — application_id, title, due_on, done.
- **notifications** — user_id, message, due_on, read_at (replaces/extends reminders).
- **audit_log** — actor, action, entity, payload, at.

## 3. Indexes

`schools(state)`, `schools(status)`, `school_requirements(school_id, cycle_id, kind)`, `school_deadlines(date_iso)` where verified, `student_profiles(user_id)`, unique `(profile_id, school_id)` on saved_schools.

## 4. Integrity

- Do not delete a verified deadline when a crawl returns empty; write a failed `job_run` instead.
- Approve candidate and write requirement/deadline in **one transaction**.
- Soft-status schools rather than DELETE, except true duplicates merged into `duplicate_of`.

## 5. Backup

Daily job: `pg_dump` in Compose; JSON export of schools+requirements when DATABASE_URL is SQLite. Restore is documented in `deployment.md`.
