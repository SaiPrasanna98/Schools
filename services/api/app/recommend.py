from __future__ import annotations

from app.eligibility import evaluate_school

DEFAULT_WEIGHTS = {
    "location": 20,
    "boarding_pattern": 10,
    "school_type": 10,
    "academics_interest": 15,
    "activities": 10,
    "sports": 10,
    "budget": 15,
    "aid_interest": 5,
    "open_window": 5,
}


def overlap(left: list[str] | None, text: str | None) -> float:
    if not left or not text:
        return 0.0
    hay = text.lower()
    hits = sum(1 for item in left if item and item.lower() in hay)
    return min(1.0, hits / max(len(left), 1))


def recommend(student: dict, schools: list[dict], today: str, weights: dict | None = None) -> list[dict]:
    weights = {key: int(value) for key, value in (weights or DEFAULT_WEIGHTS).items() if int(value) > 0}
    ranked = []
    for school in schools:
        verdict = evaluate_school(student, school, today)
        if verdict["status"] == "does_not_meet":
            ranked.append(
                {
                    "schoolId": school["id"],
                    "schoolName": school["name"],
                    "band": "not_eligible",
                    "score": 0,
                    "completeness": 0,
                    "rank": None,
                    "eligibility": verdict["status"],
                    "reasons": [verdict["reason"]],
                    "missing": [],
                }
            )
            continue
        parts = {}
        preferred = student.get("preferredStates") or []
        if preferred:
            parts["location"] = 1.0 if school.get("state") in preferred else 0.0
        pref_board = student.get("boardingPreference")
        if pref_board and pref_board != "either":
            parts["boarding_pattern"] = 1.0 if school.get("boardingPattern") == pref_board else 0.2
        types = student.get("schoolTypes") or []
        if types:
            school_types = school.get("types") or []
            parts["school_type"] = 1.0 if any(item in school_types for item in types) else 0.0
        parts["academics_interest"] = overlap(student.get("interests"), school.get("academicPrograms") or school.get("profileNote"))
        parts["activities"] = overlap(student.get("activities"), school.get("activities") or school.get("profileNote"))
        parts["sports"] = overlap(student.get("sports"), school.get("sports") or "")
        if student.get("annualBudget") and school.get("tuitionText"):
            parts["budget"] = 0.5
        if student.get("wantsAid") and school.get("tuitionText"):
            parts["aid_interest"] = 1.0
        if verdict["deadlineStatus"] in ("open", "closing_soon", "rolling"):
            parts["open_window"] = 1.0
        elif verdict["deadlineStatus"] == "not_verified":
            parts["open_window"] = 0.3
        applicable = {key: weights[key] for key in parts if key in weights}
        total_w = sum(applicable.values()) or 1
        score = sum(applicable[key] * parts[key] for key in applicable) / total_w
        completeness = total_w / (sum(weights.values()) or 1)
        academic_note = []
        if school.get("gpaMinimum"):
            academic_note.append(f"Published GPA minimum is {school['gpaMinimum']}.")
        else:
            academic_note.append("Academic compatibility cannot be fully assessed; this school has not published a GPA minimum.")
        if verdict["status"] == "can_finish":
            band = "conditional"
            academic_note.append(verdict["reason"])
        elif verdict["status"] == "not_enough":
            band = "uncertain"
            academic_note.append(verdict["reason"])
        elif completeness < 0.25:
            band = "uncertain"
        else:
            band = "confirmed"
        ranked.append(
            {
                "schoolId": school["id"],
                "schoolName": school["name"],
                "band": band,
                "score": round(score * 100),
                "completeness": round(completeness, 2),
                "eligibility": verdict["status"],
                "reasons": academic_note + ([f"Location match for {school.get('state')}."] if parts.get("location") == 1 else []),
                "missing": [verdict["reason"]] if verdict["status"] == "can_finish" else [],
            }
        )
    confirmed = [item for item in ranked if item["band"] in ("confirmed", "conditional", "uncertain")]
    confirmed.sort(key=lambda item: (-item["score"], item["schoolName"]))
    for index, item in enumerate(confirmed, start=1):
        item["rank"] = index
    blocked = [item for item in ranked if item["band"] == "not_eligible"]
    return confirmed + blocked
