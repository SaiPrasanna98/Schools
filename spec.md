# BoardCheck — Requirements Specification

**Status:** Archived 13 December 2026. This file is Plan B (11 December). The **active** requirements are `docs/requirements.md`. Prior plans are `docs/history.md`. Do not implement from this file.  
**Product type:** Boarding school finder (web application).  
**Date:** December 11, 2026  
**Admissions cycle shown at launch:** Fall 2027 entry.

This file is the requirements specification. The technology stack and system architecture are in `design.md`, sections 2 and 3. Application code for that architecture starts only after you approve this revision.

## 1. Summary

BoardCheck is a website for parents and students in the United States. It lists US boarding schools, shows the rules a student must meet to apply, and shows the last date to apply for Fall 2027.

A parent or student can also enter the student’s details and see, school by school, whether those details meet the rules that school has published.

BoardCheck does not submit applications. The family applies on the school’s own site, or on the portal the school names (such as Gateway or the Standard Application Online).

## 2. Name

Working name: **BoardCheck**.

What to call the product in one line: a **US boarding school finder**. It is a guide to eligibility and deadlines. It is not the school’s application form, and it is not an admissions office.

## 3. Who it is for

- A parent looking up schools for a child who already lives in the United States.
- A student in the United States checking schools on their own.

Both use the same pages. There is no separate parent mode or student mode in version 1.

Version 1 does not cover international applicants (students living outside the United States, visa paperwork, or English-proficiency tests such as TOEFL).

## 4. Problem

Each boarding school publishes its own grades, boarding rules, test rules, and dates. Those dates are easy to miss, and they are not the same school to school. For Fall 2027, many application deadlines fall on January 15, 2027, while others fall in December 2026 or on February 1, 2027. Some schools also set an earlier early-decision date, and some keep accepting applications on a rolling basis after a priority date.

Families need one place to see the published rules and the real last date, then a straight answer for their own child.

## 5. What version 1 does

1. Lists US schools that offer boarding, with search and filters.
2. On each school, states the published eligibility rules in plain language.
3. On each school, states the last date to apply for Fall 2027, or states that the date is rolling or not published.
4. Checks a student’s details against those published rules and returns a clear result for every school.
5. Links to the official admissions page so the family can confirm and apply there.

## 6. What version 1 does not do

- Sending an application, a fee, or a document to a school.
- Predicting admission, ranking schools, or scoring a student’s chances.
- International applicants.
- A tuition comparison or a financial-aid calculator. The weekly job stores published tuition and fees only.
- Reviews.
- Advice that replaces the school’s admissions office.
- Email or SMS delivery. The hourly job writes deadline reminders onto the family account for the app to show. A mail or SMS provider is not in the stack.

Sign-in, saved student profiles, and the school catalog are stored on the server. Authentication and roles are in Keycloak. School and student records are in PostgreSQL. The browser does not keep the official copy of a student’s answers. The API uses bearer tokens from Keycloak. It does not use CSRF tokens.

## 7. Definitions

| Term | Meaning in BoardCheck |
| --- | --- |
| Boarding school | A US school where students live at school during the academic week or the full week while they take classes. Five-day boarding and seven-day boarding both count. |
| Entry year | The fall the student would start. Launch data is Fall 2027. |
| Application last date | The final date the school still accepts an application for that entry year. If the school publishes an early-decision date and a later regular date, the regular date is the last date. The early-decision date is shown separately and labeled early decision. |
| Priority date | A date the school asks families to aim for when applications are still accepted afterward. It is not labeled as the last date unless the school says applications close that day. |
| Rolling | The school has not published a final closing date, or it accepts applications until the class is full. |
| Published rule | A rule printed on that school’s own admissions page for the current cycle (grade, gender, age, residency, or test). |
| Meets published rules | The student’s answers satisfy every published rule BoardCheck has on file, and the application window is still open. This is not an offer of admission. |

