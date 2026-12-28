from __future__ import annotations

import asyncio
import logging
from typing import TypedDict

import pymupdf
from llama_index.core.node_parser import SentenceSplitter

from app.rag.passages import IMAGE_MARKER
from app.services.vision import VisionService

logger = logging.getLogger(__name__)

MIN_IMAGE_EDGE_PX = 150
MAX_CONCURRENT_PAGES = 5


class PageChunk(TypedDict):
    text: str
    page_number: int


class PdfChunker:
    def __init__(
        self, vision: VisionService, chunk_size: int = 1000, chunk_overlap: int = 200
    ) -> None:
        self.vision = vision
        self.splitter = SentenceSplitter(chunk_size=chunk_size, chunk_overlap=chunk_overlap)

    async def load_and_chunk(self, path: str) -> list[PageChunk]:
        semaphore = asyncio.Semaphore(MAX_CONCURRENT_PAGES)
        with pymupdf.open(path) as document:
            pages = await asyncio.gather(
                *(self._process_page(document, index, semaphore) for index in range(len(document)))
            )
        return [chunk for page in pages for chunk in page]

    async def _process_page(
        self, document: pymupdf.Document, index: int, semaphore: asyncio.Semaphore
    ) -> list[PageChunk]:
        async with semaphore:
            try:
                page = document[index]
                descriptions = await self._describe_images(document, page)
                pieces = [
                    *self.splitter.split_text(str(page.get_text())),
                    *(
                        f"{IMAGE_MARKER}\n{piece}"
                        for description in descriptions
                        for piece in self.splitter.split_text(description)
                    ),
                ]
                return [
                    {"text": piece, "page_number": index + 1} for piece in pieces if piece.strip()
                ]
            except Exception:
                logger.exception("Failed to process page %d", index + 1)
                return []

    async def _describe_images(self, document: pymupdf.Document, page: pymupdf.Page) -> list[str]:
        tasks = []
        for reference, *_ in page.get_images(full=True):
            try:
                image = document.extract_image(reference)
            except Exception:
                logger.exception("Failed to extract image %s", reference)
                continue
            if min(image["width"], image["height"]) >= MIN_IMAGE_EDGE_PX:
                tasks.append(self.vision.describe_image(image["image"], image["ext"]))
        return [description for description in await asyncio.gather(*tasks) if description]
