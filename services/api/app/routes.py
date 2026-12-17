from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import current_user, require_role
from app.db import get_db
from app.catalog_guard import family_facing_school
from app.eligibility import deadline_status, evaluate_school, filter_schools, format_date, sort_schools, summarize
from app.jobs import dispatch_due, run_job
from app.models import (
    AuditLog,
    Candidate,
    EligibilityRun,
    JobRun,
    JobSchedule,
    Notification,
    RecommendationRun,
    RecommendationWeight,
    Reminder,
    SavedSchool,
    School,
    StudentProfile,
    UserAccount,
)
from app.recommend import recommend

router = APIRouter()

US_ONLY = "BoardCheck checks students who already live in the United States."


class ProfileIn(BaseModel):
    lives_in_us: bool
    entering_grade: str
    date_of_birth: str | None = None
    gender: str
    us_state: str
    tests: list[str] = Field(default_factory=list)
    gpa: str | None = None
    gpa_scale: str | None = None
    interests: list[str] = Field(default_factory=list)
    activities: list[str] = Field(default_factory=list)
    sports: list[str] = Field(default_factory=list)
    preferred_states: list[str] = Field(default_factory=list)
    boarding_preference: str | None = None
    school_types: list[str] = Field(default_factory=list)
    annual_budget: int | None = None
    wants_aid: bool | None = None
    entry_year: int | None = 2027
    display_name: str | None = None


class SchedulePatch(BaseModel):
    enabled: bool | None = None
    interval_seconds: int | None = None
    retry_limit: int | None = None
    retry_backoff_seconds: int | None = None


def today_iso() -> str:
    return datetime.utcnow().date().isoformat()


def student_from(user: UserAccount) -> dict:
    return {
        "enteringGrade": user.entering_grade,
        "dateOfBirth": user.date_of_birth,
        "gender": user.gender,
        "state": user.us_state,
        "tests": user.tests or [],
        "gpa": user.gpa,
        "interests": user.interests or [],
        "activities": user.activities or [],
        "sports": user.sports or [],
        "preferredStates": user.preferred_states or [],
        "boardingPreference": user.boarding_preference,
        "schoolTypes": user.school_types or [],
        "annualBudget": user.annual_budget,
        "wantsAid": user.wants_aid,
    }


def profile_out(user: UserAccount) -> dict:
    return {
        "username": user.username,
        "role": user.role,
        "livesInUs": user.lives_in_us,
        "enteringGrade": user.entering_grade,
        "dateOfBirth": user.date_of_birth,
        "gender": user.gender,
        "usState": user.us_state,
        "tests": user.tests or [],
        "gpa": user.gpa,
        "gpaScale": user.gpa_scale,
        "interests": user.interests or [],
        "activities": user.activities or [],
        "sports": user.sports or [],
        "preferredStates": user.preferred_states or [],
        "boardingPreference": user.boarding_preference,
        "schoolTypes": user.school_types or [],
        "annualBudget": user.annual_budget,
        "wantsAid": user.wants_aid,
        "entryYear": user.entry_year or 2027,
    }


@router.get("/api/public/stats")
def public_stats(db: Session = Depends(get_db)) -> dict:
    schools = [school for school in db.scalars(select(School)) if family_facing_school(school)]
    verified = sum(1 for school in schools if school.dates_verified)
    return {
        "schoolCount": len(schools),
        "verifiedDeadlineCount": verified,
        "product": "US boarding schools (grades 6–PG). Not colleges or universities.",
    }


