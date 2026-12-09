"""All dashboard numbers. Pure functions over transaction dicts so they are easy to test.

Definitions (shown to the user in the UI copy):
  Spent           = payments to shops/services (debits whose payee is not a person)
  Sent to people  = payments to individuals (category "transfer")
  From people     = money received from individuals
  Refunds         = money received from businesses
  Self transfers  = moves between your own accounts -> ignored everywhere
  Person balance  = sent − received  (positive: "you sent ₹X more")
"""
from __future__ import annotations

import calendar
from collections import defaultdict
from datetime import date, timedelta
from statistics import median

from .categorize import PERSON, LABELS

MONTH_LABEL = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()


def _d(s: str) -> date:
    return date.fromisoformat(s)


def _r(x: float) -> float:
    return round(x, 2)


def inr(x: float) -> str:
    """₹1,64,723 — Indian digit grouping, whole rupees."""
    n = abs(round(x))
    s = str(n)
    if len(s) > 3:
        head, tail = s[:-3], s[-3:]
        groups = []
        while len(head) > 2:
            groups.insert(0, head[-2:])
            head = head[:-2]
        s = ",".join(([head] if head else []) + groups) + "," + tail
    return ("-" if x < 0 else "") + "₹" + s


def classify(t: dict) -> str:
    """spend | to_person | from_person | refund | self"""
    if t["kind"] == "self":
        return "self"
    person = t["category"] == PERSON
    if t["kind"] == "debit":
        return "to_person" if person else "spend"
    return "from_person" if person else "refund"


def month_label(key: str) -> str:
    y, m = key.split("-")
    return f"{MONTH_LABEL[int(m) - 1]} {y}"


def covered_dates(txns: list[dict], periods: list[tuple[str, str]]) -> set[date]:
    """Days we actually have statement data for (from statement periods, else first..last txn)."""
    days: set[date] = set()
    spans = [(_d(a), _d(b)) for a, b in periods if a and b]
    if not spans and txns:
        ds = [_d(t["date"]) for t in txns]
        spans = [(min(ds), max(ds))]
    for a, b in spans:
        d = a
        while d <= b:
            days.add(d)
            d += timedelta(days=1)
    return days


def _month_meta(key: str, covered: set[date]) -> dict:
    y, m = map(int, key.split("-"))
    n = calendar.monthrange(y, m)[1]
    flags = [date(y, m, i + 1) in covered for i in range(n)]
    return {"key": key, "label": month_label(key), "days_in_month": n,
            "first_weekday": date(y, m, 1).weekday(),  # Mon=0
            "covered": flags, "covered_days": sum(flags), "partial": sum(flags) < n,
            "first_covered_day": flags.index(True) + 1 if any(flags) else None,
            "last_covered_day": n - flags[::-1].index(True) if any(flags) else None}


def _sum(txns, cls, day_range=None):
    tot = 0.0
    for t in txns:
        if classify(t) != cls:
            continue
        if day_range and not (day_range[0] <= int(t["date"][8:10]) <= day_range[1]):
            continue
        tot += t["amount"]
    return _r(tot)


def _by_cat(txns, day_range=None) -> dict:
    out: dict[str, float] = defaultdict(float)
    for t in txns:
        if classify(t) == "spend" and (not day_range or day_range[0] <= int(t["date"][8:10]) <= day_range[1]):
            out[t["category"]] += t["amount"]
    return {k: _r(v) for k, v in sorted(out.items(), key=lambda kv: -kv[1])}


def merchants(txns: list[dict]) -> list[dict]:
    agg: dict[str, dict] = {}
    for t in txns:
        if classify(t) != "spend":
            continue
        a = agg.setdefault(t["merchant"], {"name": t["merchant"], "spend": 0.0, "count": 0, "cat": t["category"]})
        a["spend"] += t["amount"]
        a["count"] += 1
    return sorted(({**a, "spend": _r(a["spend"])} for a in agg.values()), key=lambda a: -a["spend"])


SUBSCRIPTION_CATS = {"fun", "bills", "rent"}


