import os

from celery import Celery

from app.jobs import dispatch_due

broker = os.environ.get("VALKEY_URL", "redis://127.0.0.1:6379/0")
celery = Celery("boardcheck", broker=broker, backend=broker)
celery.conf.beat_schedule = {
    "dispatch-due": {
        "task": "app.celery_app.dispatch_due_task",
        "schedule": 60.0,
    }
}
celery.conf.timezone = "UTC"


@celery.task(name="app.celery_app.dispatch_due_task")
def dispatch_due_task() -> list[str]:
    from app.db import SessionLocal, init_db

    init_db()
    with SessionLocal() as db:
        return dispatch_due(db)