@router.get("/api/schools")
def list_schools(
    query: str = "",
    state: str = "",
    grade: str = "",
    gender_policy: str = "",
    boarding_pattern: str = "",
    school_type: str = "",
    test_mode: str = "",
    deadline: str = "",
    has_tuition: str = "",
    max_budget: str = "",
    sort: str = "deadline",
    db: Session = Depends(get_db),
) -> dict:
    """Public catalog browse. Sign-in is not required."""
    today = today_iso()
    records = [school.as_record() for school in db.scalars(select(School)) if family_facing_school(school)]
    filtered = filter_schools(
        records,
        {
            "query": query,
            "state": state,
            "grade": grade,
            "genderPolicy": gender_policy,
            "boardingPattern": boarding_pattern,
            "type": school_type,
            "testMode": test_mode,
            "deadline": deadline,
            "hasTuition": has_tuition,
            "maxBudget": max_budget,
        },
        today,
    )
    ordered = sort_schools(filtered, sort, today)
    return {
        "today": today,
        "count": len(ordered),
        "product": "boarding",
        "schools": [
            {
                "id": school["id"],
                "name": school["name"],
                "city": school["city"],
                "state": school["state"],
                "stateName": school["stateName"],
                "genderPolicy": school["genderPolicy"],
                "boardingGrades": school["boardingGrades"],
                "types": school["types"],
                "kind": "boarding_school",
                "deadlineStatus": deadline_status(school, today),
                "applicationDeadline": school["dates"].get("applicationDeadline"),
                "deadlineLabel": format_date(school["dates"].get("applicationDeadline"))
                if school["dates"].get("verified")
                else "Not verified yet",
                "verified": school["dates"].get("verified"),
                "tuitionText": school.get("tuitionText"),
            }
            for school in ordered
        ],
    }


@router.get("/api/schools/by-state")
def schools_by_state(db: Session = Depends(get_db)) -> dict:
    """Public directory: boarding-school counts grouped by US state."""
    counts: dict[str, dict] = {}
    for school in db.scalars(select(School)):
        if not family_facing_school(school):
            continue
        code = (school.state or "US").upper()
        row = counts.setdefault(
            code,
            {"state": code, "stateName": school.state_name or code, "count": 0, "verifiedDeadlineCount": 0},
        )
        row["count"] += 1
        if school.dates_verified:
            row["verifiedDeadlineCount"] += 1
        if school.state_name and len(school.state_name) > len(row["stateName"]):
            row["stateName"] = school.state_name
    ordered = sorted(counts.values(), key=lambda item: (-item["count"], item["state"]))
    return {"count": len(ordered), "states": ordered}


@router.get("/api/schools/{school_id}")
def school_detail(school_id: str, db: Session = Depends(get_db)) -> dict:
    school = db.get(School, school_id)
    if school is None or not family_facing_school(school):
        raise HTTPException(status_code=404, detail="School not found")
    record = school.as_record()
    dates = record["dates"]
    return {
        **record,
        "deadlineLabel": format_date(dates.get("applicationDeadline")) if dates.get("verified") else "Not verified yet",
        "disclaimer": "Meets published rules is not an offer of admission. Apply on the school's own site.",
    }


@router.get("/api/profile")
def get_profile(user: UserAccount = Depends(current_user)) -> dict:
    return profile_out(user)


@router.put("/api/profile")
def put_profile(body: ProfileIn, user: UserAccount = Depends(current_user), db: Session = Depends(get_db)) -> dict:
    user.lives_in_us = body.lives_in_us
    user.entering_grade = body.entering_grade
    user.date_of_birth = body.date_of_birth
    user.gender = body.gender
    user.us_state = body.us_state
    user.tests = body.tests
    user.gpa = body.gpa
    user.gpa_scale = body.gpa_scale
    user.interests = body.interests
    user.activities = body.activities
    user.sports = body.sports
    user.preferred_states = body.preferred_states
    user.boarding_preference = body.boarding_preference
    user.school_types = body.school_types
    user.annual_budget = body.annual_budget
    user.wants_aid = body.wants_aid
    user.entry_year = body.entry_year
    db.commit()
    return profile_out(user)


@router.post("/api/checks")
def run_check(user: UserAccount = Depends(current_user), db: Session = Depends(get_db)) -> dict:
    if user.lives_in_us is False:
        raise HTTPException(status_code=400, detail=US_ONLY)
    if not user.entering_grade or not user.gender or not user.us_state:
        raise HTTPException(status_code=400, detail="Save a profile before checking eligibility.")
    today = today_iso()
    student = student_from(user)
    results = []
    names = {school.id: school.name for school in db.scalars(select(School))}
    for school in db.scalars(select(School)):
        verdict = evaluate_school(student, school.as_record(), today)
        verdict["schoolName"] = names.get(verdict["schoolId"], verdict["schoolId"])
        results.append(verdict)
    summary = summarize(results)
    run = EligibilityRun(user_id=user.id, today=today, summary=summary, results=results)
    db.add(run)
    db.commit()
    db.refresh(run)
    return {"id": run.id, "today": today, "summary": summary, "results": results}