def recurring(all_txns: list[dict], today: date | None = None, data_end: date | None = None) -> list[dict]:
    """Same merchant + same amount on a regular cadence.
    Two hits only count for subscription-like categories (two ₹295 Blinkit orders a month apart is chance);
    anything else needs 3+. Series whose next charge should already have appeared in the data are dropped
    as 'stopped'."""
    groups: dict[tuple[str, int], list[dict]] = defaultdict(list)
    for t in all_txns:
        if classify(t) == "spend":
            groups[(t["merchant"], round(t["amount"]))].append(t)
    out = []
    for (name, amt), ts in groups.items():
        ds = sorted({_d(t["date"]) for t in ts})
        if len(ds) < 2 or (len(ds) == 2 and ts[0]["category"] not in SUBSCRIPTION_CATS):
            continue
        gaps = [(b - a).days for a, b in zip(ds, ds[1:])]
        if all(20 <= g <= 45 for g in gaps):
            cadence, every, per_month = "monthly", 30, 1.0
        elif all(5 <= g <= 9 for g in gaps) and len(ds) >= 3:
            cadence, every, per_month = "weekly", 7, 52 / 12
        elif all(80 <= g <= 100 for g in gaps):
            cadence, every, per_month = "quarterly", 91, 1 / 3
        else:
            continue
        nxt = ds[-1] + timedelta(days=round(median(gaps)) if cadence == "monthly" else every)
        if data_end and nxt + timedelta(days=5) < data_end:
            continue  # should have shown up again within the statements we have -> stopped
        out.append({"name": name, "amount": amt, "cadence": cadence, "monthly": _r(amt * per_month),
                    "cat": ts[0]["category"], "count": len(ds), "first": ds[0].isoformat(),
                    "last": ds[-1].isoformat(), "next": nxt.isoformat(),
                    "overdue": bool(today and nxt < today)})
    return sorted(out, key=lambda r: -r["monthly"])


def people_ledger(all_txns: list[dict]) -> list[dict]:
    people: dict[str, dict] = {}
    for t in all_txns:
        c = classify(t)
        if c not in ("to_person", "from_person"):
            continue
        p = people.setdefault(t["merchant"], {"name": t["merchant"], "sent": 0.0, "received": 0.0, "txns": []})
        p["sent" if c == "to_person" else "received"] += t["amount"]
        p["txns"].append({k: t[k] for k in ("date", "time", "kind", "amount", "account", "upi_id")})
    out = []
    for p in people.values():
        net = _r(p["sent"] - p["received"])
        out.append({**p, "sent": _r(p["sent"]), "received": _r(p["received"]), "net": net,
                    "count": len(p["txns"]), "last_date": max(t["date"] for t in p["txns"])})
    return sorted(out, key=lambda p: -abs(p["net"]))


def insights(m: dict) -> list[dict]:
    out = []
    month, prev = m["month"], m["prev"]
    cmp = m["compare_label"]
    if m["spend_by_cat"]:
        cat, val = next(iter(m["spend_by_cat"].items()))
        name = LABELS.get(cat, cat)
        pv = (prev or {}).get("spend_by_cat_same_days", {}).get(cat, 0)
        share = round(100 * val / m["spent"]) if m["spent"] else 0
        body = f"{inr(val)} on {name} — {share}% of your spending."
        if pv:
            d = val - pv
            body += f" That's {'up' if d > 0 else 'down'} {inr(abs(d))} {cmp}."
        out.append({"icon": "sparkle", "title": f"{name} is your biggest spend.", "body": body, "cat": cat})
    if m["top_merchants"]:
        t = m["top_merchants"][0]
        share = round(100 * t["spend"] / m["spent"]) if m["spent"] else 0
        out.append({"icon": "flag", "title": f"{t['name']} got the most money from you.",
                    "body": f"{t['count']} payment{'s' if t['count'] != 1 else ''}, {inr(t['spend'])} — {share}% of what you spent."})
    if m["sent_to_people"]:
        out.append({"icon": "eye", "title": f"{inr(m['sent_to_people'])} went to people.",
                    "body": f"Not counted as spending. You received {inr(m['received_from_people'])} from people this month."})
    if month["partial"]:
        out.append({"icon": "eye", "title": f"{month['label']} is only partly covered.",
                    "body": f"Your statements cover {month['covered_days']} of {month['days_in_month']} days, "
                            f"so totals are 'so far' and comparisons use the same days {cmp.replace('vs ', 'of ')}."})
    return out


