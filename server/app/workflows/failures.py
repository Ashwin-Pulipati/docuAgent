from __future__ import annotations

import logging
from collections.abc import Iterator
from contextlib import contextmanager

import inngest
from openai import APIError, AuthenticationError, PermissionDeniedError

logger = logging.getLogger(__name__)

QUOTA_ERROR_TYPE = "insufficient_quota"
ACCOUNT_ERROR_MESSAGE = "OpenAI rejected the request. Check the API key and account credits."


@contextmanager
def fail_fast_on_account_errors() -> Iterator[None]:
    try:
        yield
    except APIError as error:
        is_account_error = (
            isinstance(error, AuthenticationError | PermissionDeniedError)
            or error.type == QUOTA_ERROR_TYPE
        )
        if not is_account_error:
            raise
        logger.error("%s %s", ACCOUNT_ERROR_MESSAGE, error)
        raise inngest.NonRetriableError(ACCOUNT_ERROR_MESSAGE) from error
