from unittest.mock import MagicMock

import inngest
import pytest
from openai import AuthenticationError, RateLimitError

from app.workflows.failures import fail_fast_on_account_errors


def response(status_code: int) -> MagicMock:
    return MagicMock(status_code=status_code, headers={})


@pytest.mark.parametrize(
    "error",
    [
        RateLimitError("no credits", response=response(429), body={"type": "insufficient_quota"}),
        AuthenticationError("bad key", response=response(401), body=None),
    ],
)
def test_account_errors_are_not_retried(error: Exception) -> None:
    with pytest.raises(inngest.NonRetriableError), fail_fast_on_account_errors():
        raise error


def test_temporary_rate_limits_stay_retriable() -> None:
    error = RateLimitError("slow down", response=response(429), body={"type": "requests"})
    with pytest.raises(RateLimitError), fail_fast_on_account_errors():
        raise error
