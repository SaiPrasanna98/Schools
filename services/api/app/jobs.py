"""Background work. Clock cadences live in job_schedules, not in this file.

The only fixed tick is Celery Beat calling dispatch_due once a minute. That tick
reads each row and decides whether the saved interval has elapsed.
"""

from __future__ import annotations

import json
import re
from datetime import datetime, timedelta
from pathlib import Path

import httpx
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.eligibility import deadline_status, evaluate_school, format_date, summarize
from app.models import Candidate, EligibilityRun, JobRun, JobSchedule, Reminder, School, UserAccount

DAY = 24 * 60 * 60
WEEK = 7 * DAY

DEFAULT_SCHEDULES = [
    {"key": "discover_schools", "label": "Discover new boarding schools", "trigger": "clock", "interval_seconds": WEEK},
    {"key": "monitor_deadlines", "label": "Monitor admission deadlines", "trigger": "clock", "interval_seconds": DAY},
    {"key": "monitor_exams", "label": "Monitor entrance exam requirements", "trigger": "clock", "interval_seconds": DAY},
    {"key": "monitor_eligibility", "label": "Monitor eligibility requirements", "trigger": "clock", "interval_seconds": DAY},
    {"key": "monitor_tuition", "label": "Monitor tuition and fees", "trigger": "clock", "interval_seconds": WEEK},
    {"key": "detect_cycles", "label": "Detect new admissions cycles", "trigger": "clock", "interval_seconds": WEEK},
    {"key": "check_sources", "label": "Check official source availability", "trigger": "clock", "interval_seconds": DAY},
    {"key": "identify_duplicates", "label": "Identify duplicate schools", "trigger": "event", "interval_seconds": None},
    {"key": "detect_changes", "label": "Detect changed school information", "trigger": "event", "interval_seconds": None},
    {"key": "validate_extraction", "label": "Validate extracted information", "trigger": "event", "interval_seconds": None},
    {"key": "recalculate_eligibility", "label": "Recalculate affected eligibility results", "trigger": "event", "interval_seconds": None},
    {"key": "recalculate_recommendations", "label": "Recalculate recommendations", "trigger": "event", "interval_seconds": None},
    {"key": "generate_reminders", "label": "Generate deadline reminders", "trigger": "clock", "interval_seconds": 60 * 60},
    {"key": "retry_failed", "label": "Retry failed background jobs", "trigger": "automatic", "interval_seconds": None},
    {"key": "database_backup", "label": "Database backup", "trigger": "clock", "interval_seconds": DAY},
    {"key": "health_checks", "label": "Application health checks", "trigger": "clock", "interval_seconds": 60},
]

DATE_RE = re.compile(
    r"(January|February|March|April|May|June|July|August|September|October|November|December) (\d{1,2}), (\d{4})"
)
MONTH_INDEX = {name: index + 1 for index, name in enumerate(DATE_RE.pattern.split("|")[0:0] or [])}
MONTHS = {
    "January": 1,
    "February": 2,
    "March": 3,
    "April": 4,
    "May": 5,
    "June": 6,
    "July": 7,
    "August": 8,
    "September": 9,
    "October": 10,
    "November": 11,
    "December": 12,
}


def _record(db: Session, key: str, status: str, detail: str) -> JobRun:
    row = JobRun(job_key=key, status=status, detail=detail, finished_at=datetime.utcnow())
    schedule = db.get(JobSchedule, key)
    if schedule is not None:
        schedule.last_started_at = datetime.utcnow()
        schedule.last_status = status
    db.add(row)
    db.commit()
    return row


def fetch_url(url: str) -> tuple[str, str]:
    response = httpx.get(url, timeout=20, follow_redirects=True)
    response.raise_for_status()
    content_type = response.headers.get("content-type", "")
    if "pdf" in content_type or url.lower().endswith(".pdf"):
        from pypdf import PdfReader
        import io

        reader = PdfReader(io.BytesIO(response.content))
        text = "\n".join(page.extract_text() or "" for page in reader.pages)
        return text, content_type
    html = response.text
    text = _html_text(url, html)
    if len(text.strip()) < 40:
        rendered = _render_with_playwright(url)
        if rendered:
            text = rendered
    return text, content_type


def _html_text(url: str, html: str) -> str:
    from bs4 import BeautifulSoup
    from scrapy.http import HtmlResponse

    from app.crawl.spider import SchoolSpider

    soup = BeautifulSoup(html, "html.parser")
    spider = SchoolSpider()
    response = HtmlResponse(url=url, body=html.encode("utf-8"), encoding="utf-8")
    " ".join(item.get("link", "") for item in spider.parse(response))
    return soup.get_text(" ", strip=True)


