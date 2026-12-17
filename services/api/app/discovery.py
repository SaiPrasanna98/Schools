"""Insert schools from free public lists. Tests pass fixture text; live jobs may fetch."""

from __future__ import annotations

import csv
import io
import json
import os
import re
import zipfile
from datetime import datetime
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.catalog_guard import is_higher_education_name
from app.models import Exclusion, School, SchoolSource

FIXTURES = Path(__file__).resolve().parent / "data"

# Official NCES PSS 2023–24 public-use text zip (override with NCES_PSS_ZIP_URL).
DEFAULT_PSS_ZIP_URL = "https://nces.ed.gov/surveys/pss/zip/pss2324_pu.zip"


def slug(name: str, state: str) -> str:
    base = re.sub(r"[^a-z0-9]+", "-", f"{name}-{state}".lower()).strip("-")
    return base or "school"


def upsert_discovered(
    db: Session,
    *,
    name: str,
    city: str,
    state: str,
    source_kind: str,
    external_id: str | None = None,
    url: str | None = None,
    boarding: bool = True,
    confirmed: bool = True,
) -> School | None:
    if is_higher_education_name(name):
        already = db.scalar(select(Exclusion).where(Exclusion.name == name, Exclusion.state == (state or "")))
        if already is None:
            db.add(
                Exclusion(
                    name=name,
                    city=city or "",
                    state=state or "",
                    reason="college",
                    note="Excluded as higher education during discovery",
                )
            )
        return None
    school_id = slug(name, state)
    existing = db.get(School, school_id)
    if existing is None:
        match = db.scalar(select(School).where(School.name == name, School.state == state))
        existing = match
    if existing is None:
        # PSS/TABS hits stay unknown until a reviewer confirms boarding.
        status = "open" if boarding and confirmed else "unknown"
        existing = School(
            id=school_id,
            name=name,
            city=city or "",
            state=state or "",
            state_name=state or "",
            entry_year=2027,
            rolling=False,
            dates_verified=False,
            list_source=source_kind,
            status=status,
            admissions_url=url,
            source_url=url,
        )
        db.add(existing)
        db.flush()
    elif url and not existing.admissions_url:
        existing.admissions_url = url
        existing.source_url = existing.source_url or url
    db.add(
        SchoolSource(
            school_id=existing.id,
            kind=source_kind,
            external_id=external_id,
            url=url,
            last_success_at=datetime.utcnow().date().isoformat(),
            last_http_status=200,
            robots_allowed=True,
        )
    )
    return existing


def parse_pss_csv(text: str) -> list[dict]:
    reader = csv.DictReader(io.StringIO(text))
    rows = []
    for raw in reader:
        boarding = (raw.get("boarding") or raw.get("P635") or "").strip() in {"1", "Y", "yes"}
        if not boarding:
            continue
        rows.append(
            {
                "name": (raw.get("name") or raw.get("PINST") or "").strip(),
                "city": (raw.get("city") or raw.get("PCITY") or "").strip(),
                "state": (raw.get("state") or raw.get("PSTABB") or "").strip().upper(),
                "external_id": (raw.get("ppin") or raw.get("PPIN") or "").strip(),
            }
        )
    return [row for row in rows if row["name"] and row["state"]]


def parse_wikidata_json(payload: dict) -> list[dict]:
    bindings = payload.get("results", {}).get("bindings", [])
    rows = []
    for item in bindings:
        name = (item.get("schoolLabel") or item.get("name") or {}).get("value", "")
        state = (item.get("state") or {}).get("value", "")
        city = (item.get("city") or {}).get("value", "")
        url = (item.get("website") or {}).get("value")
        wid = (item.get("school") or {}).get("value")
        if name:
            rows.append({"name": name, "city": city, "state": state[-2:] if len(state) > 2 else state, "url": url, "external_id": wid})
    return rows


def parse_wikipedia_list(html: str) -> list[dict]:
    rows = []
    for match in re.finditer(r"<li>([^<,(]+)[,(]\s*([^)<]+)", html):
        name = match.group(1).strip()
        city = match.group(2).strip()
        if name:
            rows.append({"name": name, "city": city, "state": "", "url": None})
    return rows


def ingest_rows(db: Session, rows: list[dict], kind: str, *, confirmed: bool = True) -> int:
    added = 0
    known = {school.id for school in db.scalars(select(School)).all()}
    for row in rows:
        school = upsert_discovered(
            db,
            name=row["name"],
            city=row.get("city") or "",
            state=row.get("state") or "US",
            source_kind=kind,
            external_id=row.get("external_id"),
            url=row.get("url"),
            confirmed=confirmed,
        )
        if school is None:
            continue
        if school.id not in known:
            added += 1
            known.add(school.id)
    db.commit()
    return added


