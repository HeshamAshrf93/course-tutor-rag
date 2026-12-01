"""Evaluate the v2 pipeline.

Always (no API key needed): page-level retrieval metrics (Hit@1, Hit@3, MRR, context precision/recall by page id),
refusal accuracy, latency p50/p95.
With an LLM key (LLM_PROVIDER=groq|gemini): generated answers are judged by RAGAS (Faithfulness, ResponseGroundedness,
ContextRelevance), and token usage + cost are totalled.

    python -m eval.ragas_eval --split test            # retrieval + refusal
    LLM_PROVIDER=groq GROQ_API_KEY=... python -m eval.ragas_eval --split test
"""
from __future__ import annotations

import argparse
import asyncio
import json
import statistics
import time
from pathlib import Path

from mo3ed_rag.config import Settings
from mo3ed_rag.ingest import load_pdf
from mo3ed_rag.pipeline import Tutor
from mo3ed_rag.store import CourseStore

from .questions import DEV, TEST

ROOT = Path(__file__).resolve().parents[2]
COURSE = "eval_ds"


def build(s: Settings) -> Tutor:
    store = CourseStore(s)
    pdf = ROOT / "course" / "data_structures_notes.pdf"
    store.add(load_pdf(pdf.read_bytes(), pdf.name, COURSE, s, doc_id="00000000-0000-0000-0000-00000000e7a1").chunks)
    return Tutor(s, store)


def retrieval(tutor: Tutor, rows) -> dict:
    hit1 = hit3 = rr = prec = rec = 0.0
    n = 0
    for q, page in rows:
        if page is None:
            continue
        n += 1
        pages = [int(d.metadata["page"]) for d in tutor.retrieve(q, COURSE)]
        if pages[:1] == [page]:
            hit1 += 1
        if page in pages[:3]:
            hit3 += 1
        rr += 1 / (pages.index(page) + 1) if page in pages else 0
        prec += pages.count(page) / len(pages) if pages else 0   # ID-based context precision
        rec += 1.0 if page in pages else 0.0                    # ID-based context recall (one reference page)
    return {"hit@1": hit1 / n, "hit@3": hit3 / n, "mrr": rr / n, "context_precision_id": prec / n,
            "context_recall_id": rec / n, "answerable": n}


def ragas_llm(s: Settings):
    from openai import AsyncOpenAI
    from ragas.llms import llm_factory

    if s.llm_provider == "groq":
        client = AsyncOpenAI(api_key=s.groq_api_key, base_url="https://api.groq.com/openai/v1")
        return llm_factory(s.groq_model, provider="openai", client=client)
    client = AsyncOpenAI(api_key=s.gemini_api_key, base_url="https://generativelanguage.googleapis.com/v1beta/openai/")
    return llm_factory(s.gemini_model, provider="openai", client=client)


async def judge(s: Settings, samples: list[dict]) -> dict:
    from ragas.metrics.collections import ContextRelevance, Faithfulness, ResponseGroundedness

    llm = ragas_llm(s)
    metrics = {"faithfulness": Faithfulness(llm=llm), "response_groundedness": ResponseGroundedness(llm=llm),
               "context_relevance": ContextRelevance(llm=llm)}
    scores = {k: [] for k in metrics}
    for x in samples:
        for name, m in metrics.items():
            try:
                if name == "faithfulness":
                    r = await m.ascore(user_input=x["q"], response=x["answer"], retrieved_contexts=x["contexts"])
                elif name == "response_groundedness":
                    r = await m.ascore(response=x["answer"], retrieved_contexts=x["contexts"])
                else:
                    r = await m.ascore(user_input=x["q"], retrieved_contexts=x["contexts"])
                scores[name].append(float(r.value))
            except Exception as e:  # one failed judge call shouldn't sink the run
                print("judge error", name, type(e).__name__, str(e)[:120])
    return {k: round(statistics.mean(v), 3) if v else None for k, v in scores.items()} | {"judged": len(samples)}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--split", choices=["dev", "test"], default="test")
    ap.add_argument("--out", default=str(Path(__file__).with_name("results.json")))
    a = ap.parse_args()
    s = Settings()
    if s.qdrant_url is None:
        s.qdrant_path = ":memory:"
    rows = DEV if a.split == "dev" else TEST
    tutor = build(s)

    report: dict = {"split": a.split, "embeddings": s.embeddings, "llm": s.llm_provider if tutor.chain else "none",
                    "retrieval": retrieval(tutor, rows)}
    latencies, samples, tin, tout, cost = [], [], 0, 0, 0.0
    refuse_ok = refuse_n = wrong_refusals = 0
    for q, page in rows:
        t0 = time.perf_counter()
        r = tutor.ask(q, COURSE)
        latencies.append((time.perf_counter() - t0) * 1000)
        tin += r.usage["input_tokens"]; tout += r.usage["output_tokens"]; cost += r.usage["cost_usd"]
        if page is None:
            refuse_n += 1
            refuse_ok += not r.found
        else:
            wrong_refusals += not r.found
            if r.found and r.mode == "llm":
                samples.append({"q": q, "answer": r.answer,
                                "contexts": [d.page_content for d in tutor.retrieve(q, COURSE)]})
    answerable = sum(p is not None for _, p in rows)
    report["refusal"] = {"off_topic_declined": f"{refuse_ok}/{refuse_n}", "answerable_wrongly_declined": f"{wrong_refusals}/{answerable}"}
    q = statistics.quantiles(latencies, n=20)
    report["latency_ms"] = {"p50": round(statistics.median(latencies)), "p95": round(q[18])}
    report["usage"] = {"input_tokens": tin, "output_tokens": tout, "cost_usd": round(cost, 5),
                       "cost_per_question_usd": round(cost / len(rows), 6)}
    if samples:
        report["ragas"] = asyncio.run(judge(s, samples))
    Path(a.out).write_text(json.dumps(report, ensure_ascii=False, indent=2))
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