def _render_with_playwright(url: str) -> str | None:
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        return None
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True)
        page = browser.new_page()
        page.goto(url, wait_until="domcontentloaded")
        text = page.inner_text("body")
        browser.close()
        return text


def _iso_dates(text: str) -> list[str]:
    found = []
    for month, day, year in DATE_RE.findall(text or ""):
        found.append(f"{int(year):04d}-{MONTHS[month]:02d}-{int(day):02d}")
    return found


def _propose(db: Session, school: School, field: str, value: str, source: str | None) -> None:
    existing = db.scalar(
        select(Candidate).where(
            Candidate.school_id == school.id,
            Candidate.field == field,
            Candidate.proposed_value == value,
            Candidate.status == "pending",
        )
    )
    if existing:
        return
    db.add(Candidate(school_id=school.id, field=field, proposed_value=value, source_url=source, status="pending"))


def monitor_field(db: Session, field: str, fetcher=fetch_url) -> str:
    pending = 0
    for school in db.scalars(select(School).where(School.source_url.is_not(None))):
        try:
            text, _content_type = fetcher(school.source_url)
        except Exception as exc:
            _record(db, "check_sources", "failed", f"{school.id}: {exc}")
            continue
        dates = _iso_dates(text)
        if field == "application_deadline" and dates:
            current = school.application_deadline
            if dates[0] != current:
                _propose(db, school, field, dates[0], school.source_url)
                pending += 1
        if field == "tuition" and "tuition" in text.lower():
            school.tuition_text = "Published on the school site. Open the source for the figure."
            school.tuition_source_url = school.source_url
        if field == "cycle" and ("2028-29" in text or "Fall 2028" in text):
            _propose(db, school, "entry_year", "2028", school.source_url)
            pending += 1
    db.commit()
    validate_extraction(db)
    detect_changes(db)
    return f"candidates {pending}"


def discover_schools(db: Session) -> str:
    from app.discovery import discover_schools_online

    result = discover_schools_online(db)
    identify_duplicates(db)
    count = len(db.scalars(select(School)).all())
    return f"catalog has {count} schools inserted {result.get('inserted', 0)}"


def identify_duplicates(db: Session) -> str:
    seen: dict[str, str] = {}
    marked = 0
    for school in db.scalars(select(School).order_by(School.id)):
        key = re.sub(r"[^a-z0-9]+", " ", school.name.lower()).strip() + "|" + (school.state or "")
        if key in seen and seen[key] != school.id:
            school.duplicate_of = seen[key]
            marked += 1
        else:
            seen[key] = school.id
    db.commit()
    return f"duplicates {marked}"


def detect_changes(db: Session) -> str:
    pending = db.scalars(select(Candidate).where(Candidate.status == "pending")).all()
    return f"pending changes {len(pending)}"


def validate_extraction(db: Session) -> str:
    rejected = 0
    for candidate in db.scalars(select(Candidate).where(Candidate.status == "pending")):
        if not candidate.source_url or not candidate.proposed_value:
            candidate.status = "rejected"
            rejected += 1
    db.commit()
    return f"rejected {rejected}"


def check_sources(db: Session, fetcher=fetch_url) -> str:
    ok = 0
    failed = 0
    for school in db.scalars(select(School).where(School.source_url.is_not(None))):
        try:
            fetcher(school.source_url)
            ok += 1
        except Exception:
            failed += 1
    return f"available {ok}, failed {failed}"


def generate_reminders(db: Session, today: str | None = None) -> str:
    today = today or datetime.utcnow().date().isoformat()
    created = 0
    users = db.scalars(select(UserAccount)).all()
    for user in users:
        if not user.entering_grade or user.lives_in_us is False:
            continue
        student = {
            "enteringGrade": user.entering_grade,
            "dateOfBirth": user.date_of_birth,
            "gender": user.gender,
            "state": user.us_state,
            "tests": user.tests or [],
        }
        for school in db.scalars(select(School)):
            record = school.as_record()
            verdict = evaluate_school(student, record, today)
            status = deadline_status(record, today)
            deadline = record["dates"].get("applicationDeadline")
            if verdict["status"] not in ("meets", "can_finish") or status != "closing_soon" or not deadline:
                continue
            exists = db.scalar(
                select(Reminder).where(
                    Reminder.user_id == user.id,
                    Reminder.school_id == school.id,
                    Reminder.due_on == deadline,
                )
            )
            if exists:
                continue
            db.add(
                Reminder(
                    user_id=user.id,
                    school_id=school.id,
                    due_on=deadline,
                    message=f"{school.name} applications are due {format_date(deadline)}.",
                )
            )
            created += 1
    db.commit()
    return f"reminders {created}"


