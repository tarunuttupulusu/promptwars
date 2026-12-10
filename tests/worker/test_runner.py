import pytest

from services.worker.app.runner import InMemoryJobStore, OutboxDispatcher, WorkflowJob, retry_delay, run_with_retry


def test_stale_row_version_is_discarded():
    store = InMemoryJobStore()
    job = WorkflowJob("job-1", "report", "report-1", None, 4, 4, dedupe_key="report-1:4")
    store.add(job)
    assert store.stale_discover(job, 5) if hasattr(store, "stale_discover") else store.stale_discard(job, 5)


def test_transient_retry_succeeds_with_bounded_attempts(monkeypatch):
    calls = {"count": 0}

    def operation():
        calls["count"] += 1
        if calls["count"] < 3:
            raise TimeoutError("provider timeout")
        return "ok"

    monkeypatch.setattr("services.worker.app.runner.time.sleep", lambda _: None)
    success, value = run_with_retry(operation, max_attempts=3)
    assert success and value == "ok" and calls["count"] == 3


def test_retry_uses_exponential_limit():
    assert retry_delay(1) >= 1
    assert retry_delay(10) <= 9


def test_outbox_deduplication():
    sent = []
    dispatcher = OutboxDispatcher(lambda key, payload: sent.append((key, payload)) or True)
    assert dispatcher.dispatch("match:1", {"safe": "payload"})
    assert dispatcher.dispatch("match:1", {"safe": "payload"})
    assert len(sent) == 1


def test_email_failure_leaves_match_and_retries(monkeypatch):
    attempts = {"count": 0}

    def flaky(key, payload):
        attempts["count"] += 1
        if attempts["count"] == 1:
            raise ConnectionError("delivery unavailable")
        return True

    dispatcher = OutboxDispatcher(flaky)
    assert not dispatcher.dispatch("match:retry", {"safe": "payload"})
    assert dispatcher.dispatch("match:retry", {"safe": "payload"})
    assert attempts["count"] == 2
