from __future__ import annotations

import logging
from io import BytesIO

import clamd

from app.domain.errors import MalwareDetectedError, ScannerUnavailableError

logger = logging.getLogger(__name__)


class FileScanner:
    def __init__(self, *, host: str, port: int, enabled: bool) -> None:
        self.enabled = enabled
        self._host = host
        self._port = port

    def scan(self, filename: str, content: bytes) -> None:
        if not self.enabled:
            return

        try:
            client = clamd.ClamdNetworkSocket(host=self._host, port=self._port, timeout=30)
            result = client.instream(BytesIO(content)) or {}
            status, signature = result["stream"]
        except Exception as error:
            logger.exception("Malware scan failed for %s", filename)
            raise ScannerUnavailableError(
                "The malware scanner is unavailable. Please try again shortly."
            ) from error

        if status == "FOUND":
            logger.error("Malware detected in %s: %s", filename, signature)
            raise MalwareDetectedError(f"Malware detected in {filename}. Upload rejected.")
        if status != "OK":
            logger.error("Unexpected scan status for %s: %s", filename, status)
            raise ScannerUnavailableError(f"{filename} could not be scanned. Please try again.")
