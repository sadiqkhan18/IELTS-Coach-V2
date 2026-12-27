"""Phase 06 integration helpers.

These functions deliberately expose summaries and learner-owned evidence only.
They never load a research model and never turn a research estimate into a
student-facing IELTS score.
"""

from __future__ import annotations

from datetime import date, datetime, time, timedelta, timezone
from hashlib import sha256
import csv
import io
import json
from pathlib import Path
from typing import Any
from zoneinfo import ZoneInfo

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.learning_activity_event import LearningActivityEvent
from app.models.practice_session import PracticeSession
from app.models.student_preferences import StudentPreferences
from app.models.user import User


UTC = timezone.utc
MIN_ACTIVITY_EVENTS = 2
INACTIVITY_DAYS = 7
MIN_ACTIVE_DAYS_LAST_14 = 2


def _repo_root() -> Path:
    return Path(__file__).resolve().parents[3]


def _read_json(path: Path) -> dict[str, Any]:
    try:
        value = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {}
    return value if isinstance(value, dict) else {}


def _phase06_manifest(name: str) -> dict[str, Any]:
    return _read_json(_repo_root() / "storage/models/phase06_runtime" / name / "model_manifest.json")


def _aware_utc(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=UTC)
    return value.astimezone(UTC)


def _parse_cutoff(value: datetime, zone: ZoneInfo) -> tuple[datetime, str]:
    """Interpret a naive query value in the student's configured timezone."""

    local = value.replace(tzinfo=zone) if value.tzinfo is None else value.astimezone(zone)
    return local.astimezone(UTC), local.tzname() or zone.key


def _student_zone(db: Session, user_id: int) -> tuple[str, ZoneInfo]:
    preferences = db.scalar(select(StudentPreferences).where(StudentPreferences.user_id == user_id))
    name = str(getattr(preferences, "timezone", "UTC") or "UTC")
    try:
        return name, ZoneInfo(name)
    except Exception:
        return "UTC", ZoneInfo("UTC")


def _score_available_at(record: dict[str, Any] | None) -> datetime | None:
    """Only accept scores with explicit availability metadata."""

    if not isinstance(record, dict):
        return None
    raw = record.get("score_available_at")
    if not isinstance(raw, str) or not raw.strip():
        return None
    try:
        return _aware_utc(datetime.fromisoformat(raw.replace("Z", "+00:00")))
    except ValueError:
        return None


def _event_signature(events: list[LearningActivityEvent], sessions: list[PracticeSession]) -> str:
    payload = {
        "events": [event.id for event in events],
        "sessions": [session.id for session in sessions],
    }
    return sha256(json.dumps(payload, sort_keys=True).encode("utf-8")).hexdigest()[:20]


