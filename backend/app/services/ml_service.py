"""Read-only ML capability and artifact status reporting."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any
from functools import lru_cache

from app.config import get_settings
from app.ml.pipeline import ALGORITHM_SPECS, optional_dependencies_available
from app.ml.validation import activation_gate
from app.ml.dataset import SKILL_CODES, build_training_rows
from app.models.practice_session import PracticeSession
from app.services.research_integration_service import build_phase06_research_sections


class MLService:
    def __init__(self) -> None:
        self.settings = get_settings()

    def status(self) -> dict[str, Any]:
        artifact_directory = Path(self.settings.ml_artifact_directory)
        manifest_path = artifact_directory / "manifest.json"
        manifest: dict[str, Any] | None = None
        if manifest_path.is_file():
            try:
                parsed = json.loads(manifest_path.read_text(encoding="utf-8"))
                if isinstance(parsed, dict) and parsed.get("phase") == "10":
                    manifest = parsed
            except (OSError, json.JSONDecodeError):
                manifest = None
        dependencies = optional_dependencies_available()
        expected_artifacts = [artifact_directory / f"{name}.joblib" for name in ("linear_regression", "random_forest_regressor", "logistic_regression", "decision_tree_classifier", "kmeans")]
        artifacts_complete = bool(manifest) and all(path.is_file() for path in expected_artifacts)
        activated, gate_reasons = activation_gate(manifest, artifact_directory)
        if artifacts_complete and activated:
            capability = "trained"
            message = "Phase 10 artifacts are present with recorded holdout metrics. Predictions remain separate from LLM feedback and rule-based scoring."
        elif manifest:
            capability = "dataset_configured"
            message = "Phase 10 artifacts are not activation-ready; predictions remain disabled. " + "; ".join(gate_reasons)
        elif self.settings.ml_dataset_path:
            capability = "dataset_configured"
            message = "A real dataset path is configured, but no evaluated Phase 10 artifact manifest is available. Run the export and training commands."
        else:
            capability = "unavailable"
            message = "No real ML dataset or evaluated artifact is configured. No prediction is being made."
        return {
            "phase": "10", "capability": capability, "dataset_configured": bool(self.settings.ml_dataset_path),
            "artifact_directory": str(artifact_directory), "dependencies": dependencies,
            "algorithms": [spec.__dict__ for spec in ALGORITHM_SPECS], "manifest": manifest, "message": message,
        }

    def predict_for_user(self, sessions: list[PracticeSession], target_band: float, skill: str) -> dict[str, Any]:
        scored = [session for session in sessions if session.skill == skill and session.score is not None]
        if len(scored) < 2:
            return {
                "capability": "insufficient_data", "skill": skill, "predicted_score": None,
                "readiness_probability": None, "learner_cluster": None,
                "recommendations": [f"Complete at least two scored {skill} sessions before predictive analysis is attempted."],
                "message": "Insufficient personal history; no prediction was made.", "dataset_hash": None,
            }
        rows = build_training_rows(scored, {int(scored[0].user_id): target_band})
        latest = rows[-1] if rows else None
        if latest is None:
            return {
                "capability": "insufficient_data", "skill": skill, "predicted_score": None,
                "readiness_probability": None, "learner_cluster": None,
                "recommendations": [f"Complete another scored {skill} session to establish a trend."],
                "message": "Insufficient personal history; no prediction was made.", "dataset_hash": None,
            }
        recommendations = ["Keep practising consistently and review the evidence from your most recent attempt."]
        if float(latest["prior_recent_score"]) < target_band:
            recommendations.insert(0, f"Focus on {skill} practice because your latest scored result is below your target band.")
        status = self.status()
        if status["capability"] != "trained":
            return {
                "capability": "rule_based", "skill": skill, "predicted_score": None,
                "readiness_probability": None, "learner_cluster": None,
                "recommendations": recommendations,
                "message": "No validated model artifact is active; showing rule-based study guidance only.", "dataset_hash": None,
            }
        dependencies = optional_dependencies_available()
        if not all(dependencies.values()):
            return {"capability": "rule_based", "skill": skill, "predicted_score": None, "readiness_probability": None, "learner_cluster": None, "recommendations": recommendations, "message": "ML runtime dependencies are unavailable; showing rule-based study guidance only.", "dataset_hash": None}
        import joblib
        import pandas as pd
        features = pd.DataFrame([{name: latest[name] for name in status["manifest"]["feature_columns"]}])
        artifact_directory = Path(self.settings.ml_artifact_directory)
        regression = joblib.load(artifact_directory / "random_forest_regressor.joblib")
        logistic = joblib.load(artifact_directory / "logistic_regression.joblib")
        tree = joblib.load(artifact_directory / "decision_tree_classifier.joblib")
        cluster = joblib.load(artifact_directory / "kmeans.joblib")
        probability = float(logistic.predict_proba(features)[0][1]) if hasattr(logistic, "predict_proba") else None
        tree_prediction = int(tree.predict(features)[0])
        return {
            "capability": "trained", "skill": skill,
            "predicted_score": round(float(regression.predict(features)[0]), 2),
            "readiness_probability": round(probability, 4) if probability is not None else float(tree_prediction),
            "learner_cluster": int(cluster.predict(features)[0]), "recommendations": recommendations,
            "message": "Prediction is from evaluated Phase 10 artifacts and is not an official IELTS score.",
            "dataset_hash": status["manifest"].get("dataset_sha256"),
        }

    def research_status(self) -> dict[str, Any]:
        """Expose small, recorded research summaries without loading artifacts."""
        root = Path(__file__).resolve().parents[3]
        oulad = _read_json(root / "datasets/research/oulad/reports/oulad_training_results.json")
        speech_baseline = _read_json(root / "datasets/research/speechocean762/reports/speechocean762_pronunciation_results.json")
        speech_wav2vec = _read_json(root / "datasets/research/speechocean762/reports/speechocean762_wav2vec2_results.json")
        status = self.status()
        _activated, gate_reasons = activation_gate(status.get("manifest"), Path(self.settings.ml_artifact_directory))
        oulad_models = []
        for name, model in (oulad.get("models") or {}).items():
            test = model.get("test") if isinstance(model, dict) else {}
            oulad_models.append({"name": name.replace("_", " ").title(), "status": "Research only", "dataset": "UCI OULAD", "target": str(oulad.get("target") or "studentInfo.final_result"), "metrics": {key: value for key, value in (test or {}).items() if isinstance(value, (int, float))}, "limitations": ["Academic course outcome classification, not IELTS band prediction."]})
        baseline_models = []
        baseline_levels = speech_baseline.get("levels") or []
        for level in baseline_levels:
            total = ((level.get("targets") or {}).get("total") or {}).get("ridge_test") or {}
            if total:
                baseline_models.append({"name": f"Acoustic Ridge ({level.get('level', 'unknown')})", "status": "Research only", "dataset": "SpeechOcean762", "target": "human pronunciation ratings", "metrics": {key: value for key, value in total.items() if isinstance(value, (int, float))}, "limitations": list(speech_baseline.get("limitations") or [])[:3]})
        wav_models = []
        for level in (speech_wav2vec.get("levels") or []):
            metrics = level.get("test") or {}
            if metrics:
                wav_models.append({"name": f"Frozen Wav2Vec2 + Ridge ({level.get('level', 'unknown')})", "status": "Research only", "dataset": "SpeechOcean762", "target": "human pronunciation ratings", "metrics": {key: value for key, value in metrics.items() if isinstance(value, (int, float))}, "limitations": list(speech_wav2vec.get("limitations") or [])[:3]})
        phase06 = build_phase06_research_sections()
        return {
            "production_capability": status["capability"],
            "production_message": status["message"],
            "algorithms": [{"name": item.name, "task": item.task, "purpose": item.purpose} for item in ALGORITHM_SPECS],
            "gate_reasons": gate_reasons,
            "oulad": {"title": "OULAD research", "status": "Research only", "dataset": "UCI Open University Learning Analytics Dataset", "target": str(oulad.get("target") or "studentInfo.final_result"), "models": oulad_models, "metrics": {"cutoff_day": oulad.get("cutoff_day"), "dataset_rows": 32593, "validation": "student-disjoint and chronological holdout"}, "limitations": list(oulad.get("limitations") or [])[:5] or ["OULAD outcomes are not IELTS bands and are not connected to production prediction."]},
            "speechocean762": {"title": "SpeechOcean762 research", "status": "Research only; pronunciation scoring disabled", "dataset": "SpeechOcean762", "target": "human pronunciation ratings", "models": baseline_models + wav_models[:3], "metrics": {"official_labelled_utterances": 5000, "unreferenced_recordings_excluded": speech_baseline.get("unreferenced_recordings_excluded", 245), "mfa_alignment_only": True}, "limitations": list(speech_wav2vec.get("limitations") or speech_baseline.get("limitations") or [])[:6] or ["Independent Pakistani English validation is required."]},
            **phase06,
        }


@lru_cache(maxsize=8)
def _read_json(path: Path) -> dict[str, Any]:
    try:
        parsed = json.loads(path.read_text(encoding="utf-8"))
        return parsed if isinstance(parsed, dict) else {}
    except (OSError, json.JSONDecodeError):
        return {}
