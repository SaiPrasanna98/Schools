import json

from app.searxng import parse_searxng_results, search_boarding_schools, searxng_remaining


def test_parse_searxng_skips_universities() -> None:
    payload = {
        "results": [
            {
                "title": "Northwoods Boarding School | Admissions",
                "url": "https://example.com/northwoods",
                "content": "Boarding school in Concord, NH for grades 9-12.",
            },
            {
                "title": "State University Admissions",
                "url": "https://example.com/univ",
                "content": "College applications",
            },
        ]
    }
    rows = parse_searxng_results(payload)
    assert len(rows) == 1
    assert rows[0]["name"] == "Northwoods Boarding School"
    assert rows[0]["url"] == "https://example.com/northwoods"


def test_search_returns_empty_without_base_url(tmp_path, monkeypatch) -> None:
    monkeypatch.delenv("SEARXNG_BASE_URL", raising=False)
    monkeypatch.setenv("BOARDCHECK_USAGE_PATH", str(tmp_path / "usage.json"))
    assert searxng_remaining() == 0
    assert search_boarding_schools() == []


def test_search_uses_mock_client(tmp_path, monkeypatch) -> None:
    monkeypatch.setenv("SEARXNG_BASE_URL", "http://127.0.0.1:8080")
    monkeypatch.setenv("SEARXNG_DAILY_BUDGET", "5")
    monkeypatch.setenv("BOARDCHECK_USAGE_PATH", str(tmp_path / "usage.json"))

    class FakeResponse:
        status_code = 200

        def json(self):
            return {
                "results": [
                    {
                        "title": "Cedar Ridge Boarding Academy, VT",
                        "url": "https://example.com/cedar",
                        "content": "Boarding academy in Vermont",
                    }
                ]
            }

    class FakeClient:
        def get(self, url, params=None, headers=None):
            assert url.endswith("/search")
            assert params["format"] == "json"
            return FakeResponse()

        def close(self):
            return None

    rows = search_boarding_schools(queries=["boarding school"], client=FakeClient())
    assert len(rows) == 1
    assert rows[0]["name"].startswith("Cedar Ridge")
    usage = json.loads((tmp_path / "usage.json").read_text(encoding="utf-8"))
    assert usage["searxng"] == 1
