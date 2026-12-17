from fastapi.testclient import TestClient

from app.db import configure_engine, init_db
from app.main import app


def test_guest_can_browse_schools_without_sign_in(tmp_path, monkeypatch) -> None:
    monkeypatch.setenv("KEYCLOAK_TOKEN_URL", "http://keycloak.test/realms/boardcheck/protocol/openid-connect/token")
    monkeypatch.setenv("BOARDCHECK_LIVE_DISCOVERY", "0")
    configure_engine("sqlite:///" + (tmp_path / "public.db").as_posix())
    init_db()
    client = TestClient(app)

    listed = client.get("/api/schools", params={"query": "Exeter"})
    assert listed.status_code == 200
    assert listed.json()["count"] >= 1

    detail = client.get("/api/schools/phillips-exeter-academy-nh")
    assert detail.status_code == 200
    assert detail.json()["name"] == "Phillips Exeter Academy"

    stats = client.get("/api/public/stats")
    assert stats.status_code == 200
    assert stats.json()["schoolCount"] >= 400
    assert "boarding" in stats.json()["product"].lower()

    deadlines = client.get("/api/deadlines")
    assert deadlines.status_code == 200

    by_state = client.get("/api/schools/by-state")
    assert by_state.status_code == 200
    assert by_state.json()["count"] >= 1
    assert any(row["state"] == "NH" for row in by_state.json()["states"])

    blocked = client.get("/api/profile")
    assert blocked.status_code == 401
    client.close()
