from __future__ import annotations

import hashlib
from dataclasses import dataclass
from pathlib import Path

from app.domain.errors import StorageError


@dataclass(frozen=True)
class StoredFile:
    path: str
    filename: str
    sha256: str
    size_bytes: int


class LocalStorage:
    def __init__(self, uploads_dir: str) -> None:
        self.base = Path(uploads_dir)
        self.base.mkdir(parents=True, exist_ok=True)

    def save_pdf(self, filename: str, content: bytes) -> StoredFile:
        sha256 = hashlib.sha256(content).hexdigest()
        path = self.base / f"{sha256}.pdf"
        try:
            path.write_bytes(content)
        except OSError as error:
            raise StorageError("The file could not be saved.") from error
        return StoredFile(
            path=str(path.resolve()),
            filename=filename.replace("/", "_").replace("\\", "_"),
            sha256=sha256,
            size_bytes=len(content),
        )

    def exists(self, path: str) -> bool:
        return Path(path).is_file()

    def delete(self, path: str) -> None:
        try:
            Path(path).unlink(missing_ok=True)
        except OSError as error:
            raise StorageError("The file could not be deleted.") from error
