"""Opt-in end-to-end MFA test for a permission-cleared known-text recording."""

import os
from pathlib import Path

import pytest

from app.speech.mfa_service import MFAService


def test_real_mfa_alignment_for_permission_cleared_recording() -> None:
    audio_value = os.environ.get("IELTS_MFA_TEST_AUDIO", "").strip()
    reference_text = os.environ.get("IELTS_MFA_TEST_REFERENCE_TEXT", "").strip()
    if not audio_value or not reference_text:
        pytest.skip("Set IELTS_MFA_TEST_AUDIO and IELTS_MFA_TEST_REFERENCE_TEXT for the opt-in real MFA test")

    service = MFAService()
    if not service.status().get("phoneme_alignment_available"):
        pytest.skip("Configured MFA executable/models are not available in this test process")

    evidence = service.align_known_text(Path(audio_value), reference_text)

    assert evidence["method"] == "montreal_forced_aligner"
    assert evidence["words"]
    assert evidence["phoneme_correctness_available"] is False
