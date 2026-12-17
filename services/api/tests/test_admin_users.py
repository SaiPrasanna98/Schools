from fastapi.testclient import TestClient

from app import db as db_module
from app.auth import current_user
from app.db import configure_engine, init_db
from app.main import app
from app.models import UserAccount


def test_admin_can_list_and_patch_roles(tmp_path, monkeypatch) -> None:
    monkeypatch.setenv("KEYCLOAK_TOKEN_URL", "http://keycloak.test/realms/boardcheck/protocol/openid-connect/token")
    monkeypatch.setenv("BOARDCHECK_LIVE_DISCOVERY", "0")
    configure_engine("sqlite:///" + (tmp_path / "admin.db").as_posix())
    init_db()

    with db_module.SessionLocal() as db:
        admin = UserAccount(subject="admin-sub", username="admin", role="admin", role_locked=True)
        family = UserAccount(subject="family-sub", username="family", role="family", role_locked=False)
        db.add_all([admin, family])
        db.commit()
        admin_id = admin.id
        family_id = family.id

    def fake_admin() -> UserAccount:
        with db_module.SessionLocal() as db:
            return db.get(UserAccount, admin_id)

    app.dependency_overrides[current_user] = fake_admin
    client = TestClient(app)
    listed = client.get("/api/admin/users")
    assert listed.status_code == 200
    assert len(listed.json()["users"]) >= 2

    patched = client.patch(f"/api/admin/users/{family_id}", json={"role": "reviewer", "role_locked": True})
    assert patched.status_code == 200
    assert patched.json()["role"] == "reviewer"
    assert patched.json()["roleLocked"] is True

    app.dependency_overrides.clear()
    client.close()
