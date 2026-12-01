"""Qdrant hybrid store: one collection, every chunk tagged with course_id (multi-tenant via payload filter)."""
from __future__ import annotations

import uuid

from langchain_core.documents import Document
from langchain_qdrant import QdrantVectorStore, RetrievalMode
from qdrant_client import QdrantClient, models

from .config import Settings
from .embeddings import ArabicBM25Sparse, dense_embeddings

DENSE, SPARSE = "dense", "sparse"


def make_client(s: Settings) -> QdrantClient:
    if s.qdrant_url:
        return QdrantClient(url=s.qdrant_url, api_key=s.qdrant_api_key, timeout=30)
    return QdrantClient(location=":memory:") if s.qdrant_path == ":memory:" else QdrantClient(path=s.qdrant_path)


class CourseStore:
    def __init__(self, s: Settings, client: QdrantClient | None = None):
        self.s = s
        self.client = client or make_client(s)
        self.dense, dim = dense_embeddings(s)
        self._ensure(dim)
        self.vs = QdrantVectorStore(
            client=self.client, collection_name=s.collection, embedding=self.dense,
            sparse_embedding=ArabicBM25Sparse(), retrieval_mode=RetrievalMode.HYBRID,
            vector_name=DENSE, sparse_vector_name=SPARSE,
        )

    def _ensure(self, dim: int) -> None:
        if self.client.collection_exists(self.s.collection):
            return
        self.client.create_collection(
            self.s.collection,
            vectors_config={DENSE: models.VectorParams(size=dim, distance=models.Distance.COSINE)},
            sparse_vectors_config={SPARSE: models.SparseVectorParams(modifier=models.Modifier.IDF)},
        )
        if self.s.qdrant_url:  # embedded mode has no payload indexes; filtering still works there
            for field in ("metadata.course_id", "metadata.doc_id"):
                self.client.create_payload_index(self.s.collection, field, models.PayloadSchemaType.KEYWORD)

    @staticmethod
    def _course_filter(course_id: str, doc_id: str | None = None) -> models.Filter:
        must = [models.FieldCondition(key="metadata.course_id", match=models.MatchValue(value=course_id))]
        if doc_id:
            must.append(models.FieldCondition(key="metadata.doc_id", match=models.MatchValue(value=doc_id)))
        return models.Filter(must=must)

    def add(self, docs: list[Document]) -> int:
        # Deterministic ids: re-uploading the same document replaces its chunks instead of duplicating them.
        ids = [str(uuid.uuid5(uuid.NAMESPACE_URL, f"{d.metadata['doc_id']}/{d.metadata['page']}/{d.metadata['chunk']}")) for d in docs]
        self.vs.add_documents(docs, ids=ids, batch_size=64)
        return len(ids)

    def search(self, query: str, course_id: str, k: int) -> list[Document]:
        return self.vs.similarity_search(query, k=k, filter=self._course_filter(course_id))

    def delete_document(self, course_id: str, doc_id: str) -> None:
        self.client.delete(self.s.collection, points_selector=models.FilterSelector(filter=self._course_filter(course_id, doc_id)))

    def ping(self) -> bool:
        try:
            self.client.get_collection(self.s.collection)
            return True
        except Exception:
            return False
