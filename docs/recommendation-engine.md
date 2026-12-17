# BoardCheck — Recommendation engine

**Status:** Draft for approval — 13 December 2026.  
**Algorithm:** weighted score. **Not** scikit-learn, **not** ML.

## 1. Separate from eligibility

Eligibility page = pass/fail vs published rules.  
Recommended Schools page = ranked **fit** among schools that did not fail a **mandatory published** rule.

A school that **does not meet** a mandatory published requirement is **not** shown as a confirmed recommended match. It may appear in a collapsed “not eligible” list with the failed rule, never with a high confirmed score.

## 2. Inputs

Student profile (optional fields skipped). Verified school requirements, programs, costs text, location, boarding pattern, deadlines still open.

## 3. Default weights (`recommendation_weights`, admin-editable)

| Key | Default | Notes |
| --- | --- | --- |
| eligibility_gate | n/a | Hard filter, not a weight |
| location | 20 | Preferred states vs school.state |
| boarding_pattern | 10 | 5-day / 7-day |
| school_type | 10 | independent, arts, military, … |
| academics_interest | 15 | Keyword overlap with verified program text |
| activities | 10 | Same |
| sports | 10 | Same |
| budget | 15 | Only if school published a number **and** profile has budget; else skip and lower completeness |
| aid_interest | 5 | If school published aid and profile wants aid |
| open_window | 5 | Verified deadline still open |

Academic **GPA/score** comparison is a **modifier**: if the school published a minimum and the student meets it, add a small bonus inside academics; if below, the eligibility gate already blocked confirmed match. If the school published nothing, completeness drops and the explanation says academic compatibility cannot be fully assessed.

## 4. Score

For each remaining school: sum(weight_i * fit_i) / sum(weights of **applicable** criteria). Fit_i is 0–1. Completeness = applicable_weights / all_default_weights.

Bands: `confirmed` (eligibility meets or outstanding, completeness ≥ 0.4), `conditional` (outstanding requirements), `uncertain` (completeness low).

## 5. Explanation

Each item stores 3–6 bullets: why recommended, strengths, missing requirements, sources. UI must show: rank, score percent, completeness, band, “not an admission probability.”

## 6. Recalc

On profile save, on preference tweak, on approved school change. Users tap “Regenerate” on the Recommended Schools page.

## 7. Tests

- Mandatory gender fail → not in confirmed list.
- Two schools both meet; preferred state matches only one → that one ranks higher.
- No published GPA → explanation contains cannot be fully assessed; school can still rank on location.
- Changing location preference changes order without a deploy.
