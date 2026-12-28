from __future__ import annotations

import time
from typing import Any, TypedDict

import httpx

from app.domain.errors import JobError

STATUS_REFRESH_SECONDS = 3


class JobRun(TypedDict):
    status: str
    output: Any
    run_id: str | None


class InngestJobsClient:
    def __init__(self, api_base: str) -> None:
        self._client = httpx.Client(base_url=api_base.rstrip("/"), timeout=30)

    def get_latest_run(self, event_id: str) -> JobRun:
        refresh = int(time.time()) // STATUS_REFRESH_SECONDS
        try:
            response = self._client.get(f"/events/{event_id}/runs", params={"refresh": refresh})
            response.raise_for_status()
            runs = response.json().get("data") or []
        except (httpx.HTTPError, ValueError) as error:
            raise JobError("The job status could not be retrieved.") from error

        if not runs:
            return {"status": "NotStarted", "output": None, "run_id": None}
        run = runs[0]
        return {
            "status": run.get("status") or "Unknown",
            "output": run.get("output"),
            "run_id": run.get("run_id") or run.get("id"),
        }
