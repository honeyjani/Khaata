"""Merchant normalisation + categorisation.

Order of precedence for a payee's category:
  1. user override (stored, source="user")
  2. cached result (source="rule" | "ai" | "heuristic")
  3. brand / keyword rules (whole-word regexes)
  4. Gemini, in one batch, payee names only
  5. offline heuristic (person vs. "other") when Gemini is off or fails
"""
from __future__ import annotations

import re

from . import gemini

# id -> label. Mirrors CATEGORIES in data.js.
SPEND_CATEGORIES = ["food", "groceries", "transport", "shopping", "bills", "rent", "health", "fun", "services", "other"]
PERSON = "transfer"       # money sent to / received from people (not spending)
REFUND = "refund"         # money received from a business (refund / cashback)
LABELS = {"food": "Food & dining", "groceries": "Groceries", "transport": "Transport", "shopping": "Shopping",
          "bills": "Bills & EMIs", "rent": "Rent", "health": "Health", "fun": "Fun & subscriptions",
          "services": "Home services", "other": "Other", PERSON: "People", REFUND: "Refunds"}

# Several legal entities are one brand to a human.
ALIASES = [
    (r"\bswiggy instamart\b", "Swiggy Instamart"),
    (r"\b(swiggy|bundl technologies)\b", "Swiggy"),
    (r"\b(district (movies|by zomato)|district (movie|event) upi)\b", "District"),
    (r"\b(zomato|eternal limited)\b", "Zomato"),
    (r"\bblinkit\b", "Blinkit"),
    (r"\bzepto", "Zepto"),
    (r"\b(urbanclap|urban company)\b", "Urban Company"),
    (r"\bcinepolis\b", "Cinepolis"),
    (r"\bwestside\b", "Westside"),
    (r"\bpill\s?o meds\b", "PillO Meds"),
    (r"\bmastishk pharmacy\b", "Mastishk Pharmacy"),
    (r"\bgoogle play\b", "Google Play"),
    (r"\bmas financial\b", "MAS Financial Services"),
    (r"\btitan company\b", "Titan"),
    (r"\bstadium service station\b", "Stadium Service Station"),
    (r"\bservices auto\b", "Services Auto"),
    (r"\bshivarth snacks\b", "Shivarth Snacks"),
    (r"\bkrishna pan parlour\b", "Shree Krishna Pan Parlour"),
]

RULES: list[tuple[str, str]] = [
    ("health", r"pharmac(y|ies)|apollo|medplus|netmeds|1mg|pharmeasy|pillo meds|\bmeds\b|medical|clinic|hospital|"
               r"\bdr\.?\b|doctor|diagnostic|\blabs?\b|optic|dental|\bnursing\b"),
    ("transport", r"\buber\b|\bola\b|rapido|\bmetro\b|irctc|confirmtkt|redbus|makemytrip|goibibo|petrol|petroleum|"
                  r"\bfuel\b|service station|filling station|\bbpcl\b|\bhpcl\b|\biocl\b|fastag|parking|\btoll\b|"
                  r"\btyres?\b|tyares|services auto|\bcab\b"),
    ("bills", r"airtel|\bjio\b|\bvi prepaid\b|vodafone|\bbsnl\b|prepaid|postpaid|recharge|electricity|broadband|"
              r"\bgas\b|insurance|\blic\b|\bbbps\b|financ(e|ial)|\bloan\b|\bemi\b|finserv"),
    ("fun", r"netflix|hotstar|prime video|spotify|youtube|google play|bookmyshow|\bdistrict\b|cinepolis|\bpvr\b|"
            r"\binox\b|\bmovies?\b|cinema|entertainment|\bevents?\b|gaming"),
    ("services", r"urban company|jeeves|salon|laundry|\brepair|\bspa\b|barber"),
    ("groceries", r"blinkit|zepto|instamart|bigbasket|\bdmart\b|jiomart|grocer|supermarket|kirana|provision|dairy|"
                  r"vegetable|\bfruits?\b|\bwater\b|seasonal"),
    ("food", r"swiggy|zomato|domino|mcdonald|\bkfc\b|subway|pizza|\bcafe\b|coffee|\bchai\b|tea stall|biryani|"
             r"restaurant|kitchen|dhaba|canteen|snacks?|momos|dosa|pani ?puri|vada ?pav|\bchat\b|frankie|maggi|"
             r"\bpaan\b|\bpan parlour\b|dessert|bakery|sweets|\bfoods?\b|hospitality|culinary|mirch masala|"
             r"\bmasala\b|\bshots\b|\bseoul\b"),
    ("shopping", r"amazon|flipkart|myntra|ajio|nykaa|meesho|titan|westside|trends|max retail|decathlon|ikea|zara|"
                 r"croma|stationer|copier|creation|collection|fashion|apparel|cloth|shoes|handicraft|\bmr diy\b|"
                 r"retail|\bmart\b|traders|closet|\bstores?\b|\bshop\b"),
    ("rent", r"\brent\b|landlord|nobroker|\bpg\b"),
]
_RULES = [(cat, re.compile(rx, re.I)) for cat, rx in RULES]

