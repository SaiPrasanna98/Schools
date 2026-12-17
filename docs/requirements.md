# BoardCheck — Requirements

**Handoff / overall briefing:** `docs/OVERVIEW.md`  
**Status:** Draft for approval — 13 December 2026.  
**Supersedes:** root `spec.md` (11 December 2026 Plan B). Frozen text of older plans: `docs/history.md`.  
**Do not write product code until this file and the sibling docs are approved.**

## 1. Product

BoardCheck is a continuously running US boarding-school **discovery**, **eligibility**, and **personalized recommendation** website for parents and students who already live in the United States. Launch cycle: **Fall 2027**.

It is not a static directory, not a spreadsheet in a browser, and not a school admissions office.

## 2. Goals (from the whole conversation)

1. Find US boarding schools from **online free sources**, not from a code file as the permanent list.
2. Keep school facts in **PostgreSQL** and refresh them with background jobs.
3. Let a signed-in family save a **student profile** and update it.
4. Compare that profile to **verified published rules** (eligibility).
5. On a **separate** page, rank **best-fit** schools with a weighted score and a plain-language reason.
6. Show **where to apply** (official site or named portal). Never file the application.
7. Help the family track saved schools, tasks, and deadlines **inside the app**.
8. Let admins run discovery, review facts, watch jobs, and change schedules without a redeploy.

## 3. Explicit non-goals

- Submitting applications, fees, or documents to schools.
- Paid APIs, paid scrapers, paid AI, or commercial data licenses.
- Machine-learning ranking.
- International applicants, visas, TOEFL.
- A separate legal parental-consent product.
- Email or SMS until a provider is approved (in-app notifications only).
- Inventing unpublished GPA, test cutoffs, or dates.
- Presenting a fit score as an admission probability.

## 4. Users and roles

| Role | Who | Can do |
| --- | --- | --- |
| family | Parent or student, one Keycloak login | Profiles, discover, eligibility, recommendations, saved schools, tracker, calendar, in-app notifications, settings |
| reviewer | Staff | Verification queue, detected changes, cannot change recommendation weights unless also admin |
| admin | Staff | All reviewer actions plus discovery controls, job schedules, users, audit, system health, recommendation weights |

One login may hold **one or more student profiles**. There is no extra consent workflow in this version.

## 5. School coverage

Universe: every school in the United States that currently houses students for the academic year in any grade **6 through PG**. Five-day boarding counts. Public residential, military, religious, and arts boarding schools are included.

Closed, day-only, summer-only, college, duplicate, non-US, and “no longer boarding” entities go to an exclusions table with a reason. They stay out of family search unless restored.

The first load may copy the existing `js/schools.js` rows into PostgreSQL so verified Fall 2027 dates are not thrown away. After that, **discovery jobs** add and update schools. Editing a JavaScript file is not required to add a school.

## 6. Discovery and collection

See `school-discovery-design.md` and `data-pipeline.md`.

Allowed sources:

- NCES Private School Universe Survey (PSS) public-use CSV (US government, free).
- NCES Common Core of Data (CCD) public school directory files (free).
- Wikipedia / Wikidata **free APIs**.
- Official school websites and admissions PDFs, respecting robots.txt, rate limits, and terms.

Forbidden as production sources: paid directories, Niche/GreatSchools APIs, and any “free” API whose terms ban commercial products (including USAnaru).

Discovery may run on a schedule **or** on demand from the admin (and a family “refresh this school” request that only re-fetches that school’s official URL).

A family-facing deadline, GPA rule, or test rule is shown as **verified** only after a reviewer accepts a candidate **or** the value was already verified from the school’s own page (the six existing verified dates stay). Unverified: **Not verified yet**. Conflicting extracts: flagged for review. Failed crawl: keep last verified value and show a freshness warning.

Every stored fact has: source URL or dataset name, last successful check, verification status, admissions cycle.

## 7. Student profile