@router.get("/api/checks/latest")
def latest_check(user: UserAccount = Depends(current_user), db: Session = Depends(get_db)) -> dict:
    run = db.scalar(select(EligibilityRun).where(EligibilityRun.user_id == user.id).order_by(EligibilityRun.id.desc()))
    if run is None:
        return {"summary": None, "results": []}
    return {"id": run.id, "today": run.today, "summary": run.summary, "results": run.results}


@router.get("/api/reminders")
def list_reminders(user: UserAccount = Depends(current_user), db: Session = Depends(get_db)) -> dict:
    rows = db.scalars(select(Reminder).where(Reminder.user_id == user.id).order_by(Reminder.due_on)).all()
    return {
        "reminders": [
            {"id": row.id, "schoolId": row.school_id, "dueOn": row.due_on, "message": row.message} for row in rows
        ]
    }


@router.get("/api/admin/schedules")
def list_schedules(
    _admin: UserAccount = Depends(require_role("admin")),
    db: Session = Depends(get_db),
) -> dict:
    rows = db.scalars(select(JobSchedule).order_by(JobSchedule.key)).all()
    return {
        "schedules": [
            {
                "key": row.key,
                "label": row.label,
                "trigger": row.trigger,
                "intervalSeconds": row.interval_seconds,
                "enabled": row.enabled,
                "retryLimit": row.retry_limit,
                "retryBackoffSeconds": row.retry_backoff_seconds,
                "lastStatus": row.last_status,
            }
            for row in rows
        ]
    }


@router.patch("/api/admin/schedules/{key}")
def patch_schedule(
    key: str,
    body: SchedulePatch,
    _admin: UserAccount = Depends(require_role("admin")),
    db: Session = Depends(get_db),
) -> dict:
    row = db.get(JobSchedule, key)
    if row is None:
        raise HTTPException(status_code=404, detail="Schedule not found")
    if body.enabled is not None:
        row.enabled = body.enabled
    if body.interval_seconds is not None:
        row.interval_seconds = body.interval_seconds
    if body.retry_limit is not None:
        row.retry_limit = body.retry_limit
    if body.retry_backoff_seconds is not None:
        row.retry_backoff_seconds = body.retry_backoff_seconds
    db.commit()
    return {"key": row.key, "enabled": row.enabled, "intervalSeconds": row.interval_seconds}


@router.get("/api/review/candidates")
def list_candidates(
    _reviewer: UserAccount = Depends(require_role("reviewer", "admin")),
    db: Session = Depends(get_db),
) -> dict:
    rows = db.scalars(select(Candidate).where(Candidate.status == "pending").order_by(Candidate.id)).all()
    return {
        "candidates": [
            {
                "id": row.id,
                "schoolId": row.school_id,
                "field": row.field,
                "proposedValue": row.proposed_value,
                "sourceUrl": row.source_url,
            }
            for row in rows
        ]
    }


@router.post("/api/review/candidates/{candidate_id}/approve")
def approve_candidate(
    candidate_id: int,
    _reviewer: UserAccount = Depends(require_role("reviewer", "admin")),
    db: Session = Depends(get_db),
) -> dict:
    candidate = db.get(Candidate, candidate_id)
    if candidate is None or candidate.status != "pending":
        raise HTTPException(status_code=404, detail="Candidate not found")
    school = db.get(School, candidate.school_id) if candidate.school_id else None
    if school is None:
        raise HTTPException(status_code=404, detail="School not found")
    today = today_iso()
    if candidate.field == "application_deadline":
        school.application_deadline = candidate.proposed_value
        school.dates_verified = True
        school.source_url = candidate.source_url or school.source_url
        school.last_checked = today
    elif candidate.field == "entry_year":
        school.entry_year = int(candidate.proposed_value)
    else:
        raise HTTPException(status_code=400, detail="This field cannot be approved yet")
    candidate.status = "approved"
    db.commit()
    detail = run_job(db, "recalculate_eligibility")
    return {"status": "approved", "recalculate": detail}


