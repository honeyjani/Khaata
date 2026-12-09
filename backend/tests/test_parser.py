"""Parser tests. Real statements are personal data and are not committed; point
KHAATA_SAMPLE_DIR at a folder holding them to run the PDF-backed tests."""
import os
from pathlib import Path

import pytest

from app.parser import parse_lines, parse_pdf, NotAGPayStatement

SAMPLES = Path(os.environ.get("KHAATA_SAMPLE_DIR", Path.home() / "Downloads"))
FULL = SAMPLES / "gpay_statement_20260901_20261130.pdf"
PART = SAMPLES / "gpay_part1_sep_oct.pdf"

SYNTHETIC = """Transaction statement
Transaction statement period Sent Received
01 September 2026 - 30 September 2026 ₹1,550.50 ₹500
Date & time Transaction details Amount
01 Sep, 2026 Paid to Rahul Sharma ₹1,000
06:35 PM UPI Transaction ID: 111
Paid by Kotak Mahindra Bank 0001
02 Sep, 2026 Received from PRIYA Mehta ₹500
05:16 PM UPI Transaction ID: 222
Paid to Bank of Baroda 0002
03 Sep, 2026 Self transfer to Kotak Mahindra Bank 0001 ₹4,000
01:34 PM UPI Transaction ID: 333
Paid by Bank of Baroda 0002
Page 1 of 2
04 Sep, 2026 Paid to WASTELAND ENTERTAINMENT PRIVATE LIMITED DISTRICT EVENT UPI ₹550.50
06:29 PM UPI Transaction ID: 444
Paid by Kotak Mahindra Bank 0001""".split("\n")


def test_synthetic_rows_kinds_and_header():
    r = parse_lines(SYNTHETIC)
    assert [t.kind for t in r.transactions] == ["debit", "credit", "self", "debit"]
    credit = r.transactions[1]
    # the "Paid to <my bank>" line under a credit must NOT become a new payee
    assert credit.name == "PRIYA Mehta" and credit.account == "Bank of Baroda 0002"
    assert r.transactions[3].amount == 550.50 and r.transactions[3].upi_id == "444"
    assert (r.period_start, r.period_end) == ("2026-09-01", "2026-09-30")
    assert r.sent == r.header_sent == 1550.50
    assert r.received == r.header_received == 500
    assert r.warnings == []


def test_rejects_non_statement():
    with pytest.raises(NotAGPayStatement):
        parse_lines(["hello", "world"])


@pytest.mark.skipif(not FULL.exists(), reason="sample statement not available")
def test_full_statement_matches_printed_totals_to_the_paisa():
    r = parse_pdf(FULL.read_bytes())
    s = r.summary()
    assert s["transactions"] == 395 and s["debits"] == 375 and s["credits"] == 15 and s["self_transfers"] == 5
    assert r.sent == r.header_sent == 411953.55
    assert r.received == r.header_received == 62782.23
    assert len({t.key for t in r.transactions}) == 395  # every row has a unique UPI id
    assert r.warnings == []


@pytest.mark.skipif(not PART.exists(), reason="sample statement not available")
def test_partial_statement_parses_and_warns_about_header():
    r = parse_pdf(PART.read_bytes())
    assert len(r.transactions) == 198
    assert any("part of a statement" in w for w in r.warnings)
