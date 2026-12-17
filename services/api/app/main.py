import logging
import os
from contextlib import asynccontextmanager
from pathlib import Path

import httpx
from fastapi import FastAPI, HTTPException
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel

from app.db import init_db
from app.metrics import HTTP_REQUESTS, render_metrics
from app.routes import router


def configure_logging() -> None:
    folder = Path("var/logs")
    folder.mkdir(parents=True, exist_ok=True)
    logger = logging.getLogger("boardcheck")
    if logger.handlers:
        return
    handler = logging.FileHandler(folder / "boardcheck.log", encoding="utf-8")
    handler.setFormatter(logging.Formatter("%(asctime)s %(levelname)s %(message)s"))
    logger.addHandler(handler)
    logger.setLevel(logging.INFO)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    configure_logging()
    init_db()
    logging.getLogger("boardcheck").info("api started")
    yield


app = FastAPI(title="BoardCheck API", lifespan=lifespan)
app.include_router(router)


@app.middleware("http")
async def count_requests(request, call_next):
    response = await call_next(request)
    HTTP_REQUESTS.inc()
    return response


@app.get("/metrics")
def metrics() -> Response:
    body, content_type = render_metrics()
    return Response(content=body, media_type=content_type)


class Login(BaseModel):
    username: str
    password: str


def keycloak_token_url() -> str:
    return os.environ["KEYCLOAK_TOKEN_URL"]


def keycloak_client() -> tuple[str, str]:
    return os.environ["KEYCLOAK_CLIENT_ID"], os.environ["KEYCLOAK_CLIENT_SECRET"]


async def exchange_password(username: str, password: str, client: httpx.AsyncClient | None = None) -> dict:
    """Trade a username and password for a Keycloak token. The caller owns an injected client."""
    # Local / Playwright only. Never enable BOARDCHECK_DEV_AUTH in production.
    if os.environ.get("BOARDCHECK_DEV_AUTH") == "1":
        allowed = {"family": "family", "admin": "admin", "reviewer": "reviewer"}
        if allowed.get(username) == password:
            return {
                "access_token": f"dev-token-{username}",
                "token_type": "Bearer",
                "expires_in": 3600,
            }
        raise PermissionError("sign-in failed")
    client_id, client_secret = keycloak_client()
    owns_client = client is None
    http = client or httpx.AsyncClient(timeout=10)
    try:
        response = await http.post(
            keycloak_token_url(),
            data={
                "grant_type": "password",
                "client_id": client_id,
                "client_secret": client_secret,
                "username": username,
                "password": password,
            },
        )
    finally:
        if owns_client:
            await http.aclose()
    if response.status_code != 200:
        raise PermissionError("sign-in failed")
    return response.json()


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok", "service": "boardcheck-api"}


@app.post("/api/auth/token")
async def login(body: Login) -> JSONResponse:
    try:
        payload = await exchange_password(body.username, body.password)
    except (PermissionError, httpx.HTTPError) as exc:
        raise HTTPException(status_code=401, detail="Sign-in failed") from exc
    # Bearer token in the body only. No session cookie and no CSRF cookie.
    return JSONResponse(
        content={
            "access_token": payload["access_token"],
            "token_type": "Bearer",
            "expires_in": payload.get("expires_in"),
        }
    )
