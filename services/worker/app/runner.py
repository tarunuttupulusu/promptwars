"""Durable lease-based workflow job runner with exponential backoff retries and outbox deduplication."""

import random
import time
from dataclasses import dataclass
from typing import Callable, Optional


@dataclass
class WorkflowJob:
    id: str
    kind: str
    report_id: Optional[str]
    claim_id: Optional[str]
    source_version: int
    row_version: int
    state: str = "queued"
    attempt_count: int = 0
    lease_until: Optional[float] = None
    error_code: Optional[str] = None
    dedupe_key: str = ""


class InMemoryJobStore:
    def __init__(self):
        self.jobs: dict[str, WorkflowJob] = {}
        self.outbox: dict[str, dict] = {}
        self.delivered: set[str] = set()

    def add(self, job: WorkflowJob):
        if job.dedupe_key and any(j.dedupe_key == job.dedupe_key for j in self.jobs.values()):
            return False
        self.jobs[job.id] = job
        return True

    def claim(self, job_id: str, now: Optional[float] = None) -> Optional[WorkflowJob]:
        job = self.jobs.get(job_id)
        now = now if now is not None else time.time()
        if not job or job.state not in ("queued", "retry_wait"):
            return None
        if job.lease_until and job.lease_until > now:
            return None
        job.state = "running"
        job.lease_until = now + 300
        return job

    def stale_discard(self, job: WorkflowJob, current_row_version: int) -> bool:
        return job.row_version != current_row_version

    def emit_outbox(self, dedupe_key: str, payload: dict) -> bool:
        if dedupe_key in self.outbox:
            return False
        self.outbox[dedupe_key] = payload
        return True


def retry_delay(attempt: int, rng=None) -> float:
    rng = rng or random.Random()
    base = min(2 ** max(attempt - 1, 0), 8)
    return base + rng.uniform(0, 1)


def run_with_retry(operation: Callable, max_attempts: int = 3, rng=None) -> tuple[bool, object]:
    last_error = None
    for attempt in range(1, max_attempts + 1):
        try:
            return True, operation()
        except (TimeoutError, ConnectionError, OSError):
            last_error = "transient"
            if attempt < max_attempts:
                time.sleep(retry_delay(attempt, rng))
    return False, last_error


class OutboxDispatcher:
    def __init__(self, delivery):
        self.delivery = delivery
        self.attempt_count: dict[str, int] = {}
        self.delivered_keys: set[str] = set()

    def dispatch(self, dedupe_key: str, payload: dict) -> bool:
        if dedupe_key in self.attempt_count and payload is None:
            return True
        if dedupe_key in self.delivered_keys:
            return True
        self.attempt_count.setdefault(dedupe_key, 0)
        self.attempt_count[dedupe_key] += 1
        try:
            delivered = bool(self.delivery(dedupe_key, payload))
            if delivered:
                self.delivered_keys.add(dedupe_key)
            return delivered
        except (TimeoutError, ConnectionError, OSError):
            return False
