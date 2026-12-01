"""FastAPI service: POST /upload, POST /ask, DELETE /documents/{doc_id}, GET /health."""
from __future__ import annotations

import secrets
import time
from collections import defaultdict, deque
from contextlib import asynccontextmanager
from typing import Annotated

from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, Request, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from .config import Settings, get_settings
from .ingest import IngestError, load_pdf
from .observability import log_event
from .pipeline import Tutor
from .store import CourseStore

COURSE_ID = r"^[A-Za-z0-9_-]{1,64}$"


class AskIn(BaseModel):
    question: str = Field(min_length=2, max_length=500)
    course_id: str = Field(pattern=COURSE_ID)


class RateLimiter:
    """Sliding window per API key. Per instance only: behind several Cloud Run instances use a shared store (Redis)."""

    def __init__(self, per_minute: int):
        self.per_minute, self.hits = per_minute, defaultdict(deque)

    def check(self, key: str) -> None:
        now, q = time.monotonic(), self.hits[key]
        while q and now - q[0] > 60:
            q.popleft()
        if len(q) >= self.per_minute:
            raise HTTPException(429, "rate_limited", headers={"Retry-After": "60"})
        q.append(now)


def create_app(settings: Settings | None = None, tutor: Tutor | None = None) -> FastAPI:
    s = settings or get_settings()
    state: dict = {}

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        state["tutor"] = tutor or Tutor(s, CourseStore(s))
        state["limiter"] = RateLimiter(s.rate_limit_per_minute)
        log_event("startup", embeddings=s.embeddings, llm=s.llm_provider, qdrant="url" if s.qdrant_url else s.qdrant_path,
                  tracing=bool(state["tutor"].tracer))
        yield

    app = FastAPI(title="Mo3ed RAG", version="2.0.0", lifespan=lifespan)
    if s.cors_origins:
        app.add_middleware(CORSMiddleware, allow_origins=[o.strip() for o in s.cors_origins.split(",")],
                           allow_methods=["GET", "POST", "DELETE"], allow_headers=["X-API-Key", "Content-Type"])

    @app.middleware("http")
    async def access_log(request: Request, call_next):
        t0 = time.perf_counter()
        response = await call_next(request)
        response.headers["X-Response-Time-ms"] = str(round((time.perf_counter() - t0) * 1000))
        response.headers["X-Content-Type-Options"] = "nosniff"
        log_event("http", method=request.method, path=request.url.path, status=response.status_code,
                  ms=round((time.perf_counter() - t0) * 1000))
        return response

    def auth(x_api_key: Annotated[str | None, Header()] = None) -> str:
        keys = s.key_set
        if not keys:
            if s.allow_anonymous:
                return "anonymous"
            raise HTTPException(503, "api_keys_not_configured")
        if not x_api_key or not any(secrets.compare_digest(x_api_key, k) for k in keys):
            raise HTTPException(401, "unauthorized")
        state["limiter"].check(x_api_key)
        return x_api_key

    @app.get("/health")
    def health():
        t: Tutor = state["tutor"]
        return {"status": "ok" if t.store.ping() else "degraded", "llm": s.llm_provider if t.chain else "none",
                "embeddings": s.embeddings, "tracing": bool(t.tracer)}

    @app.post("/ask")
    async def ask(body: AskIn, _: str = Depends(auth)):
        result = await run_in_threadpool(state["tutor"].ask, body.question, body.course_id)
        return result.to_dict()

    @app.post("/upload")
    async def upload(course_id: Annotated[str, Form(pattern=COURSE_ID)], file: UploadFile = File(...), _: str = Depends(auth)):
        limit = s.max_upload_mb * 1024 * 1024
        data = await file.read(limit + 1)
        if len(data) > limit:
            raise HTTPException(413, "too_big")
        try:
            res = await run_in_threadpool(load_pdf, data, file.filename or "lecture.pdf", course_id, s)
        except IngestError as e:
            raise HTTPException(400, e.code)
        t0 = time.perf_counter()
        n = await run_in_threadpool(state["tutor"].store.add, res.chunks)
        log_event("upload", course_id=course_id, doc_id=res.doc_id, pages=res.pages, chunks=n,
                  index_ms=round((time.perf_counter() - t0) * 1000))
        return {"doc_id": res.doc_id, "pages": res.pages, "chunks": n, "weak_pages": res.weak_pages}

    @app.delete("/documents/{doc_id}")
    async def delete_document(doc_id: str, course_id: str, _: str = Depends(auth)):
        import re

        if not re.fullmatch(COURSE_ID, course_id) or not re.fullmatch(r"[0-9a-f-]{36}", doc_id):
            raise HTTPException(400, "bad_request")
        await run_in_threadpool(state["tutor"].store.delete_document, course_id, doc_id)
        return {"deleted": doc_id}

    return app


app = create_app()
