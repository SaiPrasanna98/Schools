from pathlib import Path

import asyncio

import httpx
import pytest
from fastapi.testclient import TestClient

from app.main import app, exchange_password

ROOT = Path(__file__).resolve().parents[3]


@pytest.fixture
def client(monkeypatch: pytest.MonkeyPatch) -> TestClient:
    monkeypatch.setenv("KEYCLOAK_TOKEN_URL", "http://keycloak.test/token")
    monkeypatch.setenv("KEYCLOAK_CLIENT_ID", "boardcheck-api")
    monkeypatch.setenv("KEYCLOAK_CLIENT_SECRET", "secret")
    return TestClient(app)


def test_health(client: TestClient) -> None:
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"
    assert "set-cookie" not in {name.lower() for name in response.headers}


def test_sign_in_returns_bearer_token_without_a_cookie(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    async def fake_exchange(username: str, password: str, http: httpx.AsyncClient | None = None) -> dict:
        assert username == "family"
        assert password == "family"
        return {"access_token": "header.payload.sig", "expires_in": 300, "refresh_token": "not-returned"}

    monkeypatch.setattr("app.main.exchange_password", fake_exchange)
    response = client.post("/api/auth/token", json={"username": "family", "password": "family"})
    assert response.status_code == 200
    body = response.json()
    assert body["token_type"] == "Bearer"
    assert body["access_token"] == "header.payload.sig"
    assert "refresh_token" not in body
    assert "set-cookie" not in {name.lower() for name in response.headers}


def test_failed_sign_in_has_no_cookie(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    async def fake_exchange(username: str, password: str, http: httpx.AsyncClient | None = None) -> dict:
        raise PermissionError("sign-in failed")

    monkeypatch.setattr("app.main.exchange_password", fake_exchange)
    response = client.post("/api/auth/token", json={"username": "family", "password": "wrong"})
    assert response.status_code == 401
    assert "set-cookie" not in {name.lower() for name in response.headers}


def test_exchange_password_posts_to_keycloak(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("KEYCLOAK_TOKEN_URL", "http://keycloak.test/realms/boardcheck/protocol/openid-connect/token")
    monkeypatch.setenv("KEYCLOAK_CLIENT_ID", "boardcheck-api")
    monkeypatch.setenv("KEYCLOAK_CLIENT_SECRET", "secret")
    seen: dict = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen["url"] = str(request.url)
        seen["body"] = request.content.decode()
        return httpx.Response(200, json={"access_token": "tok", "expires_in": 60, "token_type": "Bearer"})

    transport = httpx.MockTransport(handler)

    async def run() -> dict:
        async with httpx.AsyncClient(transport=transport) as http:
            return await exchange_password("family", "family", http)

    payload = asyncio.run(run())

    assert payload["access_token"] == "tok"
    assert seen["url"].endswith("/protocol/openid-connect/token")
    assert "grant_type=password" in seen["body"]
    assert "client_id=boardcheck-api" in seen["body"]
    assert "username=family" in seen["body"]


def test_nginx_routes_site_and_api() -> None:
    config = (ROOT / "infra" / "nginx" / "nginx.conf").read_text(encoding="utf-8")
    assert "location /api/" in config
    assert "location /" in config
    assert "boardcheck_api" in config
    assert "boardcheck_web" in config


def test_compose_includes_the_platform() -> None:
    compose = (ROOT / "compose.yml").read_text(encoding="utf-8")
    for name in ("nginx:", "web:", "api:", "postgres:", "keycloak:", "valkey:"):
        assert name in compose
    assert "quay.io/keycloak/keycloak" in compose
    assert "valkey/valkey" in compose
    assert "postgres:16" in compose
