"""Settings from environment / backend/.env (the .env file is gitignored)."""
import os
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
PROJECT_DIR = BACKEND_DIR.parent


def _load_dotenv(path: Path) -> None:
    if not path.exists():
        return
    for line in path.read_text().splitlines():
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            k, v = line.split("=", 1)
            os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


_load_dotenv(BACKEND_DIR / ".env")

GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "")
# Tried in order; on 503 / 429 / 404 / timeout the next one is used.
GEMINI_MODELS = [m.strip() for m in os.environ.get(
    "GEMINI_MODELS", "gemini-3.6-flash,gemini-3.5-flash-lite,gemini-3.1-flash-lite").split(",") if m.strip()]
GEMINI_TIMEOUT_S = int(os.environ.get("GEMINI_TIMEOUT_S", "60"))
# Shared access password for a hosted copy (set it in Vercel → Settings → Environment Variables).
# Empty = no password (fine on your own laptop).
ACCESS_PASSWORD = os.environ.get("KHAATA_PASSWORD", "")
