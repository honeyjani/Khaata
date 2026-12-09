"""SQLite persistence (single local user)."""
from __future__ import annotations

import sqlite3
from contextlib import contextmanager

from . import config

SCHEMA = """
CREATE TABLE IF NOT EXISTS transactions (
  key TEXT PRIMARY KEY, date TEXT NOT NULL, time TEXT, kind TEXT NOT NULL, name TEXT NOT NULL,
  merchant TEXT NOT NULL, amount REAL NOT NULL, upi_id TEXT, account TEXT, source_file TEXT
);
CREATE INDEX IF NOT EXISTS ix_txn_date ON transactions(date);
CREATE TABLE IF NOT EXISTS uploads (
  id INTEGER PRIMARY KEY AUTOINCREMENT, file TEXT, uploaded_at TEXT DEFAULT CURRENT_TIMESTAMP,
  period_start TEXT, period_end TEXT, parsed INTEGER, added INTEGER, duplicates INTEGER
);
CREATE TABLE IF NOT EXISTS merchant_categories (
  merchant TEXT PRIMARY KEY, category TEXT NOT NULL, source TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS settings (k TEXT PRIMARY KEY, v TEXT);
"""


@contextmanager
def connect():
    config.DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    con = sqlite3.connect(config.DB_PATH)
    con.row_factory = sqlite3.Row
    con.executescript(SCHEMA)
    try:
        yield con
        con.commit()
    finally:
        con.close()


def all_transactions(con) -> list[dict]:
    rows = con.execute(
        "SELECT t.*, COALESCE(m.category,'other') AS category, COALESCE(m.source,'') AS cat_source "
        "FROM transactions t LEFT JOIN merchant_categories m ON m.merchant = t.merchant "
        "ORDER BY t.date DESC, t.time DESC").fetchall()
    return [dict(r) for r in rows]


def category_cache(con) -> dict[str, tuple[str, str]]:
    return {r["merchant"]: (r["category"], r["source"]) for r in con.execute("SELECT * FROM merchant_categories")}


def coverage(con) -> list[tuple[str, str]]:
    return [(r["period_start"], r["period_end"]) for r in
            con.execute("SELECT period_start, period_end FROM uploads WHERE period_start IS NOT NULL")]


def get_settings(con) -> dict:
    return {r["k"]: r["v"] for r in con.execute("SELECT k, v FROM settings")}


def set_setting(con, k: str, v) -> None:
    con.execute("INSERT INTO settings(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v", (k, str(v)))
