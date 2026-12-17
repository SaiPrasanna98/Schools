# BoardCheck — Data pipeline

**Status:** Draft for approval — 13 December 2026.

## Jobs (PostgreSQL `job_schedules`, defaults only)

| Key | Default | Does |
| --- | --- | --- |
| discover_schools | weekly + on-demand | PSS, CCD, Wikidata, Wikipedia adapters |
| refresh_existing | daily | Re-fetch official URLs already on file |
| monitor_deadlines | daily | Extract dates from official pages/PDFs |
| monitor_exams | daily | Test rules |
| monitor_eligibility | daily | Grade/gender/age/residency/GPA if printed |
| monitor_tuition | weekly | Published fee text only |
| detect_cycles | weekly | 2028-29 / Fall 2028 mentions → candidates |
| check_sources | daily | HEAD/GET official URL; do not blank data on failure |
| identify_duplicates | after discovery | Merge flag |
| detect_changes | after crawl | Diff vs verified |
| validate_extraction | after extract | Drop empty/invalid candidates |
| recalculate_eligibility | after approve | Affected profiles |
| recalculate_recommendations | after approve or profile save | Affected profiles |
| generate_reminders | hourly | In-app notifications for saved schools in the 14-day window |
| retry_failed | automatic | From `retry_limit` |
| database_backup | daily | Dump |
| health_checks | 60s | Prometheus |

Celery Beat still ticks every 60 seconds and only runs clock jobs whose **saved** interval elapsed.

## Extract rules

- HTML: BeautifulSoup; Scrapy spider for link harvest on the same registered domain only.
- JS-heavy: Playwright if installed; else mark fetch `thin_content` and keep last verified.
- PDF: pypdf only.
- Date regex same honesty as FR-27/FR-28 (year required or cycle named on the same section).
- GPA/score: store only if a number is printed with a clear minimum; otherwise no requirement row.

## Failure policy

HTTP 4xx/5xx, robots deny, timeout: `job_runs.status=failed`, `school_sources.last_http_status` set, **verified columns unchanged**. UI shows last verified timestamp + stale warning if last_success older than 30 days.

## Recalc

Approving a deadline or requirement enqueues eligibility then recommendation for profiles that saved that school **or** last ran a full catalog check.
