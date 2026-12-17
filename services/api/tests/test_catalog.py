from datetime import datetime, timedelta

from sqlalchemy import select

from app.db import configure_engine
from app.eligibility import evaluate_school
from app.jobs import (
    DEFAULT_SCHEDULES,
    dispatch_due,
    due_clock_jobs,
    generate_reminders,
    identify_duplicates,
    monitor_field,
)
from app.models import Base, Candidate, JobSchedule, Reminder, School, UserAccount


def memory_db():
    engine = configure_engine("sqlite://")
    Base.metadata.create_all(engine)
    from app.db import SessionLocal

    db = SessionLocal()
    for row in DEFAULT_SCHEDULES:
        db.add(JobSchedule(**row))
    db.commit()
    return db


def exeter() -> dict:
    return {
        "id": "phillips-exeter-academy",
        "name": "Phillips Exeter Academy",
        "city": "Exeter",
        "state": "NH",
        "genderPolicy": "coed",
        "boardingGrades": ["9", "10", "11", "12", "PG"],
        "testPolicy": {"9": {"mode": "required", "anyOf": ["SSAT", "ISEE"]}},
        "dates": {
            "entryYear": 2027,
            "applicationDeadline": "2027-01-15",
            "verified": True,
            "sourceUrl": "https://www.exeter.edu/admissions/apply/",
        },
    }


def test_required_test_still_open_can_be_finished() -> None:
    student = {"enteringGrade": "9", "gender": "girl", "state": "MA", "dateOfBirth": "2012-04-02", "tests": []}
    verdict = evaluate_school(student, exeter(), "2026-12-11")
    assert verdict["status"] == "can_finish"
    assert "SSAT or ISEE" in verdict["reason"]


def test_taken_test_meets_published_rules() -> None:
    student = {"enteringGrade": "9", "gender": "girl", "state": "MA", "dateOfBirth": "2012-04-02", "tests": ["SSAT"]}
    verdict = evaluate_school(student, exeter(), "2026-12-11")
    assert verdict["status"] == "meets"


def test_day_after_deadline_is_closed() -> None:
    student = {"enteringGrade": "9", "gender": "girl", "state": "MA", "tests": ["SSAT"]}
    verdict = evaluate_school(student, exeter(), "2027-01-16")
    assert verdict["status"] == "does_not_meet"
    assert "closed" in verdict["reason"]


def test_unverified_deadline_is_not_enough() -> None:
    school = exeter()
    school["dates"] = {"entryYear": 2027, "verified": False}
    student = {"enteringGrade": "9", "gender": "girl", "state": "MA", "tests": ["SSAT"]}
    verdict = evaluate_school(student, school, "2026-12-11")
    assert verdict["status"] == "not_enough"
    assert "not verified yet" in verdict["reason"]


def test_schedule_change_is_what_the_dispatcher_reads() -> None:
    db = memory_db()
    health = db.get(JobSchedule, "health_checks")
    health.interval_seconds = 3600
    health.last_started_at = datetime.utcnow()
    db.commit()
    assert "health_checks" not in due_clock_jobs(db, datetime.utcnow())
    health.last_started_at = datetime.utcnow() - timedelta(seconds=3601)
    db.commit()
    assert "health_checks" in due_clock_jobs(db, datetime.utcnow())
    db.close()


def test_crawl_stores_a_candidate_and_does_not_verify_it() -> None:
    db = memory_db()
    db.add(
        School(
            id="sample",
            name="Sample School",
            city="Exeter",
            state="NH",
            state_name="New Hampshire",
            source_url="https://example.edu/apply",
            entry_year=2027,
            rolling=False,
            dates_verified=False,
        )
    )
    db.commit()

    def fetcher(_url: str) -> tuple[str, str]:
        return "Applications are due January 15, 2027.", "text/html"

    detail = monitor_field(db, "application_deadline", fetcher=fetcher)
    assert "candidates 1" in detail
    school = db.get(School, "sample")
    assert school.dates_verified is False
    candidate = db.scalar(select(Candidate))
    assert candidate.proposed_value == "2027-01-15"
    assert candidate.status == "pending"
    db.close()


def test_duplicate_names_in_the_same_state_are_linked() -> None:
    db = memory_db()
    for school_id in ("a", "b"):
        db.add(
            School(
                id=school_id,
                name="Sample School",
                city="Exeter",
                state="NH",
                state_name="New Hampshire",
                entry_year=2027,
                rolling=False,
                dates_verified=False,
            )
        )
    db.commit()
    detail = identify_duplicates(db)
    assert "duplicates 1" in detail
    assert db.get(School, "b").duplicate_of == "a"
    db.close()


def test_reminder_is_an_in_app_record() -> None:
    db = memory_db()
    school = exeter()
    db.add(
        School(
            id=school["id"],
            name=school["name"],
            city=school["city"],
            state=school["state"],
            state_name="New Hampshire",
            gender_policy="coed",
            boarding_grades=school["boardingGrades"],
            test_policy=school["testPolicy"],
            application_deadline="2026-12-20",
            dates_verified=True,
            entry_year=2027,
            rolling=False,
        )
    )
    db.add(
        UserAccount(
            subject="family-user",
            username="family",
            role="family",
            lives_in_us=True,
            entering_grade="9",
            gender="girl",
            us_state="MA",
            tests=["SSAT"],
        )
    )
    db.commit()
    detail = generate_reminders(db, today="2026-12-11")
    assert "reminders 1" in detail
    reminder = db.scalar(select(Reminder))
    assert "due" in reminder.message
    db.close()


def test_dispatcher_runs_only_jobs_whose_saved_interval_elapsed() -> None:
    db = memory_db()
    now = datetime.utcnow()
    for schedule in db.scalars(select(JobSchedule)):
        schedule.enabled = schedule.key == "health_checks"
        schedule.last_started_at = None
    db.commit()
    ran = dispatch_due(db, now)
    assert "health_checks" in ran
    assert "monitor_deadlines" not in ran
    db.close()
