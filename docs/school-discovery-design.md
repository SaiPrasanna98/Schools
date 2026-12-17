# BoardCheck — School discovery design

**Status:** Draft for approval — 13 December 2026.

## 1. Problem with the current code

`discover_schools` today counts rows already in PostgreSQL (usually the `js/schools.js` seed) and then runs name+state duplicate linking. It does **not** search the internet for unknown schools. That is the gap this design closes.

## 2. Decision (checked 13 December 2026)

Use **free government files and free public APIs**, then official school HTML/PDF. No paid APIs.

| Source | How | What we take | What we never take from it |
| --- | --- | --- | --- |
| NCES PSS 2023–24 public-use CSV | HTTPS download of the official zip from nces.ed.gov | Name, city, state, grades, association flags including TABS (P635), identifiers | Deadlines, GPA, fees (not in PSS as live admissions facts) |
| NCES CCD directory files | Official zip from nces.ed.gov | Public / residential school names and locations | Same |
| Wikidata SPARQL | `query-next.wikidata.org/sparql` | Items instance of boarding school, country US, website if present | Dates |
| Wikipedia REST | `en.wikipedia.org/w/rest.php/v1/page/List_of_boarding_schools_in_the_United_States` | Notable-list names (same universe as the old catalog builder) | Dates |
| Official school site | httpx / Playwright / pypdf after robots.txt | Deadlines, tests, apply URL, published GPA | Anything not on the page |

**Not used:** USAnaru (commercial-use license), Niche, GreatSchools, scraping TABS members-only pages if robots or terms forbid it.

## 3. Pipeline

1. Job `discover_schools` (weekly default, also admin on-demand) runs each adapter in turn.
2. Normalize name+state → match existing `schools.id` or insert a new slug.
3. Write `school_sources` with external id.
4. If status cannot be proven “boarding,” leave `status=unknown` and send to the verification queue; do not show as a confirmed boarding school until a reviewer or an official page confirms boarding.
5. If a website is known and robots allow, enqueue `refresh_school` for that URL.
6. `identify_duplicates` runs after the batch (existing name+state logic, plus NCES id match).

PSS is a **directory of many private schools**, not only boarding. Adapter must filter: TABS flag and/or other residential indicators in the codebook, then still require confirmation of boarding before family-facing “boarding school” status.

## 4. On-demand

- Admin: “Run discovery now” → `POST /api/jobs/discover_schools`.
- Admin or family (signed-in): “Refresh this school” → fetch **that** official URL only, not the whole NCES file.

## 5. Safety

- Allow-list hosts in `ALLOWED_DISCOVERY_HOSTS` plus each school’s registered domain.
- Reject private IPs (SSRF).
- Honor robots.txt; skip and log.
- `CRAWL_DELAY_SECONDS` between school fetches.
- User-Agent identifies BoardCheck + contact email env.

## 6. Honest limits

- New schools appear when they show up in NCES (slow), Wikidata/Wikipedia, or an official site we already have. Brand-new schools with no public listing will be late.
- Wikipedia lists are incomplete and include closed campuses; exclusions table still required.
- Discovery **names** schools. Verification of Fall 2027 dates is a **different** job against the official admissions URL.
