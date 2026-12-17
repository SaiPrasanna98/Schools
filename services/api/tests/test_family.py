import httpx
import pytest
from fastapi.testclient import TestClient

from app.db import configure_engine, init_db
from app.main import app


class _Response:
    def __init__(self, status_code: int, payload: dict):
        self.status_code = status_code
        self._payload = payload

    def json(self) -> dict:
        return self._payload


def test_signed_in_family_can_list_exeter_and_check_eligibility(tmp_path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("KEYCLOAK_TOKEN_URL", "http://keycloak.test/realms/boardcheck/protocol/openid-connect/token")
    monkeypatch.setenv("KEYCLOAK_CLIENT_ID", "boardcheck-api")
    monkeypatch.setenv("KEYCLOAK_CLIENT_SECRET", "secret")
    configure_engine("sqlite:///" + (tmp_path / "family.db").as_posix())
    init_db()

    def fake_get(url: str, headers: dict | None = None, timeout: float = 10):
        assert url.endswith("/userinfo")
        assert headers["Authorization"] == "Bearer dev-token-family"
        return _Response(
            200,
            {"sub": "family-user", "preferred_username": "family", "realm_access": {"roles": ["family"]}},
        )

    monkeypatch.setattr("app.auth.httpx.get", fake_get)
    client = TestClient(app)
    headers = {"Authorization": "Bearer dev-token-family"}

    listed = client.get("/api/schools", params={"query": "Exeter"}, headers=headers)
    assert listed.status_code == 200
    exeter = next(school for school in listed.json()["schools"] if school["id"] == "phillips-exeter-academy-nh")
    assert exeter["deadlineLabel"] == "January 15, 2027"
    assert exeter["verified"] is True

    saved = client.put(
        "/api/profile",
        headers=headers,
        json={
            "lives_in_us": True,
            "entering_grade": "9",
            "date_of_birth": "2012-04-02",
            "gender": "girl",
            "us_state": "NH",
            "tests": ["SSAT"],
        },
    )
    assert saved.status_code == 200

    checked = client.post("/api/checks", headers=headers)
    assert checked.status_code == 200
    by_id = {row["schoolId"]: row for row in checked.json()["results"]}
    assert by_id["phillips-exeter-academy-nh"]["status"] == "meets"
    assert by_id["st-paul-s-school-nh"]["status"] == "not_enough"

    family_schedules = client.get("/api/admin/schedules", headers=headers)
    assert family_schedules.status_code == 403
    client.close()


def test_admin_can_change_a_schedule(tmp_path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("KEYCLOAK_TOKEN_URL", "http://keycloak.test/realms/boardcheck/protocol/openid-connect/token")
    configure_engine("sqlite:///" + (tmp_path / "admin.db").as_posix())
    init_db()

    def fake_get(url: str, headers: dict | None = None, timeout: float = 10):
        return _Response(200, {"sub": "admin-user", "preferred_username": "admin", "realm_access": {"roles": ["admin"]}})

    monkeypatch.setattr(httpx, "get", fake_get)
    client = TestClient(app)
    headers = {"Authorization": "Bearer dev-token-admin"}
    patched = client.patch("/api/admin/schedules/health_checks", headers=headers, json={"interval_seconds": 120})
    assert patched.status_code == 200
    assert patched.json()["intervalSeconds"] == 120
    client.close()