def dashboard(all_txns: list[dict], periods: list[tuple[str, str]], month: str | None = None,
              income: float = 0, today: date | None = None) -> dict:
    months = sorted({t["date"][:7] for t in all_txns if t["kind"] != "self"})
    if not months:
        return {"empty": True, "months": []}
    month = month if month in months else months[-1]
    covered = covered_dates(all_txns, periods)
    meta = _month_meta(month, covered)
    cur = [t for t in all_txns if t["date"].startswith(month)]

    i = months.index(month)
    prev_key = months[i - 1] if i > 0 else None
    prev = None
    compare_label = ""
    if prev_key:
        prev_txns = [t for t in all_txns if t["date"].startswith(prev_key)]
        # fair comparison for a partial month: same day-of-month window in the previous month
        rng = (meta["first_covered_day"], meta["last_covered_day"]) if meta["partial"] else None
        compare_label = (f"vs {MONTH_LABEL[int(prev_key[5:]) - 1]} {rng[0]}–{rng[1]}" if rng
                         else f"vs {month_label(prev_key)}")
        prev = {"key": prev_key, "label": month_label(prev_key),
                "spent": _sum(prev_txns, "spend"), "spent_same_days": _sum(prev_txns, "spend", rng),
                "sent_to_people": _sum(prev_txns, "to_person"),
                "sent_to_people_same_days": _sum(prev_txns, "to_person", rng),
                "spend_by_cat": _by_cat(prev_txns), "spend_by_cat_same_days": _by_cat(prev_txns, rng)}

    daily = [0.0] * meta["days_in_month"]
    for t in cur:
        if classify(t) == "spend":
            daily[int(t["date"][8:10]) - 1] += t["amount"]
    daily = [_r(x) for x in daily]

    spent = _sum(cur, "spend")
    to_people = _sum(cur, "to_person")
    left = _r(income - spent - to_people) if income else None

    history = []
    for k in months:
        mt = [t for t in all_txns if t["date"].startswith(k)]
        mm = _month_meta(k, covered)
        history.append({"key": k, "m": MONTH_LABEL[int(k[5:]) - 1], "label": mm["label"], "partial": mm["partial"],
                        "spend": _sum(mt, "spend"), "people": _sum(mt, "to_person"),
                        "received": _r(_sum(mt, "from_person") + _sum(mt, "refund")),
                        "by_cat": _by_cat(mt), "current": k == month})

    rec = recurring(all_txns, today, data_end=max(covered) if covered else None)
    m = {
        "empty": False, "months": [{"key": k, "label": month_label(k)} for k in months],
        "month": meta, "prev": prev, "compare_label": compare_label,
        "spent": spent, "spend_by_cat": _by_cat(cur),
        "sent_to_people": to_people, "received_from_people": _sum(cur, "from_person"),
        "refunds": _sum(cur, "refund"),
        "payments_count": sum(classify(t) == "spend" for t in cur),
        "transactions_count": sum(classify(t) != "self" for t in cur),
        "daily": daily,
        "daily_avg": _r(spent / meta["covered_days"]) if meta["covered_days"] else 0,
        "no_spend_days": sum(1 for v, c in zip(daily, meta["covered"]) if c and v == 0),
        "biggest_day": max(range(len(daily)), key=lambda d: daily[d]) + 1 if any(daily) else None,
        "income": income or 0, "left": left,
        "left_rate": _r(left / income) if income else None,
        "history": history,
        "top_merchants": merchants(cur),
        "recurring": rec, "recurring_monthly": _r(sum(r["monthly"] for r in rec)),
        "people": people_ledger(all_txns),
    }
    m["insights"] = insights(m)
    return m