## 8. User journeys

### Browse

1. Open BoardCheck.
2. Search by school name, or filter the list (state, entering grade, girls / boys / coed, deadline still open, test rule, five-day or seven-day).
3. Open a school.
4. Read who can apply, the last date, and the link to apply on the school’s site.

### Check eligibility

1. Choose “Check eligibility.”
2. Confirm the student lives in the United States. If they do not, BoardCheck stops the check and explains that this version only covers students living in the United States. The school list remains available.
3. Enter entering grade, date of birth, gender, US state, and which tests the student has taken or scheduled.
4. See every school grouped by result, with one sentence explaining that result.
5. Open any school to read the source and the official link.

The parent or student signs in first. The profile and the check result are stored for that account and can be opened again later.

## 9. Functional requirements

### Catalog

- **FR-1.** BoardCheck lists US boarding schools for grades 6 through 12 and the postgraduate (PG) year. A school appears if it boards students in at least one of those grades.
- **FR-2.** Day-only schools, summer-only programs, and colleges are excluded.
- **FR-3.** Schools outside the United States are excluded, including Canadian and other international members of boarding associations.
- **FR-4.** Each school shows its name, city, state, the grades that can board, girls / boys / coed, five-day and/or seven-day boarding, and a short type label (for example independent, religious, military, arts, or public residential).
- **FR-5.** Search matches the school name. Filters and search run across the full catalog, including schools that are not on the current screen.
- **FR-6.** The list can be sorted by soonest application last date, by name, and by state. Schools with no verified date sort after schools that have one when sorting by date.
- **FR-7.** A school with no verified deadline stays in the list. Its date line reads **Not verified yet**. BoardCheck does not invent a date.

### School page

- **FR-8.** The school page states, in plain sentences, the published rules: boarding grades, gender, age cutoff if the school publishes one, state residency if the school publishes one, and the test rule for the entering grade.
- **FR-9.** The school page shows these dates when the school publishes them, each with its own label:
  - Early-decision deadline
  - Application last date (or “Rolling” / “Not published on the school site”)
  - Priority date, when applications continue after it
  - Financial aid application deadline
  - Decision release date
  - Family reply date
- **FR-10.** The application last date is the headline date. The other dates are secondary.
- **FR-11.** The page names where to apply (the school’s own form, Gateway, Standard Application Online, or another portal the school names) and links to the official admissions page.
- **FR-12.** The page shows the date BoardCheck last checked that school’s admissions page, and links to the page the date was taken from.
- **FR-13.** If today is after the application last date, the page says applications for Fall 2027 are closed and still shows the date that passed.
- **FR-14.** If the last date is within 14 days, the page says the deadline is coming up.

### Eligibility check

- **FR-15.** The form collects:
  - Lives in the United States: yes or no
  - Entering grade: 6, 7, 8, 9, 10, 11, 12, or PG
  - Date of birth
  - Gender: girl, boy, or not listed
  - US state of residence
  - Tests taken or already scheduled: SSAT, ISEE, PSAT, PreACT, SAT, ACT, or none yet
- **FR-16.** Entry year for the check is Fall 2027 in version 1.
- **FR-17.** Submitting the form returns one result per school in the catalog. The four results are:
  1. **Meets published rules** — every rule on file is satisfied and the application window is still open (fixed date still ahead, or rolling).
  2. **You can still finish this** — a required test is not taken or scheduled yet, and the application window is still open.
  3. **Does not meet a published rule** — boarding is not offered for that grade, the school boards only another gender, the student is outside a published age range, the student does not meet a published residency rule, or the application last date has passed.
  4. **Not enough information** — a rule needed for a yes or no is missing. This includes a single-sex school when gender is “not listed,” and any school whose deadline or test rule is not verified.