BUSINESS_WORDS = re.compile(
    r"\b(ltd|limited|pvt|private|llp|inc|co|company|store|stores|shop|traders|mart|centre|center|corner|house|"
    r"brothers|bros|services?|station|enterprises?|technologies|india|bank|kitchen|foods?|retail|industries|"
    r"agency|agencies|hotel|cafe|parlour|collection|creation|seasonal|lane|town|masala|pizza|dosa)\b", re.I)


def canonical(name: str) -> str:
    n = re.sub(r"\s+", " ", name).strip()
    for rx, brand in ALIASES:
        if re.search(rx, n, re.I):
            return brand
    return n


def rule_category(name: str) -> str | None:
    for cat, rx in _RULES:
        if rx.search(name):
            return cat
    return None


def looks_like_person(name: str) -> bool:
    """Offline fallback only: 1–4 alphabetic words and no business words."""
    words = re.sub(r"^(mr|mrs|ms|dr)\.?\s+", "", name.strip(), flags=re.I).split()
    return (1 <= len(words) <= 4 and all(re.fullmatch(r"[A-Za-z.]+", w) for w in words)
            and not BUSINESS_WORDS.search(name) and rule_category(name) is None)


AI_SCHEMA = {
    "type": "ARRAY",
    "items": {"type": "OBJECT", "required": ["name", "category"], "properties": {
        "name": {"type": "STRING"},
        "category": {"type": "STRING", "enum": SPEND_CATEGORIES + ["person"]}}},
}

AI_PROMPT = """You categorise payees from an Indian UPI (Google Pay) statement.
For every name below return exactly one category:
- person: an individual human (e.g. "Rahul Sharma", "SHAH AMITKUMAR", "PRIYA K"), not a shop named after someone
- food: restaurants, food stalls, pan parlours, tea stalls, snacks, sweets, food delivery
- groceries: quick-commerce & grocery, water, dairy, vegetables
- transport: fuel pumps / "service station", cabs, trains, tyres, vehicle service
- shopping: clothing, jewellery/watches, electronics, stationery, gifts, general stores
- bills: phone/internet/electricity recharges, insurance, loan EMIs and lenders/NBFCs
- health: pharmacies, doctors, clinics, labs, opticians
- fun: movies, events, games, app stores and digital subscriptions
- services: home services, repairs, salons, laundry
- rent: rent, PG, landlords
- other: anything you genuinely cannot tell
Copy each name exactly as given.

Names:
"""


def ai_categorize(names: list[str]) -> dict[str, str]:
    out: dict[str, str] = {}
    for i in range(0, len(names), 150):
        batch = names[i:i + 150]
        rows = gemini.generate_json(AI_PROMPT + "\n".join(batch), AI_SCHEMA)
        valid = set(batch)
        for r in rows:
            if r.get("name") in valid:
                out[r["name"]] = PERSON if r["category"] == "person" else r["category"]
    return out


def categorize(names: list[str], cache: dict[str, tuple[str, str]]) -> tuple[dict[str, tuple[str, str]], dict]:
    """names are canonical payee names. Returns ({name: (category, source)} for NEW names, report)."""
    new: dict[str, tuple[str, str]] = {}
    unknown = []
    for n in sorted(set(names)):
        if n in cache:
            continue
        cat = rule_category(n)
        if cat:
            new[n] = (cat, "rule")
        else:
            unknown.append(n)
    report = {"rule": len(new), "ai": 0, "heuristic": 0, "ai_error": None}
    if unknown and gemini.enabled():
        try:
            for n, cat in ai_categorize(unknown).items():
                new[n] = (cat, "ai")
                report["ai"] += 1
        except gemini.GeminiUnavailable as e:
            report["ai_error"] = str(e)
    for n in unknown:
        if n not in new:
            new[n] = (PERSON if looks_like_person(n) else "other", "heuristic")
            report["heuristic"] += 1
    return new, report
