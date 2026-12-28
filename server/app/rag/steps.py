from __future__ import annotations

from collections.abc import Callable, Sequence
from dataclasses import dataclass
from typing import Any, Protocol

from app.rag.prompts import JSON_ONLY_SYSTEM_PROMPT


@dataclass(frozen=True)
class Inference:
    step_id: str
    prompt: str
    max_tokens: int
    temperature: float = 0

    def body(self) -> dict[str, Any]:
        return {
            "temperature": self.temperature,
            "max_tokens": self.max_tokens,
            "response_format": {"type": "json_object"},
            "messages": [
                {"role": "system", "content": JSON_ONLY_SYSTEM_PROMPT},
                {"role": "user", "content": self.prompt},
            ],
        }


class StepRunner(Protocol):
    async def run[ResultT](self, step_id: str, task: Callable[[], ResultT]) -> ResultT: ...

    async def infer(self, inference: Inference) -> str: ...

    async def infer_all(self, inferences: Sequence[Inference]) -> list[str]: ...
