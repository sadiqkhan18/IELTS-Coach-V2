from __future__ import annotations

import time

import pytest

from app.services.alignment_jobs import AlignmentJobManager, AlignmentJobNotFound
from app.speech.mfa_service import MFAService


def test_alignment_job_completes_without_blocking_the_submitter(monkeypatch, tmp_path) -> None:
    audio_path = tmp_path / "practice.wav"
    audio_path.write_bytes(b"audio")
    monkeypatch.setattr(
        MFAService,
        "align_known_text",
        lambda _self, _audio, _reference, _timeout: {
            "method": "montreal_forced_aligner",
            "alignment_only": True,
            "phoneme_level": False,
            "phoneme_correctness_available": False,
            "words": [],
            "phonemes": [],
            "message": "test alignment",
        },
    )
    manager = AlignmentJobManager(max_workers=1, max_jobs=1, ttl_seconds=60)
    try:
        started = time.perf_counter()
        job_id = manager.submit(7, "reading", audio_path, "A short reference")
        assert time.perf_counter() - started < 0.2
        for _ in range(40):
            result = manager.get(job_id, 7)
            if result["status"] == "completed":
                break
            time.sleep(0.01)
        assert result["status"] == "completed"
        assert result["result"]["message"] == "test alignment"
    finally:
        manager.shutdown()


def test_alignment_job_is_user_scoped_and_restart_is_explicit() -> None:
    manager = AlignmentJobManager(max_workers=1, max_jobs=1, ttl_seconds=60)
    try:
        with pytest.raises(AlignmentJobNotFound, match="interrupted by a backend restart"):
            manager.get("align-previous-process-123", 7)
    finally:
        manager.shutdown()
