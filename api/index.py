"""Vercel entry point: serves the FastAPI app in backend/app under /api/*.
The static UI is served by Vercel from frontend/ (see vercel.json)."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "backend"))

from app.main import app  # noqa: E402,F401
