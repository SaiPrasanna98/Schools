"""Catalog, accounts, checks, schedules, candidates, and reminders."""

from alembic import op
import sqlalchemy as sa

revision = "001_catalog"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "schools",
        sa.Column("id", sa.String(), primary_key=True),
        sa.Column("name", sa.String(), nullable=False),
        sa.Column("city", sa.String(), nullable=False),
        sa.Column("state", sa.String(), nullable=False),
        sa.Column("state_name", sa.String(), nullable=False),
        sa.Column("aliases", sa.JSON(), nullable=True),
        sa.Column("admissions_url", sa.String(), nullable=True),
        sa.Column("application_url", sa.String(), nullable=True),
        sa.Column("portal", sa.String(), nullable=True),
        sa.Column("types", sa.JSON(), nullable=True),
        sa.Column("gender_policy", sa.String(), nullable=True),
        sa.Column("boarding_grades", sa.JSON(), nullable=True),
        sa.Column("boarding_pattern", sa.String(), nullable=True),
        sa.Column("residency_states", sa.JSON(), nullable=True),
        sa.Column("age_rules", sa.JSON(), nullable=True),
        sa.Column("test_policy", sa.JSON(), nullable=True),
        sa.Column("entry_year", sa.Integer(), nullable=False),
        sa.Column("early_decision", sa.String(), nullable=True),
        sa.Column("application_deadline", sa.String(), nullable=True),
        sa.Column("priority_date", sa.String(), nullable=True),
        sa.Column("rolling", sa.Boolean(), nullable=False),
        sa.Column("financial_aid", sa.String(), nullable=True),
        sa.Column("decision_date", sa.String(), nullable=True),
        sa.Column("reply_date", sa.String(), nullable=True),
        sa.Column("dates_verified", sa.Boolean(), nullable=False),
        sa.Column("source_url", sa.String(), nullable=True),
        sa.Column("last_checked", sa.String(), nullable=True),
        sa.Column("year_basis", sa.Text(), nullable=True),
        sa.Column("profile_note", sa.Text(), nullable=True),
        sa.Column("list_source", sa.Text(), nullable=True),
        sa.Column("tuition_text", sa.Text(), nullable=True),
        sa.Column("tuition_source_url", sa.String(), nullable=True),
        sa.Column("duplicate_of", sa.String(), nullable=True),
    )
    op.create_index("ix_schools_name", "schools", ["name"])
    op.create_index("ix_schools_state", "schools", ["state"])
    op.create_table(
        "exclusions",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("name", sa.String(), nullable=False),
        sa.Column("city", sa.String(), nullable=False),
        sa.Column("state", sa.String(), nullable=False),
        sa.Column("reason", sa.String(), nullable=False),
        sa.Column("note", sa.Text(), nullable=False),
    )
    op.create_table(
        "users",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("subject", sa.String(), nullable=False),
        sa.Column("username", sa.String(), nullable=False),
        sa.Column("role", sa.String(), nullable=False),
        sa.Column("lives_in_us", sa.Boolean(), nullable=True),
        sa.Column("entering_grade", sa.String(), nullable=True),
        sa.Column("date_of_birth", sa.String(), nullable=True),
        sa.Column("gender", sa.String(), nullable=True),
        sa.Column("us_state", sa.String(), nullable=True),
        sa.Column("tests", sa.JSON(), nullable=True),
    )
    op.create_index("ix_users_subject", "users", ["subject"], unique=True)
    op.create_table(
        "eligibility_runs",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("today", sa.String(), nullable=False),
        sa.Column("summary", sa.JSON(), nullable=False),
        sa.Column("results", sa.JSON(), nullable=False),
    )
    op.create_table(
        "candidates",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("school_id", sa.String(), nullable=True),
        sa.Column("field", sa.String(), nullable=False),
        sa.Column("proposed_value", sa.Text(), nullable=False),
        sa.Column("source_url", sa.String(), nullable=True),
        sa.Column("status", sa.String(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )
    op.create_table(
        "job_schedules",
        sa.Column("key", sa.String(), primary_key=True),
        sa.Column("label", sa.String(), nullable=False),
        sa.Column("trigger", sa.String(), nullable=False),
        sa.Column("interval_seconds", sa.Integer(), nullable=True),
        sa.Column("enabled", sa.Boolean(), nullable=False),
        sa.Column("retry_limit", sa.Integer(), nullable=False),
        sa.Column("retry_backoff_seconds", sa.Integer(), nullable=False),
        sa.Column("last_started_at", sa.DateTime(), nullable=True),
        sa.Column("last_status", sa.String(), nullable=True),
    )
    op.create_table(
        "job_runs",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("job_key", sa.String(), nullable=False),
        sa.Column("status", sa.String(), nullable=False),
        sa.Column("detail", sa.Text(), nullable=False),
        sa.Column("attempts", sa.Integer(), nullable=False),
        sa.Column("started_at", sa.DateTime(), nullable=False),
        sa.Column("finished_at", sa.DateTime(), nullable=True),
    )
    op.create_index("ix_job_runs_job_key", "job_runs", ["job_key"])
    op.create_table(
        "reminders",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("school_id", sa.String(), nullable=False),
        sa.Column("message", sa.Text(), nullable=False),
        sa.Column("due_on", sa.String(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.UniqueConstraint("user_id", "school_id", "due_on", name="uq_reminder"),
    )


def downgrade() -> None:
    op.drop_table("reminders")
    op.drop_index("ix_job_runs_job_key", table_name="job_runs")
    op.drop_table("job_runs")
    op.drop_table("job_schedules")
    op.drop_table("candidates")
    op.drop_table("eligibility_runs")
    op.drop_index("ix_users_subject", table_name="users")
    op.drop_table("users")
    op.drop_table("exclusions")
    op.drop_index("ix_schools_state", table_name="schools")
    op.drop_index("ix_schools_name", table_name="schools")
    op.drop_table("schools")
