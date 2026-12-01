"""Dense and sparse embeddings.

Sparse vectors are BM25-style term weights over Arabic-normalised, stemmed tokens with the course glossary applied,
so an Egyptian-Arabic question like "ايه هو الستاك؟" matches "stack". Qdrant adds the IDF part server side.
"""
from __future__ import annotations

import hashlib
import math
from collections import Counter

from langchain_core.embeddings import Embeddings
from langchain_qdrant import SparseEmbeddings, SparseVector

from .config import Settings
from .textnorm import expand_query, tokens


def _hash(feature: str, mod: int) -> int:
    return int.from_bytes(hashlib.blake2b(feature.encode(), digest_size=8).digest(), "little") % mod


class ArabicBM25Sparse(SparseEmbeddings):
    def __init__(self, k1: float = 1.2, b: float = 0.75, avg_len: float = 80.0):
        self.k1, self.b, self.avg_len = k1, b, avg_len

    @staticmethod
    def _index(tok: str) -> int:
        return _hash(tok, 2**31 - 1)

    def _vector(self, toks: list[str], query: bool) -> SparseVector:
        counts = Counter(toks)
        weights: dict[int, float] = {}
        for tok, tf in counts.items():
            if query:
                w = 1.0 if tok.isascii() else 0.5
            else:
                w = tf * (self.k1 + 1) / (tf + self.k1 * (1 - self.b + self.b * len(toks) / self.avg_len))
            i = self._index(tok)
            weights[i] = weights.get(i, 0.0) + w
        return SparseVector(indices=list(weights), values=list(weights.values()))

    def embed_documents(self, texts: list[str]) -> list[SparseVector]:
        return [self._vector(tokens(t), query=False) for t in texts]

    def embed_query(self, text: str) -> SparseVector:
        return self._vector(tokens(expand_query(text)), query=True)


class HashEmbeddings(Embeddings):
    """Download-free dense vectors (hashed tokens + character trigrams). Good enough for tests and offline demos;
    use fastembed or gemini in production."""

    def __init__(self, dim: int = 768):
        self.dim = dim

    def _embed(self, text: str) -> list[float]:
        vec = [0.0] * self.dim
        for tok in tokens(text):
            feats = [tok] + [tok[i:i + 3] for i in range(max(1, len(tok) - 2))]
            for j, f in enumerate(feats):
                h = _hash(f, self.dim * 2)
                vec[h % self.dim] += (1.0 if j == 0 else 0.3) * (1 if h < self.dim else -1)
        norm = math.sqrt(sum(v * v for v in vec)) or 1.0
        return [v / norm for v in vec]

    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        return [self._embed(t) for t in texts]

    def embed_query(self, text: str) -> list[float]:
        return self._embed(expand_query(text))


class _ExpandedQuery(Embeddings):
    """Wraps a real model so queries get the Arabic->English course-term mapping too."""

    def __init__(self, inner: Embeddings):
        self.inner = inner

    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        return self.inner.embed_documents(texts)

    def embed_query(self, text: str) -> list[float]:
        return self.inner.embed_query(f"{text}\n{expand_query(text)}")


def dense_embeddings(s: Settings) -> tuple[Embeddings, int]:
    if s.embeddings == "hash":
        e = HashEmbeddings()
        return e, e.dim
    if s.embeddings == "gemini":
        from langchain_google_genai import GoogleGenerativeAIEmbeddings

        inner = GoogleGenerativeAIEmbeddings(model=s.gemini_embed_model, google_api_key=s.gemini_api_key)
    else:
        from langchain_community.embeddings import FastEmbedEmbeddings

        inner = FastEmbedEmbeddings(model_name=s.fastembed_model)
    wrapped = _ExpandedQuery(inner)
    return wrapped, len(inner.embed_query("dimension probe"))
