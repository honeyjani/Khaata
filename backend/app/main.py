"""khaata API + static frontend.

Stateless: the server stores nothing. Each visitor's transactions, categories and settings live in their own
browser (localStorage) and are sent with each request; the server only parses PDFs, categorises names and
does the arithmetic. That keeps several users' data apart and lets it run on serverless hosting (Vercel).

Local run:  cd backend && .venv/bin/uvicorn app.main:app --reload
Access:     if KHAATA_PASSWORD is set, every /api call except /api/health needs header X-Khaata-Key.
"""
from __future__ import annotations

import hmac
import logging
from datetime import date, datetime

from fastapi import FastAPI, File, HTTPException, Query, Request, UploadFile
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from . import analytics, categorize, config, gemini
from .parser import NotAGPayStatement, parse_pdf

logging.basicConfig(level=logging.INFO)
app = FastAPI(title="khaata", version="3.0")

MAX_PDF_BYTES = 4 * 1024 * 1024        # a GPay statement is ~100 KB; Vercel caps request bodies at 4.5 MB
MAX_FILES = 6
MAX_TXNS = 20000
CATS = set(categorize.SPEND_CATEGORIES + [categorize.PERSON])


@app.middleware("http")
async def guard(request: Request, call_next):
    path = request.url.path
    if config.ACCESS_PASSWORD and path.startswith("/api/") and path != "/api/health":
        given = request.headers.get("x-khaata-key", "")
        if not hmac.compare_digest(given.encode(), config.ACCESS_PASSWORD.encode()):
            return JSONResponse({"detail": "Wrong or missing access password."}, status_code=401)
    response = await call_next(request)
    # The UI is several separate .jsx files; if the browser caches some and not others after an update,
    # old and new code mix and buttons silently stop working. Make it revalidate every time (304s keep it fast).
    response.headers["Cache-Control"] = "no-cache"
    return response


# ---------- request models (the browser's data) ----------

class Txn(BaseModel):
    key: str = Field(max_length=80)
    date: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    time: str = Field("", max_length=12)
    kind: str = Field(pattern=r"^(debit|credit|self)$")
    name: str = Field(max_length=200)
    merchant: str = Field(max_length=200)
    amount: float = Field(ge=0, le=1e10)
    upi_id: str = Field("", max_length=40)
    account: str = Field("", max_length=120)
    source_file: str = Field("", max_length=200)


class Period(BaseModel):
    start: str | None = None
    end: str | None = None


class Data(BaseModel):
    transactions: list[Txn] = Field(default_factory=list, max_length=MAX_TXNS)
    categories: dict[str, str] = Field(default_factory=dict)     # merchant -> category
    periods: list[Period] = Field(default_factory=list, max_length=500)
    income: float = Field(0, ge=0, le=1e10)


def _time_key(t: str) -> str:
    try:
        return datetime.strptime(t, "%I:%M %p").strftime("%H:%M")
    except ValueError:
        return t or ""


def _rows(d: Data) -> list[dict]:
    """Transactions joined with their category, newest first (same shape analytics expects)."""
    rows = []
    for t in d.transactions:
        cat = d.categories.get(t.merchant)
        rows.append({**t.model_dump(), "category": cat if cat in CATS else "other"})
    rows.sort(key=lambda r: (r["date"], _time_key(r["time"])), reverse=True)
    return rows


def _periods(d: Data) -> list[tuple[str, str]]:
    return [(p.start, p.end) for p in d.periods if p.start and p.end]


# ---------- endpoints ----------

@app.get("/api/health")
def health():
    return {"ok": True, "ai": gemini.status(), "password_required": bool(config.ACCESS_PASSWORD)}


@app.post("/api/parse")
async def parse(files: list[UploadFile] = File(...)):
    """Read GPay statement PDFs and return their transactions. Nothing is stored."""
    if len(files) > MAX_FILES:
        raise HTTPException(413, f"Upload at most {MAX_FILES} files at a time.")
    reports, txns = [], []
    for f in files:
        data = await f.read()
        rep = {"file": f.filename}
        if not data[:5] == b"%PDF-":
            reports.append({**rep, "error": "Not a PDF file."}); continue
        if len(data) > MAX_PDF_BYTES:
            reports.append({**rep, "error": "PDF is larger than 4 MB."}); continue
        try:
            res = parse_pdf(data)
        except NotAGPayStatement as e:
            reports.append({**rep, "error": f"{e} Only Google Pay statement PDFs are supported right now."}); continue
        except Exception as e:  # corrupt / encrypted PDF
            reports.append({**rep, "error": f"Could not read this PDF ({type(e).__name__})."}); continue
        reports.append({**rep, **res.summary()})
        txns += [{"key": t.key, "date": t.date, "time": t.time, "kind": t.kind, "name": t.name,
                  "merchant": categorize.canonical(t.name), "amount": t.amount, "upi_id": t.upi_id or "",
                  "account": t.account or "", "source_file": f.filename} for t in res.transactions]
    if not any("error" not in r for r in reports):
        raise HTTPException(422, {"files": reports})
    return {"files": reports, "transactions": txns}


class CategorizeIn(BaseModel):
    names: list[str] = Field(max_length=3000)


@app.post("/api/categorize")
def categorize_names(body: CategorizeIn):
    """Category for each payee name: rules first, then Gemini, then an offline fallback."""
    names = sorted({n[:200] for n in body.names if n})
    new, report = categorize.categorize(names, {})
    return {"categories": {n: {"category": c, "source": s} for n, (c, s) in new.items()}, "report": report}


class DashboardIn(Data):
    month: str | None = Field(None, pattern=r"^\d{4}-\d{2}$")


@app.post("/api/dashboard")
def dashboard(body: DashboardIn):
    out = analytics.dashboard(_rows(body), _periods(body), body.month, body.income, today=date.today())
    out["ai"] = gemini.status()
    return out


class TransactionsIn(Data):
    month: str | None = Field(None, pattern=r"^\d{4}-\d{2}$")
    category: str | None = None


@app.post("/api/transactions")
def transactions(body: TransactionsIn):
    out = []
    for t in _rows(body):
        if body.month and not t["date"].startswith(body.month):
            continue
        cls = analytics.classify(t)
        cat = "self" if cls == "self" else (categorize.REFUND if cls == "refund" else t["category"])
        if body.category and body.category != cat:
            continue
        out.append({**t, "category": cat, "flow": cls})
    return {"transactions": out, "count": len(out)}


NOTES_SCHEMA = {"type": "ARRAY", "items": {"type": "OBJECT", "required": ["title", "body"], "properties": {
    "title": {"type": "STRING"}, "body": {"type": "STRING"}}}}


@app.post("/api/insights/ai")
def ai_insights(body: DashboardIn):
    """Gemini writes 3 short notes from AGGREGATES only (no people's names, no transaction list)."""
    if not gemini.enabled():
        raise HTTPException(503, "AI is off: no GEMINI_API_KEY is set on the server.")
    d = dashboard(body)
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


# Local run: serve ONLY the frontend folder (never backend/, which holds .env). On Vercel the frontend is
# served as static files instead and this folder isn't bundled with the function.
_FRONTEND = config.PROJECT_DIR / "frontend"
if _FRONTEND.is_dir():
    app.mount("/", StaticFiles(directory=_FRONTEND, html=True), name="frontend")
