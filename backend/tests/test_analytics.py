from datetime import date

from app import analytics


def T(d, kind, merchant, amount, cat):
    return {"date": d, "time": "", "kind": kind, "name": merchant, "merchant": merchant, "amount": amount,
            "category": cat, "account": "", "upi_id": ""}


TX = [
    T("2026-10-03", "debit", "Zomato", 300, "food"),
    T("2026-10-16", "debit", "Google Play", 120, "fun"),
    T("2026-10-20", "debit", "Asha", 1000, "transfer"),
    T("2026-11-02", "debit", "Zomato", 500, "food"),
    T("2026-11-05", "debit", "Blinkit", 200, "groceries"),
    T("2026-11-16", "debit", "Google Play", 120, "fun"),
    T("2026-11-10", "debit", "Asha", 500, "transfer"),
    T("2026-11-11", "credit", "Asha", 2000, "transfer"),
    T("2026-11-12", "credit", "Razorpay", 50, "other"),
    T("2026-11-13", "self", "Kotak Mahindra Bank 0001", 9999, "other"),
]
FULL = [("2026-10-01", "2026-11-30")]


def test_spending_excludes_people_and_self_transfers():
    d = analytics.dashboard(TX, FULL, "2026-11", income=10000)
    assert d["spent"] == 820                     # 500 + 200 + 120, no transfers, no self
    assert d["sent_to_people"] == 500
    assert d["received_from_people"] == 2000 and d["refunds"] == 50
    assert d["spend_by_cat"] == {"food": 500, "groceries": 200, "fun": 120}
    assert d["left"] == 10000 - 820 - 500


def test_people_balance_is_sent_minus_received():
    asha = next(p for p in analytics.dashboard(TX, FULL)["people"] if p["name"] == "Asha")
    assert (asha["sent"], asha["received"], asha["net"]) == (1500, 2000, -500)  # "Asha sent ₹500 more"


def test_calendar_and_coverage():
    d = analytics.dashboard(TX, FULL, "2026-11")
    m = d["month"]
    assert m["days_in_month"] == 30 and m["first_weekday"] == 6   # 1 Nov 2026 is a Sunday
    assert m["partial"] is False
    assert len(d["daily"]) == 30 and d["daily"][1] == 500
    assert d["daily_avg"] == round(820 / 30, 2)


def test_partial_month_compares_same_days():
    d = analytics.dashboard(TX, [("2026-10-01", "2026-11-10")], "2026-11")
    assert d["month"]["partial"] and d["month"]["covered_days"] == 10
    assert d["compare_label"] == "vs Oct 1–10"
    assert d["prev"]["spent_same_days"] == 300       # only Oct 1–10 counted
    assert d["daily_avg"] == round(820 / 10, 2)


def test_recurring_groups_by_amount_and_normalises_to_monthly():
    rec = analytics.recurring(TX, today=date(2026, 12, 9))
    assert [(r["name"], r["amount"], r["cadence"]) for r in rec] == [("Google Play", 120, "monthly")]
    assert rec[0]["next"] == "2026-12-17" and rec[0]["overdue"] is False


def test_recurring_ignores_chance_repeats_and_stopped_series():
    tx = TX + [T("2026-10-01", "debit", "Blinkit", 295, "groceries"), T("2026-11-01", "debit", "Blinkit", 295, "groceries"),
               T("2026-09-22", "debit", "Google Play", 130, "fun"), T("2026-10-22", "debit", "Google Play", 130, "fun")]
    rec = analytics.recurring(tx, data_end=date(2026, 11, 30))
    assert [(r["name"], r["amount"]) for r in rec] == [("Google Play", 120)]


def test_inr_format():
    assert analytics.inr(164722.74) == "₹1,64,723" and analytics.inr(999) == "₹999" and analytics.inr(-12345678) == "-₹1,23,45,678"


def test_single_month_does_not_crash():
    d = analytics.dashboard(TX[3:6], [], "2026-11")
    assert d["prev"] is None and len(d["history"]) == 1
