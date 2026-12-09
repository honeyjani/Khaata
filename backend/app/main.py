"""khaata API + static frontend.  Run:  cd backend && .venv/bin/uvicorn app.main:app --reload"""
from __future__ import annotations

import logging
from datetime import date

from fastapi import FastAPI, File, HTTPException, Query, UploadFile
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from . import analytics, categorize, config, db, gemini
from .parser import NotAGPayStatement, parse_pdf

logging.basicConfig(level=logging.INFO)
app = FastAPI(title="khaata", version="2.0")


@app.middleware("http")
async def no_stale_cache(request, call_next):
    # The UI is several separate .jsx files; if the browser caches some and not others after an update,
    # old and new code mix and buttons silently stop working. Make it revalidate every time (304s keep it fast).
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-cache"
    return response
MAX_PDF_BYTES = 25 * 1024 * 1024


def _income(con) -> float:
    try:
        return float(db.get_settings(con).get("income") or 0)
    except ValueError:
        return 0.0


def _missing_names(con) -> list[str]:
    return [r["merchant"] for r in con.execute(
        "SELECT DISTINCT t.merchant FROM transactions t LEFT JOIN merchant_categories m ON m.merchant=t.merchant "
        "WHERE m.merchant IS NULL AND t.kind != 'self'")]


def _categorize_missing(con) -> dict:
    names = _missing_names(con)
    new, report = categorize.categorize(names, db.category_cache(con))
    con.executemany("INSERT OR REPLACE INTO merchant_categories(merchant, category, source) VALUES(?,?,?)",
                    [(n, c, s) for n, (c, s) in new.items()])
    return report


@app.get("/api/health")
def health():
    return {"ok": True, "ai": gemini.status()}


@app.post("/api/upload")
async def upload(files: list[UploadFile] = File(...), categorize_now: bool = Query(True, alias="categorize")):
    """categorize=false stores the transactions and returns at once, so the UI can show progress and then call
    POST /api/categorize as a separate step."""
    reports = []
    with db.connect() as con:
        for f in files:
            data = await f.read()
            rep = {"file": f.filename}
            if not data[:5] == b"%PDF-":
                reports.append({**rep, "error": "Not a PDF file."}); continue
            if len(data) > MAX_PDF_BYTES:
                reports.append({**rep, "error": "PDF is larger than 25 MB."}); continue
            try:
                res = parse_pdf(data)
            except NotAGPayStatement as e:
                reports.append({**rep, "error": f"{e} Only Google Pay statement PDFs are supported right now."}); continue
            except Exception as e:  # corrupt / encrypted PDF
                reports.append({**rep, "error": f"Could not read this PDF ({type(e).__name__})."}); continue
            before = con.total_changes
            con.executemany(
                "INSERT OR IGNORE INTO transactions(key,date,time,kind,name,merchant,amount,upi_id,account,source_file) "
                "VALUES(?,?,?,?,?,?,?,?,?,?)",
                [(t.key, t.date, t.time, t.kind, t.name, categorize.canonical(t.name), t.amount, t.upi_id, t.account,
                  f.filename) for t in res.transactions])
            added = con.total_changes - before
            con.execute("INSERT INTO uploads(file,period_start,period_end,parsed,added,duplicates) VALUES(?,?,?,?,?,?)",
                        (f.filename, res.period_start, res.period_end, len(res.transactions), added,
                         len(res.transactions) - added))
            reports.append({**rep, **res.summary(), "added": added, "duplicates": len(res.transactions) - added})
        cat_report = _categorize_missing(con) if categorize_now else None
        pending = len(_missing_names(con))
        total = con.execute("SELECT COUNT(*) FROM transactions").fetchone()[0]
    if not any("error" not in r for r in reports):
        raise HTTPException(422, {"files": reports})
    return {"files": reports, "categorization": cat_report, "names_to_categorize": pending,
            "total_transactions": total}


@app.post("/api/categorize")
def categorize_pending():
    """Categorise payees that don't have a category yet (rules first, then Gemini, then offline fallback)."""
    with db.connect() as con:
        report = _categorize_missing(con)
    return {"categorization": report}


@app.get("/api/dashboard")
def dashboard(month: str | None = Query(None, pattern=r"^\d{4}-\d{2}$")):
    with db.connect() as con:
        txns, periods, income = db.all_transactions(con), db.coverage(con), _income(con)
        settings = db.get_settings(con)
    out = analytics.dashboard(txns, periods, month, income, today=date.today())
    out["settings"] = {"name": settings.get("name", ""), "income": income}
    with db.connect() as con:
        out["names_to_categorize"] = len(_missing_names(con))
    out["ai"] = gemini.status()
    return out


