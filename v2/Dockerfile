# Mo3ed RAG v2 — build from the repository root:  docker build -f v2/Dockerfile -t mo3ed-rag .
FROM python:3.12-slim AS build
ENV PIP_NO_CACHE_DIR=1 PIP_DISABLE_PIP_VERSION_CHECK=1
WORKDIR /build
COPY v2/requirements.txt .
RUN python -m venv /venv && /venv/bin/pip install -r requirements.txt
# Bake the multilingual embedding model into the image so cold starts don't download it.
# BAKE_MODEL=0 skips it (for EMBEDDINGS=gemini or hash).
ARG BAKE_MODEL=1
ARG FASTEMBED_MODEL=sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2
ENV FASTEMBED_CACHE_PATH=/models
RUN mkdir -p /models && if [ "$BAKE_MODEL" = "1" ]; then \
      /venv/bin/python -c "from fastembed import TextEmbedding; TextEmbedding('${FASTEMBED_MODEL}', cache_dir='/models')"; fi

FROM python:3.12-slim
RUN useradd --create-home --uid 10001 app
ENV PATH=/venv/bin:$PATH PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 \
    FASTEMBED_CACHE_PATH=/models HF_HUB_OFFLINE=1 QDRANT_PATH=/tmp/qdrant PORT=8080
COPY --from=build /venv /venv
COPY --from=build --chown=app /models /models
WORKDIR /srv
COPY --chown=app v2/mo3ed_rag ./mo3ed_rag
USER app
EXPOSE 8080
# Cloud Run sets $PORT. One worker per container; Cloud Run scales containers instead.
CMD ["sh", "-c", "uvicorn mo3ed_rag.api:app --host 0.0.0.0 --port ${PORT} --proxy-headers --forwarded-allow-ips='*'"]
