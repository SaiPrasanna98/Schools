from __future__ import annotations

import re

MONTHS = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
]


def format_date(iso: str | None) -> str:
    if not iso:
        return ""
    year, month, day = (int(part) for part in iso.split("-"))
    return f"{MONTHS[month - 1]} {day}, {year}"


def format_grade(grade: str) -> str:
    if grade == "PG":
        return "the postgraduate year"
    return f"grade {grade}"


def join_or(items: list[str]) -> str:
    if not items:
        return ""
    if len(items) == 1:
        return items[0]
    if len(items) == 2:
        return f"{items[0]} or {items[1]}"
    return f"{', '.join(items[:-1])}, or {items[-1]}"


def days_until(today: str, deadline: str) -> int:
    def utc(iso: str) -> int:
        year, month, day = (int(part) for part in iso.split("-"))
        import datetime

        return int(datetime.date(year, month, day).toordinal())

    return utc(deadline) - utc(today)


def age_on(dob: str, as_of: str) -> int:
    birth_year, birth_month, birth_day = (int(part) for part in dob.split("-"))
    as_of_year, as_of_month, as_of_day = (int(part) for part in as_of.split("-"))
    age = as_of_year - birth_year
    if as_of_month < birth_month or (as_of_month == birth_month and as_of_day < birth_day):
        age -= 1
    return age


def deadline_status(school: dict, today: str) -> str:
    dates = school.get("dates") or {}
    if not dates.get("verified"):
        return "not_verified"
    if dates.get("rolling") and not dates.get("applicationDeadline"):
        return "rolling"
    deadline = dates.get("applicationDeadline")
    if not deadline:
        return "not_verified"
    if today > deadline:
        return "closed"
    if days_until(today, deadline) <= 14:
        return "closing_soon"
    return "open"


def _result(status: str, reason: str, school: dict, today: str) -> dict:
    return {
        "status": status,
        "reason": reason,
        "deadlineStatus": deadline_status(school, today),
        "schoolId": school["id"],
    }


def evaluate_school(student: dict, school: dict, today: str) -> dict:
    grade = student["enteringGrade"]
    grades = school.get("boardingGrades")
    dates = school.get("dates") or {}

    if isinstance(grades, list) and grades and grade not in grades:
        return _result("does_not_meet", f"Boarding is not offered for {format_grade(grade)}.", school, today)

    policy = school.get("genderPolicy")
    if policy in ("girls", "boys") and student.get("gender") in ("girl", "boy"):
        expected = "girl" if policy == "girls" else "boy"
        if student["gender"] != expected:
            who = "girls" if policy == "girls" else "boys"
            return _result("does_not_meet", f"This school boards {who}.", school, today)

    age_rule = next((rule for rule in (school.get("ageRules") or []) if rule.get("grade") == grade), None)
    if age_rule and student.get("dateOfBirth"):
        age = age_on(student["dateOfBirth"], age_rule["asOf"])
        if age < age_rule["min"] or age > age_rule["max"]:
            return _result(
                "does_not_meet",
                f"The published age range for {format_grade(grade)} is {age_rule['min']} to {age_rule['max']} on {format_date(age_rule['asOf'])}.",
                school,
                today,
            )

    residency = school.get("residencyStates") or []
    if residency and student.get("state") not in residency:
        return _result(
            "does_not_meet",
            "This school publishes a residency rule that does not include the student’s state.",
            school,
            today,
        )

    status = deadline_status(school, today)
    if status == "closed":
        return _result(
            "does_not_meet",
            f"Applications for Fall {dates.get('entryYear', 2027)} closed on {format_date(dates.get('applicationDeadline'))}.",
            school,
            today,
        )

    if policy in ("girls", "boys") and student.get("gender") == "unlisted":
        who = "girls" if policy == "girls" else "boys"
        return _result("not_enough", f"This school boards {who}. Choose girl or boy to check this rule.", school, today)

    if not isinstance(grades, list) or not grades:
        return _result("not_enough", "The grades that can board are not verified yet.", school, today)

    if status == "not_verified":
        return _result(
            "not_enough",
            f"The Fall {dates.get('entryYear') or 2027} application date is not verified yet.",
            school,
            today,
        )

    test_rule = (school.get("testPolicy") or {}).get(grade)
    if not test_rule:
        return _result("not_enough", f"The test rule for {format_grade(grade)} is not verified yet.", school, today)

    if age_rule and not student.get("dateOfBirth"):
        return _result("not_enough", "A date of birth is needed to check the published age rule.", school, today)

    gpa_min = school.get("gpaMinimum")
    if gpa_min and student.get("gpa"):
        try:
            if float(student["gpa"]) < float(gpa_min):
                return _result("does_not_meet", f"The published GPA minimum is {gpa_min}.", school, today)
        except ValueError:
            pass
    if gpa_min and not student.get("gpa"):
        return _result(
            "can_finish",
            f"This school publishes a GPA minimum of {gpa_min}. Add a GPA to finish this check.",
            school,
            today,
        )

    if test_rule.get("mode") == "required":
        taken = student.get("tests") or []
        if not any(test in taken for test in test_rule.get("anyOf") or []):
            if dates.get("applicationDeadline") and not dates.get("rolling"):
                when = f" Take or schedule one before {format_date(dates.get('applicationDeadline'))}."
            else:
                when = " The application window is still open."
            return _result(
                "can_finish",
                f"{join_or(test_rule.get('anyOf') or [])} is required for {format_grade(grade)}.{when}",
                school,
                today,
            )

    return _result(
        "meets",
        "The published rules on file match this student, and the application window is still open.",
        school,
        today,
    )


