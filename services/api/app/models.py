from datetime import datetime

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column
from sqlalchemy.types import JSON


class Base(DeclarativeBase):
    pass


class School(Base):
    __tablename__ = "schools"

    id: Mapped[str] = mapped_column(String, primary_key=True)
    name: Mapped[str] = mapped_column(String, index=True)
    city: Mapped[str] = mapped_column(String, default="")
    state: Mapped[str] = mapped_column(String, default="", index=True)
    state_name: Mapped[str] = mapped_column(String, default="")
    aliases: Mapped[list] = mapped_column(JSON, default=list)
    admissions_url: Mapped[str | None] = mapped_column(String, nullable=True)
    application_url: Mapped[str | None] = mapped_column(String, nullable=True)
    portal: Mapped[str | None] = mapped_column(String, nullable=True)
    types: Mapped[list] = mapped_column(JSON, default=list)
    gender_policy: Mapped[str | None] = mapped_column(String, nullable=True)
    boarding_grades: Mapped[list | None] = mapped_column(JSON, nullable=True)
    boarding_pattern: Mapped[str | None] = mapped_column(String, nullable=True)
    residency_states: Mapped[list | None] = mapped_column(JSON, nullable=True)
    age_rules: Mapped[list | None] = mapped_column(JSON, nullable=True)
    test_policy: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    entry_year: Mapped[int] = mapped_column(Integer, default=2027)
    early_decision: Mapped[str | None] = mapped_column(String, nullable=True)
    application_deadline: Mapped[str | None] = mapped_column(String, nullable=True)
    priority_date: Mapped[str | None] = mapped_column(String, nullable=True)
    rolling: Mapped[bool] = mapped_column(Boolean, default=False)
    financial_aid: Mapped[str | None] = mapped_column(String, nullable=True)
    decision_date: Mapped[str | None] = mapped_column(String, nullable=True)
    reply_date: Mapped[str | None] = mapped_column(String, nullable=True)
    dates_verified: Mapped[bool] = mapped_column(Boolean, default=False)
    source_url: Mapped[str | None] = mapped_column(String, nullable=True)
    last_checked: Mapped[str | None] = mapped_column(String, nullable=True)
    year_basis: Mapped[str | None] = mapped_column(Text, nullable=True)
    profile_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    list_source: Mapped[str | None] = mapped_column(Text, nullable=True)
    tuition_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    tuition_source_url: Mapped[str | None] = mapped_column(String, nullable=True)
    duplicate_of: Mapped[str | None] = mapped_column(String, nullable=True)
    status: Mapped[str] = mapped_column(String, default="open")
    academic_programs: Mapped[str | None] = mapped_column(Text, nullable=True)
    activities: Mapped[str | None] = mapped_column(Text, nullable=True)
    sports: Mapped[str | None] = mapped_column(Text, nullable=True)
    application_fee: Mapped[str | None] = mapped_column(String, nullable=True)
    documents: Mapped[list | None] = mapped_column(JSON, nullable=True)
    interview_required: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    gpa_minimum: Mapped[str | None] = mapped_column(String, nullable=True)

    def as_record(self) -> dict:
        return {
            "id": self.id,
            "name": self.name,
            "city": self.city or "",
            "state": self.state or "",
            "stateName": self.state_name or "",
            "aliases": self.aliases or [],
            "admissionsUrl": self.admissions_url,
            "applicationUrl": self.application_url,
            "portal": self.portal,
            "types": self.types or [],
            "genderPolicy": self.gender_policy,
            "boardingGrades": self.boarding_grades,
            "boardingPattern": self.boarding_pattern,
            "residencyStates": self.residency_states,
            "ageRules": self.age_rules,
            "testPolicy": self.test_policy,
            "tuitionText": self.tuition_text,
            "profileNote": self.profile_note,
            "duplicateOf": self.duplicate_of,
            "status": self.status or "open",
            "academicPrograms": self.academic_programs,
            "activities": self.activities,
            "sports": self.sports,
            "applicationFee": self.application_fee,
            "documents": self.documents or [],
            "interviewRequired": self.interview_required,
            "gpaMinimum": self.gpa_minimum,
            "dates": {
                "entryYear": self.entry_year,
                "earlyDecision": self.early_decision,
                "applicationDeadline": self.application_deadline,
                "priorityDate": self.priority_date,
                "rolling": self.rolling,
                "financialAid": self.financial_aid,
                "decision": self.decision_date,
                "reply": self.reply_date,
                "verified": self.dates_verified,
                "sourceUrl": self.source_url,
                "lastChecked": self.last_checked,
                "yearBasis": self.year_basis,
            },
        }


class Exclusion(Base):
    __tablename__ = "exclusions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String)
    city: Mapped[str] = mapped_column(String, default="")
    state: Mapped[str] = mapped_column(String, default="")
    reason: Mapped[str] = mapped_column(String)
    note: Mapped[str] = mapped_column(Text, default="")