@router.post("/api/review/candidates/{candidate_id}/reject")
def reject_candidate(
    candidate_id: int,
    _reviewer: UserAccount = Depends(require_role("reviewer", "admin")),
    db: Session = Depends(get_db),
) -> dict:
    candidate = db.get(Candidate, candidate_id)
    if candidate is None or candidate.status != "pending":
        raise HTTPException(status_code=404, detail="Candidate not found")
    candidate.status = "rejected"
    db.commit()
    return {"status": "rejected"}


@router.post("/api/jobs/dispatch")
def dispatch(
    _admin: UserAccount = Depends(require_role("admin")),
    db: Session = Depends(get_db),
) -> dict:
    return {"ran": dispatch_due(db)}


@router.post("/api/jobs/{key}")
def run_named_job(
    key: str,
    _admin: UserAccount = Depends(require_role("admin")),
    db: Session = Depends(get_db),
) -> dict:
    try:
        detail = run_job(db, key)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc
    return {"key": key, "detail": detail}


@router.post("/api/recommendations")
def run_recommendations(user: UserAccount = Depends(current_user), db: Session = Depends(get_db)) -> dict:
    if user.lives_in_us is False:
        raise HTTPException(status_code=400, detail=US_ONLY)
    if not user.entering_grade or not user.gender or not user.us_state:
        raise HTTPException(status_code=400, detail="Save a profile before ranking schools.")
    weights = {row.key: row.weight for row in db.scalars(select(RecommendationWeight).where(RecommendationWeight.enabled.is_(True)))}
    catalog = [school.as_record() for school in db.scalars(select(School)) if family_facing_school(school)]
    items = recommend(student_from(user), catalog, today_iso(), weights)
    run = RecommendationRun(user_id=user.id, items=items, weight_snapshot=weights)
    db.add(run)
    db.commit()
    db.refresh(run)
    return {"id": run.id, "items": items}


@router.get("/api/recommendations/latest")
def latest_recommendations(user: UserAccount = Depends(current_user), db: Session = Depends(get_db)) -> dict:
    run = db.scalar(select(RecommendationRun).where(RecommendationRun.user_id == user.id).order_by(RecommendationRun.id.desc()))
    if run is None:
        return {"items": []}
    return {"id": run.id, "items": run.items}


@router.get("/api/saved")
def list_saved(user: UserAccount = Depends(current_user), db: Session = Depends(get_db)) -> dict:
    rows = db.scalars(select(SavedSchool).where(SavedSchool.user_id == user.id)).all()
    return {"saved": [{"schoolId": row.school_id, "status": row.status, "notes": row.notes} for row in rows]}


class SavedIn(BaseModel):
    school_id: str
    status: str = "not_started"
    notes: str = ""


@router.post("/api/saved")
def save_school(body: SavedIn, user: UserAccount = Depends(current_user), db: Session = Depends(get_db)) -> dict:
    if db.get(School, body.school_id) is None:
        raise HTTPException(status_code=404, detail="School not found")
    row = db.scalar(select(SavedSchool).where(SavedSchool.user_id == user.id, SavedSchool.school_id == body.school_id))
    if row is None:
        row = SavedSchool(user_id=user.id, school_id=body.school_id, status=body.status, notes=body.notes)
        db.add(row)
    else:
        row.status = body.status
        row.notes = body.notes
    db.commit()
    return {"schoolId": row.school_id, "status": row.status, "notes": row.notes or ""}


@router.delete("/api/saved/{school_id}")
def unsave_school(school_id: str, user: UserAccount = Depends(current_user), db: Session = Depends(get_db)) -> dict:
    row = db.scalar(select(SavedSchool).where(SavedSchool.user_id == user.id, SavedSchool.school_id == school_id))
    if row:
        db.delete(row)
        db.commit()
    return {"ok": True}


