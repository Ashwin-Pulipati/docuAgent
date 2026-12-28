from __future__ import annotations

import json
from collections.abc import Callable, Sequence

from app.rag.passages import Passage
from app.rag.steps import Inference


def passage(text: str, number: int = 0, *, page: int = 1, source: str = "a.pdf") -> Passage:
    return Passage(
        chunk_id=f"{source}-{number}",
        doc_id=source,
        source=source,
        text=text,
        page_number=page,
        chunk_index=number,
        score=0.0,
    )


class ScriptedSteps:
    def __init__(self, responses: dict[str, object]) -> None:
        self.responses = responses
        self.inferences: list[Inference] = []
        self.tasks: list[str] = []

    async def run[ResultT](self, step_id: str, task: Callable[[], ResultT]) -> ResultT:
        self.tasks.append(step_id)
        return task()

    async def infer(self, inference: Inference) -> str:
        self.inferences.append(inference)
        response = next(
            value
            for prefix, value in self.responses.items()
            if inference.step_id.startswith(prefix)
        )
        return response if isinstance(response, str) else json.dumps(response)

    async def infer_all(self, inferences: Sequence[Inference]) -> list[str]:
        return [await self.infer(inference) for inference in inferences]

    def prompt(self, step_id: str) -> str:
        return next(item.prompt for item in self.inferences if item.step_id == step_id)