def summarize(results: list[dict]) -> dict:
    return {
        "meets": sum(1 for item in results if item["status"] == "meets"),
        "can_finish": sum(1 for item in results if item["status"] == "can_finish"),
        "does_not_meet": sum(1 for item in results if item["status"] == "does_not_meet"),
        "not_enough": sum(1 for item in results if item["status"] == "not_enough"),
    }


def filter_schools(schools: list[dict], filters: dict, today: str) -> list[dict]:
    query = (filters.get("query") or "").strip().lower()
    kept = []
    for school in schools:
        if query:
            haystack = " ".join([school["name"], school.get("city") or "", *(school.get("aliases") or [])]).lower()
            if query not in haystack:
                continue
        if filters.get("state") and school.get("state") != filters["state"]:
            continue
        if filters.get("grade"):
            grades = school.get("boardingGrades") or []
            if filters["grade"] not in grades:
                continue
        if filters.get("genderPolicy") and school.get("genderPolicy") != filters["genderPolicy"]:
            continue
        if filters.get("boardingPattern") and school.get("boardingPattern") != filters["boardingPattern"]:
            continue
        if filters.get("type") and filters["type"] not in (school.get("types") or []):
            continue
        if filters.get("testMode"):
            policy = school.get("testPolicy") or {}
            rules = [policy.get(filters["grade"])] if filters.get("grade") else list(policy.values())
            modes = [rule.get("mode") for rule in rules if rule]
            if filters["testMode"] == "unverified":
                if modes:
                    continue
            elif filters["testMode"] not in modes:
                continue
        if filters.get("deadline"):
            status = deadline_status(school, today)
            if filters["deadline"] == "open":
                if status not in ("open", "closing_soon", "rolling"):
                    continue
            elif status != filters["deadline"]:
                continue
        if filters.get("hasTuition") in {"1", "true", "yes"}:
            if not (school.get("tuitionText") or "").strip():
                continue
        max_budget = filters.get("maxBudget")
        if max_budget not in (None, ""):
            try:
                ceiling = int(str(max_budget).replace(",", "").strip())
            except ValueError:
                ceiling = 0
            if ceiling > 0:
                text = (school.get("tuitionText") or "").strip()
                if not text:
                    continue
                nums = [int(n.replace(",", "")) for n in re.findall(r"\$?\s*([\d,]{4,})", text)]
                if not nums or min(nums) > ceiling:
                    continue
        kept.append(school)
    return kept


class _LaterFirst:
    def __init__(self, value: str):
        self.value = value

    def __lt__(self, other: "_LaterFirst") -> bool:
        return self.value > other.value


def sort_schools(schools: list[dict], sort: str, today: str) -> list[dict]:
    copy = list(schools)
    if sort == "state":
        copy.sort(key=lambda school: (school.get("state") or "", school["name"]))
        return copy
    if sort == "name":
        copy.sort(key=lambda school: school["name"])
        return copy

    def rank(school: dict) -> tuple:
        status = deadline_status(school, today)
        deadline = (school.get("dates") or {}).get("applicationDeadline") or "9999-99-99"
        name = school["name"]
        if status in ("open", "closing_soon"):
            return (0, deadline, name)
        if status == "rolling":
            return (1, "9999-99-99", name)
        if status == "closed":
            return (2, _LaterFirst(deadline), name)
        return (3, "9999-99-99", name)

    copy.sort(key=rank)
    return copy