def load_fixture(name: str) -> str:
    path = Path(os.environ.get("DISCOVERY_FIXTURE_DIR", str(FIXTURES))) / name
    return path.read_text(encoding="utf-8")


def csv_text_from_pss_zip(blob: bytes) -> str:
    """Pick the public-use CSV inside an NCES PSS zip."""
    with zipfile.ZipFile(io.BytesIO(blob)) as archive:
        names = [name for name in archive.namelist() if name.lower().endswith(".csv")]
        if not names:
            raise ValueError("PSS zip has no CSV")
        preferred = [name for name in names if "pu" in Path(name).name.lower() or "pss" in Path(name).name.lower()]
        chosen = preferred[0] if preferred else names[0]
        return archive.read(chosen).decode("utf-8", errors="replace")


def fetch_pss_zip_bytes(client=None) -> bytes:
    import httpx

    url = os.environ.get("NCES_PSS_ZIP_URL", DEFAULT_PSS_ZIP_URL)
    headers = {"User-Agent": os.environ.get("DISCOVERY_USER_AGENT", "BoardCheck/1.0 (boarding school finder)")}
    owns = client is None
    http = client or httpx.Client(timeout=120, follow_redirects=True)
    try:
        response = http.get(url, headers=headers)
        response.raise_for_status()
        return response.content
    finally:
        if owns:
            http.close()


def discover_from_fixtures(db: Session) -> dict:
    pss = parse_pss_csv(load_fixture("pss_sample.csv"))
    wiki = json.loads(load_fixture("wikidata_sample.json"))
    html = load_fixture("wikipedia_sample.html")
    inserted = 0
    inserted += ingest_rows(db, pss, "nces_pss", confirmed=False)
    inserted += ingest_rows(db, parse_wikidata_json(wiki), "wikidata")
    inserted += ingest_rows(db, parse_wikipedia_list(html), "wikipedia")
    return {"inserted": inserted}


def discover_schools_online(db: Session) -> dict:
    """Fixtures first, then live SearXNG + NCES + Wikipedia when enabled.

    Missing SearXNG URL never clears the catalog — discovery just skips that source.
    """
    result = discover_from_fixtures(db)
    # Tests set BOARDCHECK_LIVE_DISCOVERY=0. Local/admin can set 1 (default when unset: try live).
    live = os.environ.get("BOARDCHECK_LIVE_DISCOVERY", "1")
    if live == "0":
        return result

    try:
        from app.searxng import search_boarding_schools, searxng_base_url, searxng_remaining

        search_rows = search_boarding_schools()
        # Prefer names that already look like secondary boarding schools for family search.
        confirmed_rows = []
        review_rows = []
        marker = re.compile(r"boarding|academy|preparatory|prep\b|high school", re.I)
        for row in search_rows:
            (confirmed_rows if marker.search(row.get("name") or "") else review_rows).append(row)
        added = 0
        added += ingest_rows(db, confirmed_rows, "searxng", confirmed=True)
        added += ingest_rows(db, review_rows, "searxng", confirmed=False)
        result["live_searxng"] = added
        result["searxng_family_facing"] = len(confirmed_rows)
        result["searxng_review_only"] = len(review_rows)
        result["searxng_remaining"] = searxng_remaining()
        if not search_rows and not searxng_base_url():
            result["searxng_skipped"] = "SEARXNG_BASE_URL not set"
    except Exception as exc:
        result["live_searxng_error"] = str(exc)

    try:
        blob = fetch_pss_zip_bytes()
        pss_rows = parse_pss_csv(csv_text_from_pss_zip(blob))
        # Cap one live run so a first import cannot flood the DB unexpectedly.
        limit = int(os.environ.get("NCES_PSS_MAX_ROWS", "500"))
        result["live_nces_pss"] = ingest_rows(db, pss_rows[:limit], "nces_pss", confirmed=False)
        result["live_nces_pss_candidates"] = min(len(pss_rows), limit)
    except Exception as exc:
        result["live_nces_error"] = str(exc)

    try:
        import httpx

        response = httpx.get(
            "https://en.wikipedia.org/w/rest.php/v1/page/List_of_boarding_schools_in_the_United_States/html",
            timeout=20,
            headers={"User-Agent": os.environ.get("DISCOVERY_USER_AGENT", "BoardCheck/1.0 (boarding school finder)")},
        )
        if response.status_code == 200:
            extra = parse_wikipedia_list(response.text[:500000])
            # Wikipedia list often omits state in the capture; keep US placeholder for new names.
            for row in extra:
                if not row.get("state"):
                    row["state"] = "US"
            result["live_wikipedia"] = ingest_rows(db, extra[:200], "wikipedia")
    except Exception as exc:
        result["live_error"] = str(exc)
    return result
