"""End-to-end API test on the real sample statements (skipped if they are not present). AI is disabled
here so results are deterministic (the live Gemini path is exercised by running the app with a key)."""
import pytest
from fastapi.testclient import TestClient

from app import config
from tests.test_parser import FULL, PART


@pytest.fixture()
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(config, "DB_PATH", tmp_path / "t.db")
    monkeypatch.setattr(config, "GEMINI_API_KEY", "")
    from app.main import app
    return TestClient(app)


def up(client, *paths):
    return client.post("/api/upload", files=[("files", (p.name, p.read_bytes(), "application/pdf")) for p in paths])


def test_rejects_non_pdf(client):
    r = client.post("/api/upload", files=[("files", ("x.pdf", b"hello", "application/pdf"))])
    assert r.status_code == 422


def test_secrets_are_not_served(client):
    assert client.get("/backend/.env").status_code == 404
    assert client.get("/../backend/.env").status_code == 404
    assert client.get("/").status_code == 200


@pytest.mark.skipif(not (FULL.exists() and PART.exists()), reason="sample statements not available")
def test_full_flow_on_real_statements(client):
    r = up(client, FULL, PART).json()
    full, part = r["files"]
    assert full["added"] == 395 and full["warnings"] == []
    assert part["added"] == 0 and part["duplicates"] == 198          # overlap merged, nothing double counted
    assert r["total_transactions"] == 395

    d = client.get("/api/dashboard").json()
    assert d["month"]["key"] == "2026-11" and d["month"]["partial"] is False
    # every rupee paid in November is either spending or sent to people (self transfers excluded)
    assert round(d["spent"] + d["sent_to_people"], 2) == 184643.41
    assert [h["key"] for h in d["history"]] == ["2026-09", "2026-10", "2026-11"]
    for h, total in zip(d["history"], (120503.65, 106806.49, 184643.41)):
        assert round(h["spend"] + h["people"], 2) == total
    assert round(sum(h["received"] for h in d["history"]), 2) == 62782.23

    names = {(x["name"], x["amount"]) for x in d["recurring"]}
    assert ("Google Play", 120) in names and ("Google Play", 219) in names

    tx = client.get("/api/transactions", params={"month": "2026-11"}).json()
    assert tx["count"] == 124                                       # all rows, not capped at 100
    assert sum(t["flow"] == "self" for t in tx["transactions"]) == 5

    # user override wins and is reflected immediately
    assert client.put("/api/merchants/Titan/category", json={"category": "shopping"}).status_code == 200
    d2 = client.get("/api/dashboard").json()
    assert d2["spend_by_cat"]["shopping"] >= 100000

    assert client.put("/api/settings", json={"income": 150000}).json()["income"] == 150000
    d3 = client.get("/api/dashboard").json()
    assert d3["left"] == round(150000 - d3["spent"] - d3["sent_to_people"], 2)


@pytest.mark.skipif(not FULL.exists(), reason="sample statement not available")
def test_two_step_upload_then_categorize(client):
    r = client.post("/api/upload", params={"categorize": "false"},
                    files=[("files", (FULL.name, FULL.read_bytes(), "application/pdf"))]).json()
    assert r["categorization"] is None and r["names_to_categorize"] > 0
    assert client.get("/api/dashboard").json()["names_to_categorize"] == r["names_to_categorize"]
    c = client.post("/api/categorize").json()["categorization"]
    assert c["rule"] + c["heuristic"] == r["names_to_categorize"]          # AI is off in tests
    d = client.get("/api/dashboard").json()
    assert d["names_to_categorize"] == 0
    assert round(d["spent"] + d["sent_to_people"], 2) == 184643.41
