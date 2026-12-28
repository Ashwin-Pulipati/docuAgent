from __future__ import annotations

import base64
import logging

from openai import AsyncOpenAI, OpenAIError

logger = logging.getLogger(__name__)

DESCRIBE_PROMPT = (
    "Describe this image in detail. Extract any text, data points from plots, or key information "
    "visible. If it's just a decorative element, ignore it."
)


class VisionService:
    def __init__(self, api_key: str, model: str) -> None:
        self.client = AsyncOpenAI(api_key=api_key)
        self.model = model

    async def describe_image(self, image: bytes, extension: str) -> str:
        encoded = base64.b64encode(image).decode("ascii")
        media_type = "jpeg" if extension == "jpg" else extension
        try:
            response = await self.client.chat.completions.create(
                model=self.model,
                messages=[
                    {
                        "role": "user",
                        "content": [
                            {"type": "text", "text": DESCRIBE_PROMPT},
                            {
                                "type": "image_url",
                                "image_url": {"url": f"data:image/{media_type};base64,{encoded}"},
                            },
                        ],
                    }
                ],
                max_tokens=1000,
            )
        except OpenAIError:
            logger.exception("Image description failed")
            return ""
        return response.choices[0].message.content or ""
