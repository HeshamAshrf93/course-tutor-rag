# Mo3ed RAG v2 — production service

The Course Tutor RAG rebuilt as a deployable service: LangChain (Python), Qdrant hybrid search, a FastAPI API,
RAGAS evaluation, Langfuse tracing, and a Docker image for Google Cloud Run.

It keeps what made v1 work for Egyptian students (Arabic normalisation and the Arabic→English course-term
glossary) and adds what a real service needs: persistent multi-course storage, auth, rate limits, cost tracking,
tests and CI.

## Architecture

```
POST /upload (PDF, course_id)
  pypdf per page -> RecursiveCharacterTextSplitter (page kept in metadata)
  -> dense vector (multilingual MiniLM via FastEmbed, or Gemini embeddings)
  -> sparse vector (BM25 weights over Arabic-normalised, stemmed tokens; Qdrant applies IDF)
  -> Qdrant collection, payload {course_id, doc_id, source, page}

POST /ask (question, course_id)
  question + glossary expansion ("الستاك" -> "stack")
  -> Qdrant hybrid search (dense + sparse, RRF fusion), filtered to the course
  -> answerability gate (share of question terms present in the retrieved text)
  -> LCEL chain: prompt | LLM.with_structured_output -> {found, answer, pages}
  -> keep only citations to pages that were actually retrieved, else fall back to a quoted sentence
  -> {answer, mode, citations[page, snippet], latency_ms, usage{tokens, cost_usd}}
```

- **One collection, many courses.** Every chunk carries `course_id`; every query is filtered by it (tested: course B can't see course A).
- **Idempotent uploads.** Chunk ids are derived from `doc_id/page/chunk`, so re-indexing replaces instead of duplicating.
- **No answer without a checkable source.** A model answer that cites a page we didn't retrieve is discarded.

## API

All endpoints except `/health` need `X-API-Key`. If no keys are configured the API refuses requests (fails closed).

| Method | Path | Body | Returns |
|---|---|---|---|
| GET | `/health` | | status, llm, embeddings, tracing |
| POST | `/upload` | multipart: `file` (PDF), `course_id` | `doc_id`, `pages`, `chunks`, `weak_pages` |
| POST | `/ask` | `{"question", "course_id"}` | `answer`, `found`, `mode`, `citations`, `latency_ms`, `usage` |
| DELETE | `/documents/{doc_id}?course_id=` | | `deleted` |

```bash
curl -H "X-API-Key: $KEY" -F course_id=ds101 -F file=@course/data_structures_notes.pdf http://localhost:8000/upload
curl -H "X-API-Key: $KEY" -H "Content-Type: application/json" \
     -d '{"question":"ايه هو الستاك؟","course_id":"ds101"}' http://localhost:8000/ask
```

Limits: 30 requests/min per key (per instance), 20 MB per PDF, 400 pages, 500-character questions, `course_id` matching `[A-Za-z0-9_-]{1,64}`.

## Evaluation

`python -m eval.ragas_eval --split dev|test` ingests the sample course and reports:

- **Retrieval (no key needed):** Hit@1, Hit@3, MRR, and page-level (ID-based) context precision/recall.
- **Refusal:** off-topic questions declined, valid questions wrongly declined.
- **Latency:** p50 / p95 per question.
- **With an LLM key:** RAGAS `Faithfulness`, `ResponseGroundedness` and `ContextRelevance` (LLM-as-judge through the same Groq/Gemini key), plus total tokens and cost per question.

Current results without an LLM (retrieval + extractive answers), same 8-page sample course and questions as v1. The production-model column comes from the CI run:

| Metric | v1 (test) | v2 hash, dev | v2 hash, test | v2 MiniLM, dev | v2 MiniLM, test |
|---|---|---|---|---|---|
| Correct page first (Hit@1) | 100% | 87.0% | 90.5% | 82.6% | 90.5% |
| Correct page in top 3 (Hit@3) | 100% | 100% | 100% | 100% | 100% |
| MRR | — | 0.935 | 0.952 | 0.913 | 0.952 |
| Off-topic declined | 9/9 | 8/8 | 9/9 | 8/8 | 9/9 |
| Valid questions wrongly declined | 1/21 | 0/23 | 1/21 | 0/23 | 1/21 |
| Latency p50 (retrieval + extractive answer) | — | 3 ms | 4 ms | 9 ms | 9 ms |

How to read this honestly:

- The question set is small and self-written, and the course is 8 pages with one chunk per page, so page-level context precision is capped at 0.25 with `top_k=4`. It is a regression check, not proof of real-world accuracy.
- "hash" is the download-free embedding used for offline tests; "MiniLM" is the production model (`paraphrase-multilingual-MiniLM-L12-v2`), measured in GitHub Actions. On this tiny course the sparse Arabic-aware BM25 side does most of the work, so the two are close.
- RAGAS answer scores (faithfulness, groundedness, context relevance) and per-question cost have **not** been measured yet: they need an LLM key. Run `EMBEDDINGS=fastembed LLM_PROVIDER=groq GROQ_API_KEY=... python -m eval.ragas_eval` to fill them in.
- v2's Hit@1 is below v1's hand-tuned reranker. The known miss is "ازاي بيشتغل البحث الثنائي؟", which ranks the binary *search tree* page first.
- The answerability threshold (0.6) was tuned on `dev` only.

## Observability

- **Langfuse:** set `LANGFUSE_PUBLIC_KEY` / `LANGFUSE_SECRET_KEY` and every `/ask` is traced (prompt, retrieved context, model, tokens, latency), tagged with the course id.
- **In every response:** `latency_ms` and `usage` (input/output tokens, `cost_usd` from `PRICE_IN_PER_M` / `PRICE_OUT_PER_M`; defaults match Groq `gpt-oss-120b`).
- **Logs:** one JSON line per request and per answer (mode, pages, tokens, cost), ready for Cloud Logging.

## Run locally

```bash
cd v2
python -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
pytest -q tests                      # 10 tests, no network needed
cp .env.example .env                 # set API_KEYS and, optionally, GROQ_API_KEY
uvicorn mo3ed_rag.api:app --reload
```

## Docker and Cloud Run

```bash
docker build -f v2/Dockerfile -t mo3ed-rag .          # from the repo root; bakes the embedding model into the image
docker run -p 8080:8080 -e API_KEYS=dev-key mo3ed-rag
PROJECT_ID=your-project ./v2/deploy/cloudrun.sh         # Artifact Registry + Cloud Build + Cloud Run + Secret Manager
```

Cloud Run containers are stateless, so production uses **Qdrant Cloud** (`QDRANT_URL`, free 1 GB tier) instead of the embedded store.
GitHub Actions (`.github/workflows/v2.yml`) builds the image on every push and smoke-tests `/health`, `/upload` and `/ask`
against it with the real embedding model. Deploying to Cloud Run itself has not been run yet (it needs a GCP project).

## Still to do

- Measure RAGAS answer quality and cost with a Groq key.
- Shared rate limiting (Redis) when running more than one instance.
- OCR for scanned PDFs; Arabic-language PDFs are untested.
- Connect the Mo3ed web platform to this service instead of its Postgres full-text search.
