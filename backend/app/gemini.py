"""Thin Gemini wrapper: JSON-schema output, retries, and model fallback.

Only this module talks to Google. Callers decide what to send; the categorizer sends
payee names only, the insights writer sends aggregated numbers only.
"""
from __future__ import annotations

import json
import logging
import time

from . import config

log = logging.getLogger("khaata.gemini")
RETRYABLE = {408, 429, 500, 502, 503, 504}

_client = None
_last_model: str | None = None


def enabled() -> bool:
    return bool(config.GEMINI_API_KEY)


def status() -> dict:
    return {"enabled": enabled(), "models": config.GEMINI_MODELS, "last_model_used": _last_model}


def _get_client():
    global _client
    if _client is None:
        from google import genai
        from google.genai import types
        _client = genai.Client(api_key=config.GEMINI_API_KEY,
                               http_options=types.HttpOptions(timeout=config.GEMINI_TIMEOUT_S * 1000))
    return _client


class GeminiUnavailable(RuntimeError):
    pass


def generate_json(prompt: str, schema: dict, *, max_output_tokens: int = 16000, temperature: float = 0.0):
    """Return parsed JSON matching `schema`, trying each configured model in turn."""
    if not enabled():
        raise GeminiUnavailable("GEMINI_API_KEY is not set")
    from google.genai import types, errors
    global _last_model
    cfg = types.GenerateContentConfig(temperature=temperature, response_mime_type="application/json",
                                      response_schema=schema, max_output_tokens=max_output_tokens)
    problems = []
    for model in config.GEMINI_MODELS:
        for attempt in range(2):
            try:
                resp = _get_client().models.generate_content(model=model, contents=prompt, config=cfg)
                if not resp.text:
                    raise ValueError(f"empty response (finish={resp.candidates[0].finish_reason if resp.candidates else '?'})")
                _last_model = model
                return json.loads(resp.text)
            except errors.APIError as e:
                problems.append(f"{model}: {e.code} {str(e.message)[:80]}")
                if e.code in (401, 403) or (e.code == 400 and "key" in str(e.message).lower()):
                    raise GeminiUnavailable("Gemini rejected the API key") from e
                if e.code in RETRYABLE and attempt == 0:
                    time.sleep(2)
                    continue
                break  # 404 / other: move to next model
            except Exception as e:  # timeouts, truncated/invalid JSON
                problems.append(f"{model}: {type(e).__name__} {str(e)[:80]}")
                if attempt == 0:
                    continue
                break
    log.warning("Gemini failed on all models: %s", problems)
    raise GeminiUnavailable("; ".join(problems[-3:]))
