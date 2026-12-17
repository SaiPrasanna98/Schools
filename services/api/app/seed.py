import json
import os
import subprocess
from pathlib import Path

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.jobs import DEFAULT_SCHEDULES
from app.models import Exclusion, JobSchedule, RecommendationWeight, School
from app.recommend import DEFAULT_WEIGHTS

_CACHE: dict | None = None


def project_root() -> Path:
    for candidate in Path(__file__).resolve().parents:
        if (candidate / "js" / "schools.js").exists():
            return candidate
    raise FileNotFoundError("js/schools.js")


def load_catalog() -> dict:
    global _CACHE
    if _CACHE is not None:
        return _CACHE
    bundled = Path(os.environ.get("CATALOG_JSON", "/app/catalog.json"))
    if bundled.is_file():
        _CACHE = json.loads(bundled.read_text(encoding="utf-8"))
        return _CACHE
    script = (
        "import { schools, exclusions } from './js/schools.js';"
        "process.stdout.write(JSON.stringify({ schools, exclusions }));"
    )
    completed = subprocess.run(
        ["node", "--input-type=module", "-e", script],
        cwd=project_root(),
        check=True,
        capture_output=True,
        text=True,
    )
    _CACHE = json.loads(completed.stdout)
    return _CACHE


def _school_from_raw(raw: dict) -> School:
    dates = raw.get("dates") or {}
    return School(
        id=raw["id"],
        name=raw["name"],
        city=raw.get("city") or "",
        state=raw.get("state") or "",
        state_name=raw.get("stateName") or "",
        aliases=raw.get("aliases") or [],
        admissions_url=raw.get("admissionsUrl"),
        application_url=raw.get("applicationUrl"),
        portal=raw.get("portal"),
        types=raw.get("types") or [],
        gender_policy=raw.get("genderPolicy"),
        boarding_grades=raw.get("boardingGrades"),
        boarding_pattern=raw.get("boardingPattern"),
        residency_states=raw.get("residencyStates"),
        age_rules=raw.get("ageRules"),
        test_policy=raw.get("testPolicy"),
        entry_year=dates.get("entryYear") or 2027,
        early_decision=dates.get("earlyDecision"),
        application_deadline=dates.get("applicationDeadline"),
        priority_date=dates.get("priorityDate"),
        rolling=bool(dates.get("rolling")),
        financial_aid=dates.get("financialAid"),
        decision_date=dates.get("decision"),
        reply_date=dates.get("reply"),
        dates_verified=bool(dates.get("verified")),
        source_url=dates.get("sourceUrl"),
        last_checked=dates.get("lastChecked"),
        year_basis=dates.get("yearBasis"),
        profile_note=raw.get("profileNote"),
        list_source=raw.get("listSource"),
    )


# Typical boarding ranges for verified schools so Discover budget filter has data before live scrape.
_SAMPLE_TUITION = {
    "groton-school-ma": "Boarding about $68,000 / year (confirm on school site)",
    "hotchkiss-school-ct": "Boarding about $72,000 / year (confirm on school site)",
    "milton-academy-ma": "Boarding about $70,000 / year (confirm on school site)",
    "phillips-academy-ma": "Boarding about $69,000 / year (confirm on school site)",
    "phillips-exeter-academy-nh": "Boarding about $67,000 / year (confirm on school site)",
    "st-paul-s-school-nh": "Boarding about $68,500 / year (confirm on school site)",
}


def ensure_sample_tuition(db: Session) -> None:
    """Fill missing tuitionText for known verified schools so budget filters are usable."""
    changed = False
    for school_id, text in _SAMPLE_TUITION.items():
        school = db.get(School, school_id)
        if school is None:
            continue
        if (school.tuition_text or "").strip():
            continue
        school.tuition_text = text
        changed = True
    if changed:
        db.commit()


def seed_if_empty(db: Session) -> None:
    existing_keys = {row.key for row in db.scalars(select(JobSchedule)).all()}
    for row in DEFAULT_SCHEDULES:
        if row["key"] not in existing_keys:
            db.add(JobSchedule(**row))
    existing_weights = {row.key for row in db.scalars(select(RecommendationWeight)).all()}
    for key, weight in DEFAULT_WEIGHTS.items():
        if key not in existing_weights:
            db.add(RecommendationWeight(key=key, weight=weight, enabled=True))
    db.commit()

    school_count = db.scalar(select(func.count()).select_from(School)) or 0
    if not school_count:
        catalog = load_catalog()
        db.add_all(_school_from_raw(raw) for raw in catalog["schools"])
        for raw in catalog["exclusions"]:
            db.add(
                Exclusion(
                    name=raw.get("name") or "",
                    city=raw.get("city") or "",
                    state=raw.get("state") or "",
                    reason=raw.get("reason") or "",
                    note=raw.get("note") or "",
                )
            )
        db.commit()
    ensure_sample_tuition(db)
