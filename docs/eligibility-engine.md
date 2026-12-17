# BoardCheck — Eligibility engine

**Status:** Draft for approval — 13 December 2026.

## 1. Keep from Plan B

Four outcomes, hard fails first, then insufficient info, then outstanding requirements, then meet. Deadline day itself is still open; next calendar day is closed. Early-decision date does not close the school while the regular last date is ahead. `today` is `YYYY-MM-DD` string compare. Gender unlisted + single-sex → insufficient. Unverified deadline or missing boarding grades → insufficient. Required missing test while window open → eligible after completing outstanding requirements.

## 2. What changes

Evaluator reads **`school_requirements` + `school_deadlines`** for the profile’s `entry_year`. No per-school Python branches.

Requirement kinds and default logic:

| Kind | Fail if | Insufficient if |
| --- | --- | --- |
| boarding grade | entering grade not in published list | list empty / unverified |
| gender | girl/boy mismatches girls/boys school | unlisted + single-sex |
| age | DOB outside published window | rule exists and DOB missing |
| residency | state not in published list | — |
| deadline | today > verified last date (not rolling) | deadline unverified |
| test | after close and required test missing | required test rule missing |
| gpa | published minimum and GPA present and below | published minimum and GPA missing → outstanding or insufficient (treat as outstanding if window open) |
| other mandatory | published value not met | value unverified |

Missing **unpublished** GPA is not a fail.

## 3. Output per school

```
status, satisfied[], missing[], failed[], actions[], deadline, sources[]
```

Plain-language strings stay in the engine (same tone as current `eligibility.py`).

## 4. API

`POST /api/profiles/{id}/eligibility` writes `eligibility_runs` + items. `GET` latest. Recalc job reuses the same function.

## 5. Tests

Port existing Pytest cases (Exeter SSAT, closed day-after, St. Paul’s not enough tests, Groton grades). Add: GPA minimum only when a requirement row exists; no GPA row → cannot fail on GPA.
