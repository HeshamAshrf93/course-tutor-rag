from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from langchain_core.messages import AIMessage
from langchain_core.runnables import RunnableLambda

from mo3ed_rag.api import create_app
from mo3ed_rag.config import Settings
from mo3ed_rag.pipeline import TutorAnswer, Tutor
from mo3ed_rag.store import CourseStore

PDF = Path(__file__).resolve().parents[2] / "course" / "data_structures_notes.pdf"
KEY = {"X-API-Key": "test-key"}


def settings(**kw) -> Settings:
    base = dict(qdrant_path=":memory:", embeddings="hash", llm_provider="none", api_keys="test-key", rate_limit_per_minute=1000)
    return Settings(_env_file=None, **(base | kw))


def fake_llm(answer: TutorAnswer):
    usage = {"input_tokens": 1000, "output_tokens": 100, "total_tokens": 1100}
    return RunnableLambda(lambda _: {"parsed": answer, "raw": AIMessage(content="", usage_metadata=usage)})


def client(s: Settings, llm=None) -> TestClient:
    return TestClient(create_app(s, Tutor(s, CourseStore(s), llm=llm)))


def upload(c: TestClient, course="ds101"):
    r = c.post("/upload", headers=KEY, data={"course_id": course},
               files={"file": ("ds.pdf", PDF.read_bytes(), "application/pdf")})
    assert r.status_code == 200, r.text
    return r.json()


def test_upload_and_ask_extractive_en_and_ar():
    with client(settings()) as c:
        up = upload(c)
        assert up["pages"] == 8 and up["chunks"] >= 8
        r = c.post("/ask", headers=KEY, json={"question": "What does LIFO mean?", "course_id": "ds101"}).json()
        assert r["found"] and r["citations"][0]["page"] == 4 and r["mode"] == "extractive"
        r = c.post("/ask", headers=KEY, json={"question": "يعني ايه تصادم في جدول الهاش؟", "course_id": "ds101"}).json()
        assert r["found"] and r["citations"][0]["page"] == 7 and r["answer"].startswith("من المادة")


def test_off_topic_is_refused():
    with client(settings()) as c:
        upload(c)
        r = c.post("/ask", headers=KEY, json={"question": "ايه عاصمة مصر؟", "course_id": "ds101"}).json()
        assert not r["found"] and r["mode"] == "refused" and not r["citations"]


def test_courses_are_isolated():
    with client(settings()) as c:
        upload(c, "course_a")
        r = c.post("/ask", headers=KEY, json={"question": "What does LIFO mean?", "course_id": "course_b"}).json()
        assert not r["found"]


def test_reupload_is_idempotent_and_delete_works():
    s = settings()
    store = CourseStore(s)
    with TestClient(create_app(s, Tutor(s, store))) as c:
        first = upload(c)
        count = store.client.count(s.collection).count
        r = c.delete(f"/documents/{first['doc_id']}", headers=KEY, params={"course_id": "ds101"})
        assert r.status_code == 200 and store.client.count(s.collection).count == 0 and count > 0


def test_llm_answer_with_valid_citation_and_cost():
    llm = fake_llm(TutorAnswer(found=True, answer="الستاك LIFO: آخر حاجة تدخل أول حاجة تطلع [p. 4]", pages=[4]))
    with client(settings(), llm) as c:
        upload(c)
        r = c.post("/ask", headers=KEY, json={"question": "ايه هو الستاك؟", "course_id": "ds101"}).json()
        assert r["mode"] == "llm" and [x["page"] for x in r["citations"]] == [4]
        assert r["usage"]["input_tokens"] == 1000 and r["usage"]["cost_usd"] == pytest.approx(0.00021)


def test_llm_citation_outside_retrieved_pages_falls_back():
    llm = fake_llm(TutorAnswer(found=True, answer="made up [p. 99]", pages=[99]))
    with client(settings(), llm) as c:
        upload(c)
        r = c.post("/ask", headers=KEY, json={"question": "What does LIFO mean?", "course_id": "ds101"}).json()
        assert r["mode"] == "extractive_fallback" and r["citations"][0]["page"] == 4


def test_llm_says_not_found_is_refusal():
    with client(settings(), fake_llm(TutorAnswer(found=False))) as c:
        upload(c)
        r = c.post("/ask", headers=KEY, json={"question": "What does LIFO mean?", "course_id": "ds101"}).json()
        assert r["mode"] == "refused"


def test_auth_validation_and_rate_limit():
    with client(settings(rate_limit_per_minute=2)) as c:
        assert c.post("/ask", json={"question": "hi there", "course_id": "x"}).status_code == 401
        assert c.post("/ask", headers={"X-API-Key": "wrong"}, json={"question": "hi there", "course_id": "x"}).status_code == 401
        assert c.post("/ask", headers=KEY, json={"question": "hi there", "course_id": "../x"}).status_code == 422
        c.post("/ask", headers=KEY, json={"question": "hi there", "course_id": "x"})
        assert c.post("/ask", headers=KEY, json={"question": "hi there", "course_id": "x"}).status_code == 429


def test_upload_rejects_non_pdf_and_too_big():
    with client(settings(max_upload_mb=1)) as c:
        r = c.post("/upload", headers=KEY, data={"course_id": "x"}, files={"file": ("a.pdf", b"hello", "application/pdf")})
        assert r.status_code == 400 and r.json()["detail"] == "not_pdf"
        r = c.post("/upload", headers=KEY, data={"course_id": "x"}, files={"file": ("a.pdf", b"%PDF" + b"0" * 2_000_000, "application/pdf")})
        assert r.status_code == 413


def test_no_keys_configured_fails_closed():
    s = Settings(qdrant_path=":memory:", embeddings="hash", api_keys="", allow_anonymous=False, _env_file=None)
    with client(s) as c:
        assert c.post("/ask", json={"question": "hi there", "course_id": "x"}).status_code == 503
        assert c.get("/health").json()["status"] == "ok"