- **FR-18.** Each result includes one plain-language reason. Examples: “Boarding starts in grade 9.” “This school boards girls.” “Applications closed on January 15, 2027.” “SSAT or ISEE is required for grade 9. Add a test date before January 15, 2027.”
- **FR-19.** The results page shows a count for each of the four results.
- **FR-20.** Gender “not listed” satisfies a coed school. It does not satisfy a girls-only or boys-only school; that school is **Not enough information**.
- **FR-21.** Age is checked only when that school publishes an age or birthdate cutoff for the entering grade. BoardCheck does not invent an age window.
- **FR-22.** State of residence is an eligibility rule only when that school publishes a residency requirement (typical of some public residential schools). For every other school, state is a list filter only.
- **FR-23.** Test rules are stored per entering grade, because many schools ask for SSAT or ISEE in grades 9–10 and for PSAT, SAT, PreACT, or ACT in grades 11, 12, and PG.
- **FR-24.** A required test the student has not taken yet is **You can still finish this** while the window is open. It becomes part of **Does not meet a published rule** only after the application last date has passed. The closed date is the reason shown first.
- **FR-25.** “Test optional” and “test not required” satisfy the test rule even when the student selects none yet.
- **FR-26.** The checker never says the student will be admitted, rejected, or likely to get in. The strongest positive result is **Meets published rules**.

### Honesty and sources

- **FR-27.** A calendar date is shown only when it was read from that school’s own admissions or financial-aid page for the Fall 2027 cycle. A date copied from a blog, a forum, or another directory is not shown as fact.
- **FR-28.** If the school’s page prints a full date including the year, BoardCheck uses that date. If the page names the entry year (Fall 2027 or the 2027–28 school year) and, in that same deadline section, gives a month and day, BoardCheck uses that month and day in 2027 and shows the school’s wording beside the date. If the page gives a month and day with no entry year and no calendar year, the date stays **Not verified yet**.
- **FR-29.** Every school page and every result carries this meaning, in plain words: BoardCheck compares answers with published rules. Schools also read grades, recommendations, and interviews. Dates change. Confirm on the school’s site before applying.
- **FR-30.** When the next admissions cycle begins, Fall 2027 dates are retired. They are not shown as the current last date.

## 10. What “all schools” means

“All” has to be checkable.

1. The catalog’s universe is every school in the United States that currently houses students for the academic year in any grade from 6 through PG.
2. The starting list is US members of The Association of Boarding Schools (TABS). TABS has on the order of 215 member schools, and some of those are outside the United States. Non-US members are recorded on the exclusions list, not in the catalog.
3. US boarding schools that are not TABS members are added when a public source confirms they board students. That includes public residential schools and schools in other associations.
4. Every candidate school ends in exactly one place: the catalog, or an exclusions list with a reason (closed, day-only, summer-only, outside the US, no longer boarding, or duplicate campus).
5. Version 1 is complete only when each catalog school has been checked once against its own admissions page for Fall 2027. The allowed outcomes of that check are: a verified last date, a verified rolling status, or **Not verified yet** because the school did not publish a date.

Third-party deadline roundups may be used as a to-do list for which pages to open. They are not the source of a date shown to families.

## 11. Information stored for each school

Each catalog record holds:

- School name, city, state, and official admissions URL
- Application URL and portal name
- Type labels
- Gender policy: coed, girls, or boys
- Grades in which boarding is offered
- Boarding pattern: five-day, seven-day, or both
- Residency rule, if the school publishes one
- Age or birthdate cutoff by grade, if the school publishes one
- Test rule by entering grade: a list of accepted tests that are required (any one of them counts), or optional, or not required
- Early-decision date, application last date, priority date, rolling flag
- Financial aid deadline, decision date, and reply date when published
- For every date: source URL, the day it was checked, and whether it is verified for Fall 2027

The exclusions list holds the school or campus name and the reason it is excluded.

## 12. Pages

