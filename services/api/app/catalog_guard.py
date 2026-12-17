"""Keep colleges/universities out of the family-facing boarding catalog."""

from __future__ import annotations

import re

# True higher-ed signals. Boarding "College Preparatory" / UWC / Girard College stay in.
_HIGHER_ED = re.compile(
    r"\b("
    r"university|universities|"
    r"community\s+college|junior\s+college|state\s+college|"
    r"polytechnic\s+university|institute\s+of\s+technology"
    r")\b",
    re.I,
)

_BOARDING_EXCEPTION = re.compile(
    r"("
    r"preparatory|prep\s+school|academy|"
    r"high\s+school|boarding\s+school|"
    r"united\s+world\s+college|girard\s+college|"
    r"military\s+institute|baptist\s+institute|"
    r"deaf\s+and\s+blind|school\s+for\s+the\s+deaf"
    r")",
    re.I,
)


def is_higher_education_name(name: str) -> bool:
    """Return True when a name is a college/university, not a 6–PG boarding school."""
    text = (name or "").strip()
    if not text:
        return False
    if not _HIGHER_ED.search(text):
        return False
    return not _BOARDING_EXCEPTION.search(text)


def family_facing_school(school) -> bool:
    """Schools shown in Discover / deadlines / recommendations."""
    status = getattr(school, "status", None) or (school.get("status") if isinstance(school, dict) else "open")
    name = getattr(school, "name", None) or (school.get("name") if isinstance(school, dict) else "")
    # Only confirmed open boarding schools — unknown PSS candidates stay in admin review.
    if (status or "open") != "open":
        return False
    if is_higher_education_name(name or ""):
        return False
    return True
