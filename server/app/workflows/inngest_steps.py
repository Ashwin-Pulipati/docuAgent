from __future__ import annotations

import asyncio
from collections.abc import Callable, Sequence
from functools import partial
from typing import Any, cast

import inngest
from inngest.experimental import ai

from app.rag.steps import Inference
from app.settings import settings
from app.workflows.failures import fail_fast_on_account_errors

adapter = ai.openai.Adapter(auth_key=settings.openai_api_key, model=settings.chat_model)


class InngestSteps:
    def __init__(self, ctx: inngest.Context) -> None:
        self.ctx = ctx

    async def run[ResultT](self, step_id: str, task: Callable[[], ResultT]) -> ResultT:
        def guarded() -> ResultT:
            with fail_fast_on_account_errors():
                return task()

        async def in_thread() -> Any:
            return await asyncio.to_thread(guarded)

        return cast(ResultT, await self.ctx.step.run(step_id, in_thread))

    async def infer(self, inference: Inference) -> str:
        response = await self.ctx.step.ai.infer(
            inference.step_id, adapter=adapter, body=inference.body()
        )
        return cast(dict[str, Any], response)["choices"][0]["message"]["content"] or ""

    async def infer_all(self, inferences: Sequence[Inference]) -> list[str]:
        return list(
            await self.ctx.group.parallel(tuple(partial(self.infer, item) for item in inferences))
        )
