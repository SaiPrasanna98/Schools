import os
from collections.abc import Generator

from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session, sessionmaker

from app.models import Base

engine = None
SessionLocal = None


def database_url() -> str:
    return os.environ.get("DATABASE_URL", "sqlite:///./var/boardcheck.db")


def configure_engine(url: str | None = None):
    global engine, SessionLocal
    chosen = url or database_url()
    connect = {"check_same_thread": False} if chosen.startswith("sqlite") else {}
    if chosen.startswith("sqlite:///./"):
        os.makedirs("var", exist_ok=True)
    engine = create_engine(chosen, connect_args=connect)
    SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    return engine


def ensure_sqlite_columns() -> None:
    """Add new columns on existing SQLite files without wiping seed data."""
    if engine is None or not str(engine.url).startswith("sqlite"):
        return
    with engine.begin() as conn:
        cols = {row[1] for row in conn.execute(text("PRAGMA table_info(users)")).fetchall()}
        if "role_locked" not in cols:
            conn.execute(text("ALTER TABLE users ADD COLUMN role_locked BOOLEAN DEFAULT 0"))


def init_db() -> None:
    if engine is None:
        configure_engine()
    Base.metadata.create_all(engine)
    ensure_sqlite_columns()
    from app.seed import seed_if_empty

    with SessionLocal() as db:
        seed_if_empty(db)


def get_db() -> Generator[Session, None, None]:
    if SessionLocal is None:
        configure_engine()
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
