import os

import httpx
from fastapi import Depends, Header, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import UserAccount


def userinfo_url() -> str:
    explicit = os.environ.get("KEYCLOAK_USERINFO_URL")
    if explicit:
        return explicit
    token_url = os.environ["KEYCLOAK_TOKEN_URL"]
    if not token_url.endswith("/token"):
        raise RuntimeError("KEYCLOAK_USERINFO_URL is required when the token URL does not end in /token")
    return token_url[: -len("token")] + "userinfo"


def _payload_from_dev_token(token: str) -> dict | None:
    if os.environ.get("BOARDCHECK_DEV_AUTH") != "1":
        return None
    if not token.startswith("dev-token-"):
        return None
    username = token.removeprefix("dev-token-")
    if username not in {"family", "admin", "reviewer"}:
        return None
    return {
        "sub": f"{username}-user",
        "preferred_username": username,
        "realm_access": {"roles": [username if username != "family" else "family"]},
    }


def current_user(
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db),
) -> UserAccount:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Sign in required")
    token = authorization.split(" ", 1)[1].strip()
    payload = _payload_from_dev_token(token)
    if payload is None:
        try:
            response = httpx.get(userinfo_url(), headers={"Authorization": f"Bearer {token}"}, timeout=10)
        except httpx.HTTPError as exc:
            raise HTTPException(status_code=401, detail="Sign in required") from exc
        if response.status_code != 200:
            raise HTTPException(status_code=401, detail="Sign in required")
        payload = response.json()
    subject = payload.get("sub") or payload.get("preferred_username")
    if not subject:
        raise HTTPException(status_code=401, detail="Sign in required")
    username = payload.get("preferred_username") or subject
    roles = (payload.get("realm_access") or {}).get("roles") or payload.get("roles") or ["family"]
    if "admin" in roles:
        role = "admin"
    elif "reviewer" in roles:
        role = "reviewer"
    else:
        role = "family"
    user = db.scalar(select(UserAccount).where(UserAccount.subject == subject))
    if user is None:
        user = UserAccount(subject=subject, username=username, role=role, role_locked=False)
        db.add(user)
    else:
        user.username = username
        # Admins can lock a local role so Keycloak sync does not overwrite it.
        if not getattr(user, "role_locked", False):
            user.role = role
    db.commit()
    db.refresh(user)
    return user


def require_role(*roles: str):
    def checker(user: UserAccount = Depends(current_user)) -> UserAccount:
        if user.role not in roles:
            raise HTTPException(status_code=403, detail="Not allowed")
        return user

    return checker