def build_activity_support_report(db: Session, user: User, cutoff_at: datetime) -> dict[str, Any]:
    """Build a reproducible, transparent report from one owned fixed cutoff."""

    timezone_name, zone = _student_zone(db, user.id)
    cutoff_utc, _ = _parse_cutoff(cutoff_at, zone)
    events = list(db.scalars(select(LearningActivityEvent).where(
        LearningActivityEvent.user_id == user.id,
        LearningActivityEvent.occurred_at < cutoff_utc,
    ).order_by(LearningActivityEvent.occurred_at.asc())).all())
    sessions = list(db.scalars(select(PracticeSession).where(
        PracticeSession.user_id == user.id,
        PracticeSession.completed_at < cutoff_utc,
    ).order_by(PracticeSession.completed_at.asc())).all())

    scored_sessions = [session for session in sessions if session.score is not None]
    score_availability = [(session, _score_available_at(session.feedback)) for session in scored_sessions]
    eligible_scores = [session for session, available_at in score_availability if available_at is not None and available_at <= cutoff_utc]
    scores_missing_availability = [session for session, available_at in score_availability if available_at is None]
    scores_available_after_cutoff = [session for session, available_at in score_availability if available_at is not None and available_at > cutoff_utc]
    activity_times = [_aware_utc(event.occurred_at) for event in events]
    activity_times.extend(_aware_utc(session.completed_at) for session in sessions)
    activity_times.sort()
    last_activity = activity_times[-1] if activity_times else None
    cutoff_local = cutoff_utc.astimezone(zone)
    active_days = {
        moment.astimezone(zone).date()
        for moment in activity_times
        if moment >= cutoff_utc - timedelta(days=14)
    }
    active_days_count = len(active_days)
    inactivity = (cutoff_utc - last_activity).days if last_activity else None
    concerns: list[str] = []
    evidence: list[dict[str, Any]] = []
    actions: list[str] = []

    if len(events) + len(sessions) < MIN_ACTIVITY_EVENTS:
        concerns.append("INSUFFICIENT_ACTIVITY_HISTORY")
        actions.append("Complete one short practice activity so the next report has more evidence.")
    if last_activity is not None and inactivity is not None and inactivity > INACTIVITY_DAYS:
        concerns.append("RECENT_ACTIVITY_GAP")
        actions.append("Schedule a small practice session this week to rebuild a consistent routine.")
    if activity_times and active_days_count < MIN_ACTIVE_DAYS_LAST_14:
        concerns.append("LOW_ACTIVITY_FREQUENCY")
        actions.append("Spread practice across at least two days in the next fortnight.")

    if events:
        evidence.append({
            "source": "learning_activity_event",
            "statement": f"{len(events)} learner-owned activity event(s) occurred before the fixed cutoff.",
            "occurred_at": activity_times[-1],
        })
    if sessions:
        evidence.append({
            "source": "practice_session",
            "statement": f"{len(sessions)} learner-owned practice session(s) completed before the fixed cutoff.",
            "occurred_at": max(_aware_utc(item.completed_at) for item in sessions),
        })
    if not eligible_scores:
        evidence.append({
            "source": "score_availability",
            "statement": f"No score was counted: {len(scores_missing_availability)} scored session(s) have no explicit score_available_at timestamp and {len(scores_available_after_cutoff)} score(s) became available after the fixed cutoff.",
            "occurred_at": None,
        })
    else:
        evidence.append({
            "source": "score_availability",
            "statement": f"{len(eligible_scores)} score(s) had explicit availability at or before the fixed cutoff; {len(scores_missing_availability)} scored session(s) had no timestamp and {len(scores_available_after_cutoff)} became available after the cutoff.",
            "occurred_at": max(available_at for _, available_at in score_availability if available_at is not None and available_at <= cutoff_utc),
        })

    total_activity = len(events) + len(sessions)
    if total_activity < MIN_ACTIVITY_EVENTS:
        report_status = "INSUFFICIENT_EVIDENCE"
    elif concerns:
        report_status = "SUPPORT_NEEDED"
    else:
        report_status = "ON_TRACK"
    report_id = sha256(f"{user.id}|{cutoff_utc.isoformat()}|{_event_signature(events, sessions)}".encode("utf-8")).hexdigest()[:24]
    score_availability_explanation = (
        f"{len(eligible_scores)} of {len(scored_sessions)} scored session(s) are eligible. "
        f"{len(scores_missing_availability)} are missing an explicit score_available_at timestamp and "
        f"{len(scores_available_after_cutoff)} became available after the cutoff. "
        + ("This report is activity-only because no score availability was proven at the fixed cutoff." if not eligible_scores else "Scores are shown only for records whose availability was proven at the fixed cutoff.")
    )
    explanation = (
        "This is a transparent activity-support signal, not an IELTS score or a demographic risk prediction. "
        f"It uses only your own events and sessions completed before {cutoff_local.isoformat()} ({timezone_name})."
    )
    return {
        "report_id": report_id,
        "status": report_status,
        "cutoff_at": cutoff_utc,
        "cutoff_at_utc": cutoff_utc,
        "cutoff_at_local": cutoff_local,
        "cutoff_timezone": timezone_name,
        "generated_at": datetime.now(UTC),
        "immutable_cutoff": True,
        "eligible_event_count": len(events),
        "eligible_session_count": len(sessions),
        "eligible_scores_count": len(eligible_scores),
        "scored_session_count": len(scored_sessions),
        "scores_missing_availability_count": len(scores_missing_availability),
        "scores_available_after_cutoff_count": len(scores_available_after_cutoff),
        "activity_only": bool(activity_times) and not eligible_scores,
        "active_days_last_14": active_days_count,
        "last_activity_at": last_activity,
        "concerns": concerns,
        "evidence": evidence,
        "explanation": explanation,
        "score_availability_explanation": score_availability_explanation,
        "recommended_actions": list(dict.fromkeys(actions)) or ["Keep the current practice rhythm and review the next evidence-linked recommendation."],
        "score_policy": "Scores are counted only when a record includes an explicit score_available_at timestamp at or before the cutoff. Future events, sessions, and unavailable scores are excluded.",
        "research_only": False,
    }


