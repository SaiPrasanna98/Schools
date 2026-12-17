"""SearXNG self-hosted search for US boarding schools.

Set SEARXNG_BASE_URL (example: http://127.0.0.1:8080). No API key required.
When the URL is missing or SearXNG is down, search returns [] and the DB catalog stays.
"""

from __future__ import annotations

import json
import os
import re
from datetime import date
from pathlib import Path
from urllib.parse import urljoin

import httpx

STATE_RE = re.compile(r",\s*([A-Z]{2})\b")
UNIVERSITY_RE = re.compile(r"\buniversity\b", re.I)
PREP_OK_RE = re.compile(r"preparatory|prep\s+school|academy|boarding\s+school|high\s+school", re.I)


def _usage_path() -> Path:
    path = Path(os.environ.get("BOARDCHECK_USAGE_PATH", "var/api_usage.json"))
    path.parent.mkdir(parents=True, exist_ok=True)
    return path


def _usage() -> dict:
    path = _usage_path()
    today = date.today().isoformat()
    if not path.is_file():
        return {"day": today, "searxng": 0}
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (json.JSONDecodeError, OSError):
        return {"day": today, "searxng": 0}
    if data.get("day") != today:
        return {"day": today, "searxng": 0}
    return data


def _save_usage(data: dict) -> None:
    _usage_path().write_text(json.dumps(data), encoding="utf-8")


def searxng_budget() -> int:
    return int(os.environ.get("SEARXNG_DAILY_BUDGET", "30"))


def searxng_base_url() -> str:
    return (os.environ.get("SEARXNG_BASE_URL") or "").rstrip("/")


def searxng_remaining() -> int:
    if not searxng_base_url():
        return 0
    used = int(_usage().get("searxng", 0))
    return max(0, searxng_budget() - used)


def _record_call() -> None:
    data = _usage()
    data["searxng"] = int(data.get("searxng", 0)) + 1
    _save_usage(data)


def _clean_name(title: str) -> str:
    name = re.sub(r"\s*[|\-–:].*$", "", title or "").strip()
    return name[:180]


def _looks_like_boarding_school(title: str) -> bool:
    text = title or ""
    if UNIVERSITY_RE.search(text) and not PREP_OK_RE.search(text):
        return False
    return True


def parse_searxng_results(payload: dict) -> list[dict]:
    rows: list[dict] = []
    seen: set[str] = set()
    for item in payload.get("results") or []:
        title = (item.get("title") or "").strip()
        url = (item.get("url") or "").strip()
        content = item.get("content") or item.get("snippet") or ""
        if not title or not url or url in seen:
            continue
        if not _looks_like_boarding_school(title):
            continue
        seen.add(url)
        state_match = STATE_RE.search(title) or STATE_RE.search(content)
        rows.append(
            {
                "name": _clean_name(title),
                "city": "",
                "state": state_match.group(1) if state_match else "US",
                "url": url,
                "external_id": url,
            }
        )
    return rows


def search_boarding_schools(
    queries: list[str] | None = None,
    *,
    max_results: int = 8,
    client: httpx.Client | None = None,
) -> list[dict]:
    """Query self-hosted SearXNG JSON API. Returns [] when not configured."""
    base = searxng_base_url()
    if not base or searxng_remaining() <= 0:
        return []
    default_queries = queries or [
        "United States boarding school grades 9-12 admissions",
        "US private boarding high school application deadline",
        "American residential boarding academy admissions",
    ]
    owns = client is None
    http = client or httpx.Client(timeout=30)
    rows: list[dict] = []
    seen: set[str] = set()
    endpoint = urljoin(base + "/", "search")
    try:
        for query in default_queries:
            if searxng_remaining() <= 0:
                break
            response = http.get(
                endpoint,
                params={"q": query, "format": "json", "language": "en-US", "pageno": 1},
                headers={"User-Agent": os.environ.get("DISCOVERY_USER_AGENT", "BoardCheck/1.0")},
            )
            _record_call()
            if response.status_code != 200:
                continue
            for row in parse_searxng_results(response.json())[:max_results]:
                if row["url"] in seen:
                    continue
                seen.add(row["url"])
                rows.append(row)
    finally:
        if owns:
            http.close()
    return rows
