"""Profiles, discovery sources, recommendations, saved schools."""

from alembic import op
import sqlalchemy as sa

revision = "002_profiles"
down_revision = "001_catalog"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("schools") as batch:
        batch.add_column(sa.Column("status", sa.String(), nullable=True))
        batch.add_column(sa.Column("academic_programs", sa.Text(), nullable=True))
        batch.add_column(sa.Column("activities", sa.Text(), nullable=True))
        batch.add_column(sa.Column("sports", sa.Text(), nullable=True))
        batch.add_column(sa.Column("application_fee", sa.String(), nullable=True))
        batch.add_column(sa.Column("documents", sa.JSON(), nullable=True))
        batch.add_column(sa.Column("interview_required", sa.Boolean(), nullable=True))
        batch.add_column(sa.Column("gpa_minimum", sa.String(), nullable=True))
    with op.batch_alter_table("users") as batch:
        batch.add_column(sa.Column("gpa", sa.String(), nullable=True))
        batch.add_column(sa.Column("gpa_scale", sa.String(), nullable=True))
        batch.add_column(sa.Column("interests", sa.JSON(), nullable=True))
        batch.add_column(sa.Column("activities", sa.JSON(), nullable=True))
        batch.add_column(sa.Column("sports", sa.JSON(), nullable=True))
        batch.add_column(sa.Column("preferred_states", sa.JSON(), nullable=True))
        batch.add_column(sa.Column("boarding_preference", sa.String(), nullable=True))
        batch.add_column(sa.Column("school_types", sa.JSON(), nullable=True))
        batch.add_column(sa.Column("annual_budget", sa.Integer(), nullable=True))
        batch.add_column(sa.Column("wants_aid", sa.Boolean(), nullable=True))
        batch.add_column(sa.Column("entry_year", sa.Integer(), nullable=True))
    op.create_table(
        "student_profiles",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("display_name", sa.String(), nullable=False),
        sa.Column("payload", sa.JSON(), nullable=True),
        sa.Column("is_active", sa.Boolean(), nullable=False),
    )
    op.create_table(
        "school_sources",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("school_id", sa.String(), nullable=False),
        sa.Column("kind", sa.String(), nullable=False),
        sa.Column("external_id", sa.String(), nullable=True),
        sa.Column("url", sa.String(), nullable=True),
        sa.Column("last_success_at", sa.String(), nullable=True),
        sa.Column("last_http_status", sa.Integer(), nullable=True),
        sa.Column("robots_allowed", sa.Boolean(), nullable=True),
    )
    op.create_table(
        "school_requirements",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("school_id", sa.String(), nullable=False),
        sa.Column("kind", sa.String(), nullable=False),
        sa.Column("value", sa.JSON(), nullable=False),
        sa.Column("mandatory", sa.Boolean(), nullable=False),
        sa.Column("verified", sa.Boolean(), nullable=False),
        sa.Column("source_url", sa.String(), nullable=True),
    )
    op.create_table(
        "recommendation_weights",
        sa.Column("key", sa.String(), primary_key=True),
        sa.Column("weight", sa.Integer(), nullable=False),
        sa.Column("enabled", sa.Boolean(), nullable=False),
    )
    op.create_table(
        "recommendation_runs",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("items", sa.JSON(), nullable=False),
        sa.Column("weight_snapshot", sa.JSON(), nullable=False),
    )
    op.create_table(
        "saved_schools",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("school_id", sa.String(), nullable=False),
        sa.Column("status", sa.String(), nullable=False),
        sa.Column("notes", sa.Text(), nullable=False),
        sa.UniqueConstraint("user_id", "school_id", name="uq_saved_school"),
    )
    op.create_table(
        "notifications",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("message", sa.Text(), nullable=False),
        sa.Column("read_at", sa.DateTime(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )
    op.create_table(
        "audit_log",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("actor", sa.String(), nullable=False),
        sa.Column("action", sa.String(), nullable=False),
        sa.Column("entity", sa.String(), nullable=False),
        sa.Column("detail", sa.Text(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("audit_log")
    op.drop_table("notifications")
    op.drop_table("saved_schools")
    op.drop_table("recommendation_runs")
    op.drop_table("recommendation_weights")
    op.drop_table("school_requirements")
    op.drop_table("school_sources")
    op.drop_table("student_profiles")
