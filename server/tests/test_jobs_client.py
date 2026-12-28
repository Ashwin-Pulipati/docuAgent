import httpx

from app.services import jobs_client
from app.services.jobs_client import InngestJobsClient


def test_status_requests_bypass_the_cache_at_a_limited_rate(monkeypatch):
    urls: list[str] = []

    def respond(request: httpx.Request) -> httpx.Response:
        urls.append(str(request.url))
        return httpx.Response(200, json={"data": [{"status": "Failed", "run_id": "r1"}]})

    client = InngestJobsClient("http://inngest/v1")
    client._client = httpx.Client(
        base_url="http://inngest/v1", transport=httpx.MockTransport(respond)
    )
    for now in (300, 302, 303):
        monkeypatch.setattr(jobs_client.time, "time", lambda now=now: now)
        assert client.get_latest_run("e1")["status"] == "Failed"
    assert urls[0] == urls[1] != urls[2]
