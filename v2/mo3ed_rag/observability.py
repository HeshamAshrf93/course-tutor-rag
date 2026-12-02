"""Langfuse tracing (optional), token/cost accounting and structured logs."""
from __future__ import annotations

import json
import logging
import os
import sys
import time

from .config import Settings

log = logging.getLogger("mo3ed")
if not log.handlers:
    h = logging.StreamHandler(sys.stdout)
    h.setFormatter(logging.Formatter("%(message)s"))
    log.addHandler(h)
    log.setLevel(logging.INFO)


def log_event(event: str, **fields) -> None:
    """One JSON line per event: Cloud Logging / any log tool parses it as structured data."""
    log.info(json.dumps({"event": event, "ts": round(time.time(), 3), **fields}, ensure_ascii=False, default=str))


def langfuse_handler(s: Settings):
    """LangChain callback that sends every chain run (retrieval, prompt, LLM call, tokens) to Langfuse."""
    if not (s.langfuse_public_key and s.langfuse_secret_key):
        return None
    os.environ.setdefault("LANGFUSE_PUBLIC_KEY", s.langfuse_public_key)
    os.environ.setdefault("LANGFUSE_SECRET_KEY", s.langfuse_secret_key)
    os.environ.setdefault("LANGFUSE_HOST", s.langfuse_host)
    try:
        from langfuse.langchain import CallbackHandler

        return CallbackHandler()
    except Exception as e:  # tracing must never break answering
        log_event("langfuse_disabled", error=str(e))
        return None


def cost_usd(s: Settings, input_tokens: int, output_tokens: int) -> float:
    return round(input_tokens / 1e6 * s.price_in_per_m + output_tokens / 1e6 * s.price_out_per_m, 6)