@router.get("/api/deadlines")
def upcoming_deadlines(db: Session = Depends(get_db)) -> dict:
    today = today_iso()
    rows = []
    for school in db.scalars(select(School).where(School.dates_verified.is_(True))):
        if not family_facing_school(school):
            continue
        deadline = school.application_deadline
        if deadline and deadline >= today:
            rows.append(
                {
                    "schoolId": school.id,
                    "name": school.name,
                    "deadline": deadline,
                    "label": format_date(deadline),
                    "portal": school.portal,
                    "applicationUrl": school.application_url,
                }
            )
    rows.sort(key=lambda item: item["deadline"])
    return {"deadlines": rows[:50]}


class CompareIn(BaseModel):
    ids: list[str] = Field(default_factory=list)


@router.post("/api/compare")
def compare_schools(body: CompareIn, db: Session = Depends(get_db), _user: UserAccount = Depends(current_user)) -> dict:
    schools = [db.get(School, school_id) for school_id in body.ids[:4]]
    return {"schools": [school.as_record() for school in schools if school is not None]}


@router.get("/api/notifications")
def list_notifications(user: UserAccount = Depends(current_user), db: Session = Depends(get_db)) -> dict:
    notes = db.scalars(select(Notification).where(Notification.user_id == user.id).order_by(Notification.id.desc())).all()
    reminders = db.scalars(select(Reminder).where(Reminder.user_id == user.id)).all()
    return {
        "notifications": [{"id": row.id, "message": row.message} for row in notes]
        + [{"id": f"r{row.id}", "message": row.message} for row in reminders]
    }


@router.get("/api/admin/weights")
def list_weights(_admin: UserAccount = Depends(require_role("admin")), db: Session = Depends(get_db)) -> dict:
    rows = db.scalars(select(RecommendationWeight)).all()
    return {"weights": [{"key": row.key, "weight": row.weight, "enabled": row.enabled} for row in rows]}


class WeightPatch(BaseModel):
    weight: int | None = None
    enabled: bool | None = None


@router.patch("/api/admin/weights/{key}")
def patch_weight(
    key: str,
    body: WeightPatch,
    _admin: UserAccount = Depends(require_role("admin")),
    db: Session = Depends(get_db),
) -> dict:
    row = db.get(RecommendationWeight, key)
    if row is None:
        raise HTTPException(status_code=404, detail="Weight not found")
    if body.weight is not None:
        row.weight = body.weight
    if body.enabled is not None:
        row.enabled = body.enabled
    db.add(AuditLog(actor=_admin.username, action="patch_weight", entity=key, detail=str(body.weight)))
    db.commit()
    return {"key": row.key, "weight": row.weight, "enabled": row.enabled}


@router.get("/api/admin/jobs")
def list_job_runs(_admin: UserAccount = Depends(require_role("admin")), db: Session = Depends(get_db)) -> dict:
    rows = db.scalars(select(JobRun).order_by(JobRun.id.desc()).limit(50)).all()
    return {"runs": [{"id": row.id, "jobKey": row.job_key, "status": row.status, "detail": row.detail} for row in rows]}


@router.get("/api/admin/jobs/failed")
def list_failed_jobs(_admin: UserAccount = Depends(require_role("admin")), db: Session = Depends(get_db)) -> dict:
    rows = db.scalars(select(JobRun).where(JobRun.status == "failed").order_by(JobRun.id.desc())).all()
    return {"runs": [{"id": row.id, "jobKey": row.job_key, "detail": row.detail} for row in rows]}


@router.get("/api/admin/audit")
def list_audit(_admin: UserAccount = Depends(require_role("admin")), db: Session = Depends(get_db)) -> dict:
    rows = db.scalars(select(AuditLog).order_by(AuditLog.id.desc()).limit(50)).all()
    return {"events": [{"id": row.id, "actor": row.actor, "action": row.action, "entity": row.entity} for row in rows]}


