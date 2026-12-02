"""PDF -> page-aware LangChain Documents. Page numbers survive chunking so every answer can cite them."""
from __future__ import annotations

import io
import re
import uuid
from dataclasses import dataclass

from langchain_core.documents import Document
from langchain_text_splitters import RecursiveCharacterTextSplitter
from pypdf import PdfReader
from pypdf.errors import PdfReadError

from .config import Settings


class IngestError(ValueError):
    def __init__(self, code: str):
        super().__init__(code)
        self.code = code


@dataclass
class IngestResult:
    doc_id: str
    pages: int
    chunks: list[Document]
    weak_pages: list[int]  # pages with almost no text (scanned images need OCR)


def _clean(text: str) -> str:
    text = text.replace("\x00", " ")
    text = re.sub(r"-\n(?=\w)", "", text)          # re-join hyphenated line breaks
    text = re.sub(r"[ \t]+", " ", text)
    return re.sub(r"\n{3,}", "\n\n", text).strip()


def load_pdf(data: bytes, filename: str, course_id: str, s: Settings, doc_id: str | None = None) -> IngestResult:
    if not data.startswith(b"%PDF"):
        raise IngestError("not_pdf")
    try:
        reader = PdfReader(io.BytesIO(data))
        if reader.is_encrypted:
            raise IngestError("encrypted_pdf")
        pages = [_clean(p.extract_text() or "") for p in reader.pages]
    except PdfReadError as e:
        raise IngestError("bad_pdf") from e
    if len(pages) > s.max_pages:
        raise IngestError("too_many_pages")

    doc_id = doc_id or str(uuid.uuid4())
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=s.chunk_size, chunk_overlap=s.chunk_overlap, separators=["\n\n", "\n", ". ", "؟ ", "? ", "، ", " ", ""])
    chunks: list[Document] = []
    weak: list[int] = []
    for number, text in enumerate(pages, start=1):
        if len(text) < 40:
            weak.append(number)
            if not text:
                continue
        for i, piece in enumerate(splitter.split_text(text)):
            chunks.append(Document(page_content=piece, metadata={
                "course_id": course_id, "doc_id": doc_id, "source": filename[:200], "page": number, "chunk": i}))
    if not chunks:
        raise IngestError("no_text")
    return IngestResult(doc_id, len(pages), chunks, weak)
