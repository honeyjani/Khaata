"""Google Pay statement PDF parser.

GPay statements render every transaction as a 3-row block:

    01 Sep, 2026   Paid to Rahul Sharma              ₹4,500
    06:35 PM       UPI Transaction ID: 624418733925
                   Paid by Kotak Mahindra Bank 0001

The first page header also prints the statement period and the Sent / Received totals,
which we use to verify the parse (self transfers are excluded from those totals by GPay).
"""
from __future__ import annotations

import io
import re
from dataclasses import dataclass, field, asdict

import pdfplumber

MONTHS = {m: i for i, m in enumerate("Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(), 1)}
FULL_MONTHS = {m: i for i, m in enumerate(
    "January February March April May June July August September October November December".split(), 1)}

AMOUNT = r"₹\s?([\d,]+(?:\.\d+)?)"
ROW_START = re.compile(r"^(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec),? (\d{4})\s+(.*)$")
DESC = re.compile(r"^(Paid to|Received from|Self transfer to)\s+(.+?)\s+" + AMOUNT + r"$")
DESC_NO_AMT = re.compile(r"^(Paid to|Received from|Self transfer to)\s+(.+)$")
TIME = re.compile(r"(\d{1,2}:\d{2}\s?[AP]M)")
UPI_ID = re.compile(r"UPI Transaction ID:\s*(\d+)")
ACCOUNT = re.compile(r"^(?:\d{1,2}:\d{2}\s?[AP]M\s+)?(Paid by|Paid to)\s+(.+)$")
PERIOD = re.compile(r"(\d{1,2}) (\w+) (\d{4}) - (\d{1,2}) (\w+) (\d{4})")
HEADER_TOTALS = re.compile(r"-\s*\d{1,2} \w+ \d{4}\s+" + AMOUNT + r"\s+" + AMOUNT)


class NotAGPayStatement(ValueError):
    pass


@dataclass
class Txn:
    date: str            # YYYY-MM-DD
    time: str            # "06:35 PM"
    kind: str            # debit | credit | self
    name: str            # counterparty as printed
    amount: float
    upi_id: str = ""
    account: str = ""    # your bank account used ("Kotak Mahindra Bank 0001")

    @property
    def key(self) -> str:
        """Stable identity used to de-duplicate overlapping statements."""
        return self.upi_id or f"{self.date}|{self.time}|{self.kind}|{self.name}|{self.amount:.2f}"


@dataclass
class ParseResult:
    transactions: list[Txn]
    period_start: str | None = None
    period_end: str | None = None
    header_sent: float | None = None
    header_received: float | None = None
    pages: int = 0
    warnings: list[str] = field(default_factory=list)

    @property
    def sent(self) -> float:
        return round(sum(t.amount for t in self.transactions if t.kind == "debit"), 2)

    @property
    def received(self) -> float:
        return round(sum(t.amount for t in self.transactions if t.kind == "credit"), 2)

    def summary(self) -> dict:
        return {
            "pages": self.pages, "period_start": self.period_start, "period_end": self.period_end,
            "transactions": len(self.transactions),
            "debits": sum(t.kind == "debit" for t in self.transactions),
            "credits": sum(t.kind == "credit" for t in self.transactions),
            "self_transfers": sum(t.kind == "self" for t in self.transactions),
            "sent": self.sent, "received": self.received,
            "header_sent": self.header_sent, "header_received": self.header_received,
            "warnings": self.warnings,
        }


def _num(s: str) -> float:
    return float(s.replace(",", ""))


def _iso(day: str, month: int, year: str) -> str:
    return f"{year}-{month:02d}-{int(day):02d}"


def extract_lines(pdf_bytes: bytes) -> tuple[list[str], int]:
    lines: list[str] = []
    with pdfplumber.open(io.BytesIO(pdf_bytes)) as pdf:
        for page in pdf.pages:
            # x_tolerance=1: GPay PDFs are tightly kerned; the default (3) glues words together.
            text = page.extract_text(x_tolerance=1) or ""
            lines += [ln.strip() for ln in text.split("\n") if ln.strip()]
        return lines, len(pdf.pages)


def _parse_block(date: str, first: str, rest: list[str]) -> Txn | None:
    m = DESC.match(first)
    if m:
        kind_txt, name, amt = m.group(1), m.group(2), _num(m.group(3))
    else:
        m2 = DESC_NO_AMT.match(first)
        if not m2:
            return None
        kind_txt, name = m2.group(1), m2.group(2)
        amt_m = next((re.search(AMOUNT + r"$", ln) for ln in rest if re.search(AMOUNT + r"$", ln)), None)
        if not amt_m:
            return None
        amt = _num(amt_m.group(1))
    kind = {"Paid to": "debit", "Received from": "credit", "Self transfer to": "self"}[kind_txt]
    blob = " ".join(rest)
    t = TIME.search(blob)
    u = UPI_ID.search(blob)
    account = ""
    for ln in rest:
        a = ACCOUNT.match(ln)
        if a:
            account = a.group(2).strip()
            break
    return Txn(date=date, time=t.group(1) if t else "", kind=kind, name=re.sub(r"\s+", " ", name).strip(),
               amount=amt, upi_id=u.group(1) if u else "", account=account)


def parse_lines(lines: list[str], pages: int = 0) -> ParseResult:
    res = ParseResult(transactions=[], pages=pages)
    head = " ".join(lines[:12])
    if (p := PERIOD.search(head)) and p.group(2) in FULL_MONTHS and p.group(5) in FULL_MONTHS:
        res.period_start = _iso(p.group(1), FULL_MONTHS[p.group(2)], p.group(3))
        res.period_end = _iso(p.group(4), FULL_MONTHS[p.group(5)], p.group(6))
    if h := HEADER_TOTALS.search(head):
        res.header_sent, res.header_received = _num(h.group(1)), _num(h.group(2))

    blocks: list[tuple[str, str, list[str]]] = []
    for ln in lines:
        m = ROW_START.match(ln)
        if m and DESC_NO_AMT.match(m.group(4)):
            blocks.append((_iso(m.group(1), MONTHS[m.group(2)], m.group(3)), m.group(4), []))
        elif blocks:
            blocks[-1][2].append(ln)

    for date, first, rest in blocks:
        t = _parse_block(date, first, rest)
        if t:
            res.transactions.append(t)
        else:
            res.warnings.append(f"Could not read row on {date}: {first[:60]}")

    if not res.transactions:
        raise NotAGPayStatement("No Google Pay transactions found in this PDF.")

    # The header totals cover the whole statement; a trimmed/partial PDF legitimately won't match.
    if res.header_sent is not None and abs(res.sent - res.header_sent) > 0.5:
        res.warnings.append(
            f"Parsed payments total ₹{res.sent:,.2f} but the statement header says ₹{res.header_sent:,.2f} "
            "(expected if this PDF is only part of a statement).")
    if res.header_received is not None and abs(res.received - res.header_received) > 0.5:
        res.warnings.append(
            f"Parsed money received ₹{res.received:,.2f} but the statement header says ₹{res.header_received:,.2f}.")
    return res


def parse_pdf(pdf_bytes: bytes) -> ParseResult:
    lines, pages = extract_lines(pdf_bytes)
    return parse_lines(lines, pages)


def txn_dict(t: Txn) -> dict:
    return {**asdict(t), "key": t.key}
