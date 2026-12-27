"""Bounded, process-local MFA alignment jobs.

MFA is optional timing evidence, not a prerequisite for transcript feedback.
Jobs are intentionally process-local so a single Uvicorn process owns the one
MFA worker and its subprocesses. A job polled after a process restart reports
``interrupted`` instead of pretending that work completed.
"""

from __future__ import annotations

from concurrent.futures import Future, ThreadPoolExecutor
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from pathlib import Path
from threading import RLock
from uuid import uuid4

from app.config import get_settings
from app.speech.mfa_service import MFAAlignmentError, MFAAlignmentTimeout, MFAService


class AlignmentJobBusy(RuntimeError):
    """Raised when the bounded MFA queue has no capacity."""


class AlignmentJobNotFound(KeyError):
    """Raised when a job cannot be found in this process."""


class AlignmentJobForbidden(PermissionError):
    """Raised when a student attempts to access another student's job."""


@dataclass
class _AlignmentJob:
    job_id: str
    user_id: int
    skill: str
    audio_path: Path
    reference_text: str
    created_at: datetime
    updated_at: datetime
    expires_at: datetime
    status: str = "queued"
    result: dict[str, object] | None = None
    error: str | None = None
    cancellation_requested: bool = False
    future: Future[object] | None = None


class AlignmentJobManager:
    """Keep optional alignment bounded and observable without extra workers."""

    def __init__(self, max_workers: int = 1, max_jobs: int = 8, ttl_seconds: int = 900) -> None:
        settings = get_settings()
        self.max_workers = max(1, min(max_workers, settings.mfa_max_concurrency))
        self.max_jobs = max(1, max_jobs)
        self.ttl_seconds = max(60, ttl_seconds)
        self.instance_id = uuid4().hex[:12]
        self._executor = ThreadPoolExecutor(max_workers=self.max_workers, thread_name_prefix="ielts-mfa")
        self._jobs: dict[str, _AlignmentJob] = {}
        self._lock = RLock()
        self._shutdown = False

    def _now(self) -> datetime:
        return datetime.now(timezone.utc)

    def _cleanup_locked(self, now: datetime | None = None) -> None:
        current = now or self._now()
        expired = [job_id for job_id, job in self._jobs.items() if job.expires_at <= current and (job.future is None or job.future.done())]
        for job_id in expired:
            self._jobs.pop(job_id, None)

    def _active_count_locked(self) -> int:
        return sum(1 for job in self._jobs.values() if job.status in {"queued", "running"})

    def submit(self, user_id: int, skill: str, audio_path: Path, reference_text: str) -> str:
        with self._lock:
            if self._shutdown:
                raise AlignmentJobBusy("Detailed alignment is unavailable while the service is shutting down")
            self._cleanup_locked()
            if self._active_count_locked() >= self.max_jobs:
                raise AlignmentJobBusy("Detailed alignment is busy; transcript feedback is available and you can retry alignment shortly")
            now = self._now()
            job_id = f"align-{self.instance_id}-{uuid4().hex}"
            job = _AlignmentJob(
                job_id=job_id,
                user_id=user_id,
                skill=skill,
                audio_path=audio_path,
                reference_text=reference_text,
                created_at=now,
                updated_at=now,
                expires_at=now + timedelta(seconds=self.ttl_seconds),
            )
            self._jobs[job_id] = job
            job.future = self._executor.submit(self._run, job_id)
            return job_id

    def _run(self, job_id: str) -> None:
        with self._lock:
            job = self._jobs.get(job_id)
            if job is None:
                return
            if job.cancellation_requested:
                job.status = "cancelled"
                job.updated_at = self._now()
                return
            job.status = "running"
            job.updated_at = self._now()
            audio_path = job.audio_path
            reference_text = job.reference_text
        try:
            result = MFAService().align_known_text(
                audio_path,
                reference_text,
                get_settings().mfa_request_timeout_seconds,
            )
        except MFAAlignmentTimeout as exc:
            status = "timeout"
            error = str(exc)
            result = None
        except MFAAlignmentError as exc:
            status = "failed"
            error = str(exc)
            result = None
        except Exception:
            status = "failed"
            error = "Detailed alignment failed unexpectedly"
            result = None
        else:
            status = "completed"
            error = None
        with self._lock:
            job = self._jobs.get(job_id)
            if job is None:
                return
            job.updated_at = self._now()
            if job.cancellation_requested and status in {"completed", "failed", "timeout"}:
                job.status = "cancelled"
                job.error = "Alignment cancellation was requested; the running MFA process was allowed to clean up safely"
                job.result = None
            else:
                job.status = status
                job.error = error
                job.result = result

    def _get_owned_locked(self, job_id: str, user_id: int) -> _AlignmentJob:
        self._cleanup_locked()
        job = self._jobs.get(job_id)
        if job is None:
            if job_id.startswith("align-") and not job_id.startswith(f"align-{self.instance_id}-"):
                raise AlignmentJobNotFound("Alignment job was interrupted by a backend restart")
            raise AlignmentJobNotFound("Alignment job was not found or has expired")
        if job.user_id != user_id:
            raise AlignmentJobForbidden("Alignment job does not belong to this student")
        return job

    @staticmethod
    def _serialize(job: _AlignmentJob) -> dict[str, object]:
        return {
            "job_id": job.job_id,
            "skill": job.skill,
            "status": job.status,
            "created_at": job.created_at,
            "updated_at": job.updated_at,
            "expires_at": job.expires_at,
            "result": job.result,
            "error": job.error,
            "cancellation_requested": job.cancellation_requested,
        }

    def get(self, job_id: str, user_id: int) -> dict[str, object]:
        with self._lock:
            return self._serialize(self._get_owned_locked(job_id, user_id))

    def cancel(self, job_id: str, user_id: int) -> dict[str, object]:
        with self._lock:
            job = self._get_owned_locked(job_id, user_id)
            if job.status in {"queued", "running"}:
                job.cancellation_requested = True
                if job.future and job.future.cancel():
                    job.status = "cancelled"
                job.updated_at = self._now()
            return self._serialize(job)

    def shutdown(self) -> None:
        with self._lock:
            if self._shutdown:
                return
            self._shutdown = True
            for job in self._jobs.values():
                job.cancellation_requested = True
            # MFA owns a subprocess and temporary files. Let the single
            # bounded worker finish cleanup before the application exits.
            self._executor.shutdown(wait=True, cancel_futures=True)


_settings = get_settings()
alignment_jobs = AlignmentJobManager(
    max_workers=_settings.mfa_max_concurrency,
    max_jobs=_settings.alignment_job_max_pending,
    ttl_seconds=_settings.alignment_job_ttl_seconds,
)