@app.get("/api/transactions")
def transactions(month: str | None = Query(None, pattern=r"^\d{4}-\d{2}$"), category: str | None = None):
    with db.connect() as con:
        rows = db.all_transactions(con)
    out = []
    for t in rows:
        if month and not t["date"].startswith(month):
            continue
        cls = analytics.classify(t)
        cat = "self" if cls == "self" else (categorize.REFUND if cls == "refund" else t["category"])
        if category and category != cat:
            continue
        out.append({**t, "category": cat, "flow": cls})
    return {"transactions": out, "count": len(out)}


class CategoryIn(BaseModel):
    category: str


@app.put("/api/merchants/{merchant}/category")
def set_category(merchant: str, body: CategoryIn):
    if body.category not in categorize.SPEND_CATEGORIES + [categorize.PERSON]:
        raise HTTPException(400, "unknown category")
    with db.connect() as con:
        if not con.execute("SELECT 1 FROM transactions WHERE merchant=?", (merchant,)).fetchone():
            raise HTTPException(404, "merchant not found")
        con.execute("INSERT OR REPLACE INTO merchant_categories(merchant,category,source) VALUES(?,?,'user')",
                    (merchant, body.category))
    return {"merchant": merchant, "category": body.category}


class SettingsIn(BaseModel):
    name: str | None = Field(None, max_length=60)
    income: float | None = Field(None, ge=0, le=1e9)


@app.get("/api/settings")
def get_settings():
    with db.connect() as con:
        s = db.get_settings(con)
        return {"name": s.get("name", ""), "income": _income(con)}


@app.put("/api/settings")
def put_settings(body: SettingsIn):
    with db.connect() as con:
        if body.name is not None:
            db.set_setting(con, "name", body.name.strip())
        if body.income is not None:
            db.set_setting(con, "income", body.income)
    return get_settings()


@app.delete("/api/data")
def clear_data():
    with db.connect() as con:
        for t in ("transactions", "uploads", "merchant_categories", "settings"):
            con.execute(f"DELETE FROM {t}")
    return {"cleared": True}


NOTES_SCHEMA = {"type": "ARRAY", "items": {"type": "OBJECT", "required": ["title", "body"], "properties": {
    "title": {"type": "STRING"}, "body": {"type": "STRING"}}}}


@app.post("/api/insights/ai")
def ai_insights(month: str | None = Query(None, pattern=r"^\d{4}-\d{2}$")):
    """Gemini writes 3 short notes from AGGREGATES only (no people's names, no transaction list)."""
    if not gemini.enabled():
        raise HTTPException(503, "AI is off: set GEMINI_API_KEY in backend/.env")
    d = dashboard(month)
    if d.get("empty"):
        raise HTTPException(404, "no data")
    facts = {
        "month": d["month"]["label"], "partial_month": d["month"]["partial"],
        "days_covered": d["month"]["covered_days"], "spent": d["spent"],
        "spent_by_category": {categorize.LABELS.get(k, k): v for k, v in d["spend_by_cat"].items()},
        "previous_month_same_days": d["prev"] and {"label": d["compare_label"], "spent": d["prev"]["spent_same_days"]},
        "sent_to_people": d["sent_to_people"], "received_from_people": d["received_from_people"],
        "top_merchants": [{"name": m["name"], "spent": m["spend"], "payments": m["count"]} for m in d["top_merchants"][:8]],
        "subscriptions_per_month": d["recurring_monthly"], "monthly_income": d["income"] or None,
        "daily_average": d["daily_avg"], "no_spend_days": d["no_spend_days"],
    }
    prompt = ("You are khaata, a warm, practical money diary for an Indian user. From these facts write exactly 3 "
              "short notes (title ≤ 8 words, body ≤ 35 words). Use ₹ with Indian digit grouping (₹1,64,723) rounded "
              "to whole rupees — never show paise. Be specific "
              "with numbers, never invent data, no judgement, one actionable idea overall. Money sent to people is "
              f"not spending.\n\nFacts (JSON):\n{facts}")
    try:
        notes = gemini.generate_json(prompt, NOTES_SCHEMA, max_output_tokens=4000, temperature=0.4)
    except gemini.GeminiUnavailable as e:
        raise HTTPException(503, f"Gemini unavailable: {e}")
    return {"notes": notes[:3], "model": gemini.status()["last_model_used"]}


# Serve ONLY the frontend folder (never the backend dir, which holds .env and the database).
app.mount("/", StaticFiles(directory=config.PROJECT_DIR / "frontend", html=True), name="frontend")
