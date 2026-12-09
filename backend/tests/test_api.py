"""End-to-end API tests on the real sample statements (skipped if they are not present). AI is disabled here so
results are deterministic. The server is stateless: the test plays the browser's part, keeping the data and
sending it with each request — exactly what frontend/api.js does."""
import pytest
from fastapi.testclient import TestClient

from app import config
from tests.test_parser import FULL, PART


@pytest.fixture()
def client(monkeypatch):
    monkeypatch.setattr(config, "GEMINI_API_KEY", "")
    monkeypatch.setattr(config, "ACCESS_PASSWORD", "")
    from app.main import app
    return TestClient(app)


def parse(client, *paths):
    return client.post("/api/parse", files=[("files", (p.name, p.read_bytes(), "application/pdf")) for p in paths])


def load(client, *paths):
    """What the browser does on upload: parse, merge by key, categorise new names. Returns the browser's data."""
    r = parse(client, *paths).json()
    txns = {}
    for t in r["transactions"]:
        txns.setdefault(t["key"], t)
    names = sorted({t["merchant"] for t in txns.values() if t["kind"] != "self"})
    cats = client.post("/api/categorize", json={"names": names}).json()["categories"]
    periods = [{"start": f["period_start"], "end": f["period_end"]} for f in r["files"] if "error" not in f]
    return r, {"transactions": list(txns.values()), "categories": {n: c["category"] for n, c in cats.items()},
               "periods": periods}


def test_rejects_non_pdf(client):
    r = client.post("/api/parse", files=[("files", ("x.pdf", b"hello", "application/pdf"))])
    assert r.status_code == 422


def test_secrets_are_not_served(client):
    assert client.get("/backend/.env").status_code == 404
    assert client.get("/../backend/.env").status_code == 404
    assert client.get("/").status_code == 200


def test_password_guard(client, monkeypatch):
    monkeypatch.setattr(config, "ACCESS_PASSWORD", "s3cret")
    assert client.get("/api/health").json()["password_required"] is True       # health stays open
    assert client.post("/api/dashboard", json={}).status_code == 401
    assert client.post("/api/dashboard", json={}, headers={"X-Khaata-Key": "nope"}).status_code == 401
    assert client.post("/api/dashboard", json={}, headers={"X-Khaata-Key": "s3cret"}).status_code == 200
    assert client.get("/").status_code == 200                                    # the page itself loads


def test_empty_dashboard(client):
    assert client.post("/api/dashboard", json={}).json()["empty"] is True


@pytest.mark.skipif(not (FULL.exists() and PART.exists()), reason="sample statements not available")
def test_full_flow_on_real_statements(client):
    r, data = load(client, FULL, PART)
    full, part = r["files"]
    assert full["transactions"] == 395 and full["warnings"] == [] and part["transactions"] == 198
    assert len(data["transactions"]) == 395                       # overlap merged by UPI id, nothing double counted

    d = client.post("/api/dashboard", json=data).json()
    assert d["month"]["key"] == "2026-11" and d["month"]["partial"] is False
    # every rupee paid in November is either spending or sent to people (self transfers excluded)
    assert round(d["spent"] + d["sent_to_people"], 2) == 184643.41
    assert [h["key"] for h in d["history"]] == ["2026-09", "2026-10", "2026-11"]
    for h, total in zip(d["history"], (120503.65, 106806.49, 184643.41)):
        assert round(h["spend"] + h["people"], 2) == total
    assert round(sum(h["received"] for h in d["history"]), 2) == 62782.23

    names = {(x["name"], x["amount"]) for x in d["recurring"]}
    assert ("Google Play", 120) in names and ("Google Play", 219) in names

    tx = client.post("/api/transactions", json={**data, "month": "2026-11"}).json()
    assert tx["count"] == 124                                       # all rows, not capped
    assert sum(t["flow"] == "self" for t in tx["transactions"]) == 5
    dates = [t["date"] for t in tx["transactions"]]
    assert dates == sorted(dates, reverse=True)

    # the user's own category wins and is reflected immediately
    data["categories"]["Titan"] = "shopping"
    assert client.post("/api/dashboard", json=data).json()["spend_by_cat"]["shopping"] >= 100000

    # income → money left
    d = client.post("/api/dashboard", json={**data, "income": 200000}).json()
    assert d["left"] == round(200000 - d["spent"] - d["sent_to_people"], 2)

    # a month picked explicitly
    assert client.post("/api/dashboard", json={**data, "month": "2026-09"}).json()["month"]["key"] == "2026-09"
