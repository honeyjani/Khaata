# khaata — your money diary

Turns Google Pay statement PDFs into a spending dashboard. Everything runs on your own computer: statements and the
database stay in `backend/data/`. If you add a Gemini key, only payee names (for categorising) and monthly totals (for the
optional "Ask AI" notes) are sent to Gemini.

```
frontend/   React UI (no build step; served by the backend)
backend/    FastAPI + SQLite + pdfplumber + Gemini
  app/parser.py      GPay PDF → transactions (exact to the paisa, checked against the statement header)
  app/categorize.py  brand aliases + rules → Gemini for unknown names → offline fallback
  app/analytics.py   every number the dashboard shows
  app/main.py        API + serves frontend/
legacy/     old in-browser parser (reference only, not loaded)
```

## Run

```bash
cd backend
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
cp .env.example .env          # optional: put your GEMINI_API_KEY in it
.venv/bin/uvicorn app.main:app --port 8765
```

Open http://localhost:8765 and upload one or more statements (GPay → Settings → Transaction history → Get statement).
Uploading overlapping statements is safe: transactions are de-duplicated by UPI transaction ID.

Tests: `cd backend && .venv/bin/pytest` (the API tests use sample PDFs from `KHAATA_SAMPLE_DIR`, default `~/Downloads`).

## What the numbers mean

| Term | Meaning |
|---|---|
| **Spent** | Payments to shops, bills, apps and services. |
| **Sent to people** | Payments to individuals. Shown separately and never counted as spending. |
| **Received from people** | Money individuals sent you. |
| **Refunds** | Money that came back from a business. |
| **Between my accounts** | Self transfers. Ignored everywhere. |
| **Left from income** | Income you enter − spent − sent to people. GPay statements don't include salary. |
| **People: "You sent ₹X more"** | Across all uploaded statements, sent − received for that person. A statement can't tell a loan from a gift, so khaata doesn't say who "owes". |
| **vs last month** | Compared over the same days of the previous month when the current month is only partly covered. |

A wrong category can be fixed on the Merchants page (or on a category page). The fix applies to every month. A payee can
also be moved between "person" and a spending category.