def build_pronunciation_evidence() -> dict[str, Any]:
    root = _repo_root()
    report = _read_json(root / "storage/models/phoneme_calibration_research_v1/phase04_final_report.json")
    catalogue = _read_json(root / "storage/models/phoneme_calibration_research_v1/phoneme_practice_catalogue.json")
    entries = []
    for index, item in enumerate(catalogue.get("entries", []), start=1):
        if not isinstance(item, dict):
            continue
        entries.append({
            "id": str(item.get("phoneme") or f"phoneme-{index}"),
            "symbol": str(item.get("phoneme") or ""),
            "ipa": str(item.get("ipa") or ""),
            "instruction": str(item.get("guidance") or "Practice the sound slowly, then in a word."),
            "practice_words": [str(word) for word in item.get("practice_words", [])][:5],
            "practice_sentence": str(item.get("practice_sentence") or "Practice this sound in a complete sentence."),
            "contrasting_sounds": [str(sound) for sound in item.get("contrasting_sounds", [])][:4],
            "reference_audio_note": str(item.get("reference_audio_support") or "Use an authorized reference recording."),
            "content_status": str(item.get("content_status") or "original_editorial_practice_content"),
        })
    return {
        "assessment_status": "NOT_ENOUGH_EVIDENCE",
        "native_score": None,
        "score_range": None,
        "weakest_phonemes": [],
        "general_practice": entries,
        "explanation": "Personal weakest-phoneme ranking is withheld because the speaker-grouped calibration did not establish reliable individual evidence. These are general practice prompts, not a measured weakness list.",
        "next_steps": ["Choose a general sound from the catalogue.", "Practise the words and sentence, then record in Pronunciation Lab if you want transcript and timing feedback.", "Do not interpret the transcript/timing proxy as a phoneme correctness score."],
        "research_only": True,
        "production_activation": bool(report.get("production_activation", False)),
        "benchmark": {
            "nominal_coverage": report.get("nominal_coverage"),
            "empirical_coverage": report.get("empirical_coverage"),
            "speaker_grouped_coverage": (report.get("interval_widths") or {}).get("speaker_grouped_coverage") if isinstance(report.get("interval_widths"), dict) else None,
            "personal_ranking_reliable": bool(report.get("personal_weakest_phoneme_ranking_reliable", False)),
            "catalogue_entries": len(entries),
            "label": "SpeechOcean762 annotation-based research; not a production model prediction",
        },
    }


def _csv_metrics(path: Path, selected_model: str) -> dict[str, float | int | str | None]:
    try:
        rows = list(csv.DictReader(io.StringIO(path.read_text(encoding="utf-8"))))
    except OSError:
        return {}
    for row in rows:
        if row.get("model") == selected_model or row.get("name") == selected_model:
            result: dict[str, float | int | str | None] = {}
            for key, value in row.items():
                if key in {"model", "name"} or value in {None, ""}:
                    continue
                try:
                    result[key] = float(value)
                except (TypeError, ValueError):
                    result[key] = value
            return result
    return {}


def build_writing_research_summary() -> dict[str, Any]:
    root = _repo_root()
    runtime = _phase06_manifest("writing")
    if runtime:
        comparison = runtime.get("holdout_comparison") or []
        baseline_row = next((row for row in comparison if row.get("Model") == "Mean Baseline"), {})
        return {
            "task_type": "task2", "selected_model": runtime.get("model_name", "TF-IDF Ridge"),
            "eligible_examples": int(runtime.get("eligible_records") or 0), "holdout_rows": int(runtime.get("holdout_samples") or 0),
            "metrics": {key: value for key, value in (runtime.get("holdout_metrics") or {}).items() if isinstance(value, (int, float, str))},
            "baseline_metrics": {key: value for key, value in baseline_row.items() if isinstance(value, (int, float, str))},
            "label_provenance": "publisher-labelled Task 2 research corpus; independent certified examiner provenance was not established",
            "uncertainty_status": "NOT_VALIDATED", "production_activation": False, "research_only": True, "benchmark_sample_available": bool(runtime.get("holdout_samples")),
            "limitations": [str(item) for item in runtime.get("limitations", [])][:8],
        }
    report = _read_json(root / "storage/models/writing_score_research_v1/evaluation_report.json")
    holdout = report.get("holdout_results") or {}
    selected = str(report.get("selected_model") or "compact_random_forest")
    metrics = {key: value for key, value in holdout.items() if isinstance(value, (int, float, str))}
    baseline = _csv_metrics(root / "storage/models/writing_score_research_v1/model_comparison.csv", "baseline_mean")
    return {
        "task_type": "task2",
        "selected_model": selected,
        "eligible_examples": int(report.get("eligible_rows") or 0),
        "holdout_rows": int(report.get("holdout_rows") or 0),
        "metrics": metrics,
        "baseline_metrics": baseline,
        "label_provenance": str(report.get("label_provenance") or "Human-labelled Task 2 writing research dataset; research-only summary."),
        "uncertainty_status": str((report.get("uncertainty") or {}).get("status") or "NOT_VALIDATED"),
        "production_activation": bool(report.get("production_activation", False)),
        "research_only": bool(report.get("research_only", True)),
        "benchmark_sample_available": False,
        "limitations": [str(item) for item in report.get("limitations", [])][:8],
    }