| Page | Purpose |
| --- | --- |
| Home | One-sentence explanation, search, and two actions: browse schools, check eligibility. |
| School list | Full catalog with search, filters, sort, and the headline last date on each row. |
| School | Rules, dates, official link, last-checked date, disclaimer. |
| Check | The student form. |
| Results | Four groups, counts, and a reason on each school. |
| About the dates | How a date gets onto the site, what Fall 2027 means, and the disclaimer in full. |

## 13. Non-functional requirements

- **NFR-1.** The site works in a phone browser and a desktop browser. The list, the form, and the results are usable at both sizes.
- **NFR-2.** A family signs in through Keycloak before a check is saved. Roles are family, reviewer, and admin.
- **NFR-3.** Dates are written as month, day, and year, for example January 15, 2027.
- **NFR-4.** Language stays plain enough for a parent and for a middle-school or high-school student.
- **NFR-5.** Empty filters say that no school matched, and the visitor can clear filters.
- **NFR-6.** If the catalog fails to load, the page says so and does not show a partial list as if it were complete.

## 14. Acceptance criteria

Version 1 is accepted when all of the following are true:

1. The catalog and the exclusions list together account for the school universe in section 10.
2. Every catalog school has a Fall 2027 check against its own admissions page, recorded with a last-checked date.
3. No application last date is displayed unless FR-27 and FR-28 are met.
4. Filtering by a state, a grade, and “deadline still open” returns only schools that match all three, from the full catalog.
5. A sample student who lives in the United States, is entering grade 9, and has an SSAT scheduled receives **Meets published rules** only for coed or matching single-sex schools that board grade 9, accept the SSAT for grade 9, have no conflicting published age or residency rule, and are still open for Fall 2027.
6. The same student with no test yet receives **You can still finish this** for schools that require a test and are still open.
7. A student who does not live in the United States cannot complete the check and sees the explanation in section 8.
8. A school whose deadline was yesterday shows **Does not meet a published rule** with the closed date, on both the school page and the results.
9. Girls-only and boys-only schools follow FR-20.
10. Every result and every school page includes the disclaimer in FR-29.
11. A signed-in family’s profile and check are stored in PostgreSQL. BoardCheck still does not submit an application to a school.
12. The browse path and the check path work on a phone-width browser and a desktop-width browser.

## 15. Decisions already made

| Topic | Decision |
| --- | --- |
| Country | United States only |
| Users | Parents and students |
| Version 1 job | School list and eligibility check |
| Applications inside BoardCheck | No. Information and official links only |
| Accounts and stored profiles | Yes. Keycloak for sign-in and roles. PostgreSQL for profiles, checks, and the catalog |
| Technology | The stack and architecture in `design.md` sections 2 and 3 |
| Applicant location | Student already lives in the United States |
| Coverage | The full US boarding universe in section 10, not a sample of 20 |

## 16. Assumptions to correct if they are wrong

These are part of the draft. Say if you want any of them changed.

1. BoardCheck is a website, including on a phone browser. Version 1 is not an App Store or Play Store app.
2. The name is BoardCheck.
3. The first cycle is Fall 2027, which matches the current admissions season on December 1, 2026.
4. Grades 6 through PG are included. Junior boarding and postgraduate years stay in the list, and the grade filter removes them when they are not relevant.
5. Five-day boarding counts as boarding.
6. Public residential, military, religious, and arts boarding schools are included, with a type label, so they can be filtered.
7. The financial aid deadline, early-decision date, decision date, and reply date are shown when the school publishes them. The headline remains the application last date.
8. “Meets published rules” is the strongest result. The site does not claim the student will be admitted. US boarding admission also depends on grades, recommendations, and interviews, which this checker does not score.

## 17. Approval

Reply with **approved** to accept this revision, or list the changes you want.

`design.md` sections 2 and 3 are the stack and the architecture. The new application code has not been started. After approval, work follows `tasks.md`, one task at a time, beginning with TASK-005.

No `docs/emta-data.md` file exists in this project, so no metadata file was added.