Persisted in PostgreSQL. Fields are **optional except** those needed to run a check: lives in US (must be yes to run eligibility/recommendations), entering grade, gender, US state, intended entry year (default Fall 2027).

Optional: DOB, GPA and scale, subject grades, tests taken/scheduled with scores/percentiles, interests, activities, sports, location preference, boarding preference (5-day / 7-day / either), school type preference, annual budget, financial-aid interest.

Empty optional fields never count as a fail. They only reduce recommendation completeness.

## 8. Eligibility (separate from recommendations)

See `eligibility-engine.md`.

Four results, names aligned with the original checker:

1. **Meets published eligibility requirements**
2. **Eligible after completing outstanding requirements** (was “You can still finish this”)
3. **Does not meet published eligibility requirements**
4. **Insufficient verified information**

Each result lists satisfied rules, missing rules, failed rules, next actions, deadlines, and official sources. Missing school data is never treated as a pass or a fail.

Rules are **rows in PostgreSQL** (requirement type, operator, value, grade, cycle, source). Code is a generic evaluator, not a per-school `if school == Exeter` block.

## 9. Recommendations (mandatory, separate page)

See `recommendation-engine.md`.

Order:

1. Drop or mark **not a confirmed match** if a **mandatory published** rule fails.
2. Score remaining schools with configurable weights (academic fit only when the school published a bar; otherwise mark academic fit as “cannot be fully assessed”).
3. Rank and explain.

Score is **suitability**, not chance of admission. Users can change preferences and regenerate. Recalc after profile edits or after a reviewer approves a school change that affects that student.

## 10. Application management

Per saved school: official apply URL, portal name, deadline, tests, documents, fee if published, interview, recommendations, outstanding tasks, family-set status (not started / in progress / submitted / waitlisted / accepted / declined / withdrawn). BoardCheck never posts to the school.

Deadline reminders are in-app notification rows (hourly job). No email/SMS in this version.

## 11. Pages

### Public (signed-out)

Home, Discover Schools (search/filter; deeper actions ask to sign in), School Details (read-only facts), Admission Requirements (that school), Upcoming Deadlines (verified dates only). School Comparison requires sign-in.

### Family portal (signed-in)

Home still available. Plus: Dashboard, Student Profiles, Discover Schools, School Details, School Comparison, Eligibility Assessment, **Recommended Schools**, Saved Schools, Admission Readiness, Application Tracker, Deadline Calendar, Notifications, Account Settings.

### Admin portal (reviewer/admin)

Administration Dashboard, School Management, Discovery Management, Data Verification Queue, Detected Changes, Admissions Cycle Management, Background Job Monitoring, Failed Job Management, Recommendation Configuration (admin), User Management (admin), Audit History, System Health.

## 12. Honesty copy (unchanged from Plan B)

Dates and GPA/test cutoffs shown as fact must come from the school’s own page (or the official PDF it links). BoardCheck compares published rules. Schools also use grades, recommendations, and interviews. Confirm on the school site before applying.

## 13. Acceptance (must all be true)

- A school that appears only in NCES/Wikidata/Wikipedia (not in `js/schools.js`) can be inserted by a discovery job into PostgreSQL without a code change.
- Family search reads PostgreSQL, not the JS file.
- Background jobs run with Celery even if nobody has the website open.
- Verified changes show after reviewer approval, no redeploy.
- Student profiles persist in PostgreSQL.
- Eligibility uses verified requirement rows.
- Recommended Schools is a separate page with rank, explanation, completeness, and no confirmed match if a mandatory published rule fails.
- Official apply links show when stored.
- Admins can monitor jobs and the verification queue.
- Pytest + Vitest + Playwright cover discovery insert, eligibility, recommendation ranking, and sign-in.
- Compose deploy uses the approved stack.

## 14. Approval

Reply **approved** to this document set, or list changes. Code for the new plan starts only after that.