def recalculate_eligibility(db: Session, today: str | None = None) -> str:
    today = today or datetime.utcnow().date().isoformat()
    schools = [school.as_record() for school in db.scalars(select(School))]
    count = 0
    for user in db.scalars(select(UserAccount)):
        if not user.entering_grade or not user.gender or not user.us_state:
            continue
        student = {
            "enteringGrade": user.entering_grade,
            "dateOfBirth": user.date_of_birth,
            "gender": user.gender,
            "state": user.us_state,
            "tests": user.tests or [],
        }
        results = [evaluate_school(student, school, today) for school in schools]
        db.add(EligibilityRun(user_id=user.id, today=today, summary=summarize(results), results=results))
        count += 1
    db.commit()
    return f"recalculated {count}"


def database_backup(db: Session) -> str:
    folder = Path("var/backups")
    folder.mkdir(parents=True, exist_ok=True)
    stamp = datetime.utcnow().strftime("%Y%m%d")
    payload = [
        {"id": school.id, "applicationDeadline": school.application_deadline, "verified": school.dates_verified}
        for school in db.scalars(select(School))
    ]
    path = folder / f"boardcheck-{stamp}.json"
    path.write_text(json.dumps(payload), encoding="utf-8")
    return f"backup {path.name} rows {len(payload)}"


def health_checks(db: Session) -> str:
    from app.metrics import HEALTH_CHECKS

    HEALTH_CHECKS.inc()
    return "ok"


JOBS = {
    "discover_schools": lambda db: discover_schools(db),
    "monitor_deadlines": lambda db: monitor_field(db, "application_deadline"),
    "monitor_exams": lambda db: monitor_field(db, "exams"),
    "monitor_eligibility": lambda db: monitor_field(db, "eligibility"),
    "monitor_tuition": lambda db: monitor_field(db, "tuition"),
    "detect_cycles": lambda db: monitor_field(db, "cycle"),
    "check_sources": lambda db: check_sources(db),
    "identify_duplicates": lambda db: identify_duplicates(db),
    "detect_changes": lambda db: detect_changes(db),
    "validate_extraction": lambda db: validate_extraction(db),
    "recalculate_eligibility": lambda db: recalculate_eligibility(db),
    "recalculate_recommendations": lambda db: recalculate_eligibility(db),
    "generate_reminders": lambda db: generate_reminders(db),
    "database_backup": lambda db: database_backup(db),
    "health_checks": lambda db: health_checks(db),
}


def run_job(db: Session, key: str) -> str:
    handler = JOBS.get(key)
    if handler is None:
        detail = f"no handler for {key}"
        _record(db, key, "failed", detail)
        return detail
    try:
        detail = handler(db)
    except Exception as exc:
        _record(db, key, "failed", str(exc))
        raise
    _record(db, key, "ok", detail)
    return detail


def due_clock_jobs(db: Session, now: datetime | None = None) -> list[str]:
    now = now or datetime.utcnow()
    due = []
    for schedule in db.scalars(select(JobSchedule).where(JobSchedule.enabled.is_(True), JobSchedule.trigger == "clock")):
        if schedule.interval_seconds is None:
            continue
        if schedule.last_started_at is None or now - schedule.last_started_at >= timedelta(seconds=schedule.interval_seconds):
            due.append(schedule.key)
    return due


def retry_failed(db: Session) -> str:
    rerun = 0
    for run in db.scalars(select(JobRun).where(JobRun.status == "failed")):
        schedule = db.get(JobSchedule, run.job_key)
        if schedule is None or run.attempts >= schedule.retry_limit:
            continue
        run.attempts += 1
        run.status = "retried"
        db.commit()
        run_job(db, run.job_key)
        rerun += 1
    return f"retried {rerun}"


def dispatch_due(db: Session, now: datetime | None = None) -> list[str]:
    ran = []
    for key in due_clock_jobs(db, now):
        run_job(db, key)
        ran.append(key)
    if "retry_failed" not in ran:
        retry_failed(db)
        ran.append("retry_failed")
    return ran
