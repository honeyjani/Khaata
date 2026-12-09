# khaata — your money diary

Turns Google Pay statement PDFs into a spending dashboard.

**Where data lives:** in each visitor's own browser (localStorage). The server is stateless: it reads uploaded PDFs and
computes the dashboard from the data the browser sends with each request, and stores nothing. So every person who opens
the site sees only their own statements. Use **Settings → Export backup** to keep a copy (clearing browser data deletes
it), and **Restore from a backup** / **Import backup** to load it on another browser or device.

If a Gemini key is set, only payee names (for categorising) and monthly totals (for the optional "Ask AI" notes) are
sent to Gemini.

```
frontend/   React UI (no build step); api.js keeps the data in the browser
backend/    FastAPI (stateless) + pdfplumber + Gemini
  app/parser.py      GPay PDF → transactions (exact to the paisa, checked against the statement header)
  app/categorize.py  brand aliases + rules → Gemini for unknown names → offline fallback
  app/analytics.py   every number the dashboard shows
  app/main.py        API (+ serves frontend/ when run locally)
api/index.py  Vercel serverless entry for the same FastAPI app
vercel.json   Vercel config: static frontend/ + /api/* → api/index.py
```

## Run

```bash
cd backend
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
cp .env.example .env          # optional: GEMINI_API_KEY, KHAATA_PASSWORD
.venv/bin/uvicorn app.main:app --port 8765
```

Open http://localhost:8765 and upload one or more statements (GPay → Settings → Transaction history → Get statement).
Uploading overlapping statements is safe: transactions are de-duplicated by UPI transaction ID.

## Deploy on Vercel

Import the GitHub repo in Vercel (no build settings needed; `vercel.json` has them). In **Project → Settings →
Environment Variables** add:

| Variable | Purpose |
|---|---|
| `GEMINI_API_KEY` | Optional. AI categorising and notes. Without it, rules + an offline fallback are used. |
| `KHAATA_PASSWORD` | Shared access password. Anyone opening the site must enter it before the API answers. Leave unset only for local use. |

Redeploy after changing variables. Each PDF is uploaded in its own request (Vercel limits a request to ~4.5 MB).

## Tests

`cd backend && .venv/bin/pytest` (the API tests use sample PDFs from `KHAATA_SAMPLE_DIR`, default `~/Downloads`).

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