def build_phase06_research_sections() -> dict[str, Any]:
    """Return sanitized sections for the protected contextual research page."""

    root = _repo_root()
    early = _read_json(root / "storage/models/early_warning_research_v1/evaluation_report.json")
    early_holdout = ((early.get("selected_calibrated_results") or {}).get("holdout") or {})
    early_models = []
    for name, item in (early.get("holdout_results_at_0_5") or {}).items():
        metrics = item.get("metrics_at_0_5") if isinstance(item, dict) else {}
        early_models.append({"name": name, "status": "Research only", "dataset": "UCI OULAD", "target": "course outcome warning, not IELTS band", "metrics": {key: value for key, value in (metrics or {}).items() if isinstance(value, (int, float, str))}, "limitations": ["Aggregate research demonstration; not connected to learner records."]})
    pronunciation = _read_json(root / "storage/models/phoneme_assessment_research_v1/evaluation_report.json")
    calibration = _read_json(root / "storage/models/phoneme_calibration_research_v1/phase04_final_report.json")
    empirical_coverage = calibration.get("empirical_coverage")
    if isinstance(empirical_coverage, dict):
        empirical_coverage = empirical_coverage.get("marginal")
    writing = build_writing_research_summary()
    return {
        "early_warning": {"title": "Early-warning research demonstration", "status": "Research only; activation disabled", "dataset": "UCI OULAD", "target": "pre-cutoff course outcome warning, not IELTS band", "models": early_models, "metrics": {"cutoff_rule": ((early.get("cutoff") or {}).get("eligible_event_rule")), "selected_model": early.get("selected_model"), "holdout_support": early_holdout.get("support"), "precision": early_holdout.get("precision"), "recall": early_holdout.get("recall"), "f1": early_holdout.get("f1"), "false_positive_rate": early_holdout.get("false_positive_rate"), "student_overlap_count": ((early.get("split") or {}).get("student_overlap_count")), "production_activation": bool(early.get("production_activation", False))}, "limitations": ["OULAD is not IELTS-Coach learner data; demographics and future outcomes are excluded from any learner-facing support report."] + [str(item) for item in early.get("limitations", [])][:4]},
        "pronunciation": {"title": "Pronunciation research and practice catalogue", "status": "Research only; personal weakness withheld", "dataset": "SpeechOcean762", "target": "human pronunciation annotations, native 0–2 research scale", "models": [{"name": "Frozen Wav2Vec2 + Ridge", "status": "Research only", "dataset": "SpeechOcean762", "target": "human pronunciation ratings", "metrics": {key: value for key, value in (pronunciation.get("selected_holdout_metrics") or {}).items() if isinstance(value, (int, float, str))}, "limitations": ["Personal weakest-phoneme ranking is not reliable on speaker-grouped evaluation."]}], "metrics": {"catalogue_entries": len((_read_json(root / "storage/models/phoneme_calibration_research_v1/phoneme_practice_catalogue.json").get("entries") or [])), "nominal_coverage": calibration.get("nominal_coverage"), "empirical_coverage": empirical_coverage, "personal_ranking_reliable": bool(calibration.get("personal_weakest_phoneme_ranking_reliable", False)), "production_activation": bool(calibration.get("production_activation", False))}, "limitations": ["Annotation-based research is not a production prediction; transcript/timing feedback remains a proxy."]},
        "writing": {"title": "Writing Task 2 score-estimation research", "status": "Research only; live auto-scoring disabled", "dataset": "Human-labelled IELTS Task 2 writing research dataset", "target": "Task 2 labelled score, not an official IELTS result", "models": [{"name": writing["selected_model"], "status": "Research only", "dataset": "Human-labelled Task 2 writing research dataset", "target": "labelled Task 2 score", "metrics": writing["metrics"], "limitations": writing["limitations"]}], "metrics": {"eligible_examples": writing["eligible_examples"], "holdout_rows": writing["holdout_rows"], "uncertainty_status": writing["uncertainty_status"], "production_activation": writing["production_activation"]}, "limitations": writing["limitations"]},
    }

