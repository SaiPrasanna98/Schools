import io
import zipfile

from app.db import configure_engine
from app.discovery import csv_text_from_pss_zip, discover_from_fixtures, parse_pss_csv
from app.jobs import DEFAULT_SCHEDULES, discover_schools
from app.models import Base, JobSchedule, School
from app.recommend import recommend


def memory_db():
    engine = configure_engine("sqlite://")
    Base.metadata.create_all(engine)
    from app.db import SessionLocal

    db = SessionLocal()
    for row in DEFAULT_SCHEDULES:
        db.add(JobSchedule(**row))
    db.commit()
    return db


def test_pss_skips_day_only_and_keeps_boarding() -> None:
    rows = parse_pss_csv("ppin,name,city,state,boarding\n1,North River Boarding School,Montpelier,VT,1\n2,Day Only Academy,Boston,MA,0\n")
    assert len(rows) == 1
    assert rows[0]["name"] == "North River Boarding School"


def test_pss_zip_extracts_csv() -> None:
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as archive:
        archive.writestr(
            "pss2324_pu.csv",
            "ppin,name,city,state,boarding\n9,Zip Boarding,Montpelier,VT,1\n",
        )
    text = csv_text_from_pss_zip(buf.getvalue())
    rows = parse_pss_csv(text)
    assert rows[0]["name"] == "Zip Boarding"


def test_discovery_inserts_schools_not_in_the_javascript_file() -> None:
    db = memory_db()
    result = discover_from_fixtures(db)
    assert result["inserted"] >= 1
    north = db.get(School, "north-river-boarding-school-vt")
    assert north is not None
    assert north.dates_verified is False
    db.close()


def test_discover_job_uses_adapters(monkeypatch) -> None:
    monkeypatch.setenv("BOARDCHECK_LIVE_DISCOVERY", "0")
    db = memory_db()
    detail = discover_schools(db)
    assert "inserted" in detail
    assert db.get(School, "cedar-ridge-boarding-school-vt") is not None
    db.close()


def test_recommendation_blocks_mandatory_fail_and_ranks_location() -> None:
    student = {
        "enteringGrade": "9",
        "gender": "girl",
        "state": "VT",
        "tests": ["SSAT"],
        "preferredStates": ["VT"],
    }
    vt = {
        "id": "vt-school",
        "name": "Vermont Boarding",
        "state": "VT",
        "genderPolicy": "coed",
        "boardingGrades": ["9"],
        "testPolicy": {"9": {"mode": "optional", "anyOf": []}},
        "dates": {"entryYear": 2027, "applicationDeadline": "2027-01-15", "verified": True},
        "profileNote": "arts",
    }
    nh = {
        "id": "nh-school",
        "name": "New Hampshire Boarding",
        "state": "NH",
        "genderPolicy": "coed",
        "boardingGrades": ["9"],
        "testPolicy": {"9": {"mode": "optional", "anyOf": []}},
        "dates": {"entryYear": 2027, "applicationDeadline": "2027-01-15", "verified": True},
    }
    boys = {
        "id": "boys-school",
        "name": "Boys Only",
        "state": "VT",
        "genderPolicy": "boys",
        "boardingGrades": ["9"],
        "testPolicy": {"9": {"mode": "optional", "anyOf": []}},
        "dates": {"entryYear": 2027, "applicationDeadline": "2027-01-15", "verified": True},
    }
    items = recommend(student, [nh, vt, boys], "2026-12-13")
    confirmed = [item for item in items if item["band"] != "not_eligible"]
    assert confirmed[0]["schoolId"] == "vt-school"
    blocked = next(item for item in items if item["schoolId"] == "boys-school")
    assert blocked["band"] == "not_eligible"
    assert "cannot be fully assessed" in " ".join(confirmed[0]["reasons"])