class UserAccount(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    subject: Mapped[str] = mapped_column(String, unique=True, index=True)
    username: Mapped[str] = mapped_column(String)
    role: Mapped[str] = mapped_column(String, default="family")
    role_locked: Mapped[bool] = mapped_column(Boolean, default=False)
    lives_in_us: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    entering_grade: Mapped[str | None] = mapped_column(String, nullable=True)
    date_of_birth: Mapped[str | None] = mapped_column(String, nullable=True)
    gender: Mapped[str | None] = mapped_column(String, nullable=True)
    us_state: Mapped[str | None] = mapped_column(String, nullable=True)
    tests: Mapped[list | None] = mapped_column(JSON, nullable=True)
    gpa: Mapped[str | None] = mapped_column(String, nullable=True)
    gpa_scale: Mapped[str | None] = mapped_column(String, nullable=True)
    interests: Mapped[list | None] = mapped_column(JSON, nullable=True)
    activities: Mapped[list | None] = mapped_column(JSON, nullable=True)
    sports: Mapped[list | None] = mapped_column(JSON, nullable=True)
    preferred_states: Mapped[list | None] = mapped_column(JSON, nullable=True)
    boarding_preference: Mapped[str | None] = mapped_column(String, nullable=True)
    school_types: Mapped[list | None] = mapped_column(JSON, nullable=True)
    annual_budget: Mapped[int | None] = mapped_column(Integer, nullable=True)
    wants_aid: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    entry_year: Mapped[int | None] = mapped_column(Integer, nullable=True)


class EligibilityRun(Base):
    __tablename__ = "eligibility_runs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    today: Mapped[str] = mapped_column(String)
    summary: Mapped[dict] = mapped_column(JSON)
    results: Mapped[list] = mapped_column(JSON)


class Candidate(Base):
    __tablename__ = "candidates"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    school_id: Mapped[str | None] = mapped_column(String, nullable=True)
    field: Mapped[str] = mapped_column(String)
    proposed_value: Mapped[str] = mapped_column(Text)
    source_url: Mapped[str | None] = mapped_column(String, nullable=True)
    status: Mapped[str] = mapped_column(String, default="pending")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)


class JobSchedule(Base):
    __tablename__ = "job_schedules"

    key: Mapped[str] = mapped_column(String, primary_key=True)
    label: Mapped[str] = mapped_column(String)
    trigger: Mapped[str] = mapped_column(String)
    interval_seconds: Mapped[int | None] = mapped_column(Integer, nullable=True)
    enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    retry_limit: Mapped[int] = mapped_column(Integer, default=3)
    retry_backoff_seconds: Mapped[int] = mapped_column(Integer, default=60)
    last_started_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    last_status: Mapped[str | None] = mapped_column(String, nullable=True)


class JobRun(Base):
    __tablename__ = "job_runs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    job_key: Mapped[str] = mapped_column(String, index=True)
    status: Mapped[str] = mapped_column(String)
    detail: Mapped[str] = mapped_column(Text, default="")
    attempts: Mapped[int] = mapped_column(Integer, default=1)
    started_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    finished_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)


class Reminder(Base):
    __tablename__ = "reminders"
    __table_args__ = (UniqueConstraint("user_id", "school_id", "due_on", name="uq_reminder"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    school_id: Mapped[str] = mapped_column(String)
    message: Mapped[str] = mapped_column(Text)
    due_on: Mapped[str] = mapped_column(String)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)


class StudentProfile(Base):
    __tablename__ = "student_profiles"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    display_name: Mapped[str] = mapped_column(String, default="Student")
    payload: Mapped[dict] = mapped_column(JSON, default=dict)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)


class SchoolSource(Base):
    __tablename__ = "school_sources"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    school_id: Mapped[str] = mapped_column(String, index=True)
    kind: Mapped[str] = mapped_column(String)
    external_id: Mapped[str | None] = mapped_column(String, nullable=True)
    url: Mapped[str | None] = mapped_column(String, nullable=True)
    last_success_at: Mapped[str | None] = mapped_column(String, nullable=True)
    last_http_status: Mapped[int | None] = mapped_column(Integer, nullable=True)
    robots_allowed: Mapped[bool | None] = mapped_column(Boolean, nullable=True)


class SchoolRequirement(Base):
    __tablename__ = "school_requirements"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    school_id: Mapped[str] = mapped_column(String, index=True)
    kind: Mapped[str] = mapped_column(String)
    value: Mapped[dict] = mapped_column(JSON)
    mandatory: Mapped[bool] = mapped_column(Boolean, default=True)
    verified: Mapped[bool] = mapped_column(Boolean, default=False)
    source_url: Mapped[str | None] = mapped_column(String, nullable=True)


class RecommendationWeight(Base):
    __tablename__ = "recommendation_weights"

    key: Mapped[str] = mapped_column(String, primary_key=True)
    weight: Mapped[int] = mapped_column(Integer)
    enabled: Mapped[bool] = mapped_column(Boolean, default=True)


class RecommendationRun(Base):
    __tablename__ = "recommendation_runs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    items: Mapped[list] = mapped_column(JSON)
    weight_snapshot: Mapped[dict] = mapped_column(JSON)


class SavedSchool(Base):
    __tablename__ = "saved_schools"
    __table_args__ = (UniqueConstraint("user_id", "school_id", name="uq_saved_school"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    school_id: Mapped[str] = mapped_column(String)
    status: Mapped[str] = mapped_column(String, default="not_started")
    notes: Mapped[str] = mapped_column(Text, default="")


class Notification(Base):
    __tablename__ = "notifications"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    message: Mapped[str] = mapped_column(Text)
    read_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)


class AuditLog(Base):
    __tablename__ = "audit_log"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    actor: Mapped[str] = mapped_column(String)
    action: Mapped[str] = mapped_column(String)
    entity: Mapped[str] = mapped_column(String, default="")
    detail: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