@router.get("/api/admin/health")
def admin_health(_admin: UserAccount = Depends(require_role("admin"))) -> dict:
    return {"status": "ok", "service": "boardcheck-api"}


@router.get("/api/admin/users")
def list_users(_admin: UserAccount = Depends(require_role("admin")), db: Session = Depends(get_db)) -> dict:
    rows = db.scalars(select(UserAccount).order_by(UserAccount.id)).all()
    return {
        "users": [
            {
                "id": row.id,
                "username": row.username,
                "subject": row.subject,
                "role": row.role,
                "roleLocked": bool(getattr(row, "role_locked", False)),
            }
            for row in rows
        ]
    }


class UserRoleIn(BaseModel):
    role: str
    role_locked: bool = True


@router.patch("/api/admin/users/{user_id}")
def patch_user_role(
    user_id: int,
    body: UserRoleIn,
    admin: UserAccount = Depends(require_role("admin")),
    db: Session = Depends(get_db),
) -> dict:
    if body.role not in {"family", "reviewer", "admin"}:
        raise HTTPException(status_code=400, detail="role must be family, reviewer, or admin")
    row = db.get(UserAccount, user_id)
    if row is None:
        raise HTTPException(status_code=404, detail="User not found")
    row.role = body.role
    row.role_locked = body.role_locked
    db.add(AuditLog(actor=admin.username, action="patch_user_role", entity=str(user_id), detail=body.role))
    db.commit()
    return {"id": row.id, "role": row.role, "roleLocked": row.role_locked}


@router.get("/api/profiles")
def list_profiles(user: UserAccount = Depends(current_user), db: Session = Depends(get_db)) -> dict:
    rows = db.scalars(select(StudentProfile).where(StudentProfile.user_id == user.id)).all()
    return {
        "profiles": [
            {"id": row.id, "displayName": row.display_name, "payload": row.payload, "isActive": bool(row.is_active)}
            for row in rows
        ]
    }


class NamedProfile(BaseModel):
    display_name: str = "Student"
    payload: dict = Field(default_factory=dict)


@router.post("/api/profiles")
def create_profile(body: NamedProfile, user: UserAccount = Depends(current_user), db: Session = Depends(get_db)) -> dict:
    row = StudentProfile(user_id=user.id, display_name=body.display_name, payload=body.payload, is_active=False)
    db.add(row)
    db.commit()
    db.refresh(row)
    return {"id": row.id, "displayName": row.display_name, "isActive": row.is_active}


@router.post("/api/profiles/{profile_id}/activate")
def activate_profile(profile_id: int, user: UserAccount = Depends(current_user), db: Session = Depends(get_db)) -> dict:
    """Make a sibling profile the active one by copying its payload onto the signed-in user."""
    row = db.get(StudentProfile, profile_id)
    if row is None or row.user_id != user.id:
        raise HTTPException(status_code=404, detail="Profile not found")
    for other in db.scalars(select(StudentProfile).where(StudentProfile.user_id == user.id)):
        other.is_active = other.id == row.id
    payload = row.payload or {}
    user.entering_grade = payload.get("enteringGrade") or payload.get("entering_grade") or user.entering_grade
    user.us_state = payload.get("usState") or payload.get("us_state") or user.us_state
    user.gender = payload.get("gender") or user.gender
    user.gpa = payload.get("gpa") or user.gpa
    user.gpa_scale = payload.get("gpaScale") or payload.get("gpa_scale") or user.gpa_scale
    user.tests = payload.get("tests") or user.tests
    user.preferred_states = payload.get("preferredStates") or payload.get("preferred_states") or user.preferred_states
    user.boarding_preference = (
        payload.get("boardingPreference") or payload.get("boarding_preference") or user.boarding_preference
    )
    user.annual_budget = payload.get("annualBudget") or payload.get("annual_budget") or user.annual_budget
    if "livesInUs" in payload or "lives_in_us" in payload:
        user.lives_in_us = bool(payload.get("livesInUs", payload.get("lives_in_us")))
    db.commit()
    return {"id": row.id, "displayName": row.display_name, "isActive": True, "profile": profile_out(user)}
