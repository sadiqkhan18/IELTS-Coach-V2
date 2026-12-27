"""Leakage-safe, research-only early-warning helpers.

This module is deliberately independent of application routes and databases.
It defines the Phase 02 cutoff, the activity feature allowlist, eligibility
rules, and deterministic chronological/student-disjoint partitioning.
"""

from __future__ import annotations

import hashlib
from typing import Any

import pandas as pd


CUTOFF_DAY = 30
TARGET_COLUMN = "at_risk"
GROUP_COLUMN = "student_group"
FEATURE_COLUMNS = (
    "total_vle_clicks",
    "active_learning_days",
    "average_clicks_per_active_day",
    "distinct_learning_resources",
    "recent_7d_clicks",
    "recent_14d_clicks",
    "recent_7d_active_days",
    "activity_consistency",
    "last_eligible_activity_day",
    "days_inactive_before_cutoff",
    "recent_click_share",
    "recent_to_early_click_ratio",
    "has_eligible_activity",
)
FORBIDDEN_MODEL_COLUMNS = {
    "id_student",
    "student_group",
    "code_module",
    "code_presentation",
    "final_result",
    "date_unregistration",
    "gender",
    "age_band",
    "disability",
    "region",
    "highest_education",
    "imd_band",
    "withdrawal_day",
    "final_exam_score",
    "score",
    "assessment_score",
    "assessment_score_proxy",
    "post_cutoff_activity",
}
PRESENTATION_ORDER = {"2013B": 0, "2013J": 1, "2014B": 2, "2014J": 3}
PRODUCTION_ACTIVATION = False


def pseudonymize_student(student_id: int) -> str:
    return hashlib.sha256(f"oulad-phase02-student:{int(student_id)}".encode("utf-8")).hexdigest()[:16]


def presentation_key(value: str) -> tuple[int, int, str]:
    text = str(value)
    year = int(text[:4]) if text[:4].isdigit() else 9999
    season = 0 if text.endswith("B") else 1
    return year, season, text


def eligible_activity_rows(frame: pd.DataFrame, cutoff_day: int = CUTOFF_DAY) -> pd.DataFrame:
    """Return only events strictly before the presentation-relative cutoff."""

    if "date" not in frame.columns:
        raise ValueError("activity frame requires a date column")
    dates = pd.to_numeric(frame["date"], errors="coerce")
    return frame.loc[dates.notna() & (dates < cutoff_day)].copy()


def eligible_population(frame: pd.DataFrame, cutoff_day: int = CUTOFF_DAY) -> tuple[pd.DataFrame, int]:
    """Exclude learners already unregistered before the prediction cutoff."""

    if "date_unregistration" not in frame.columns:
        raise ValueError("population frame requires date_unregistration")
    dates = pd.to_numeric(frame["date_unregistration"], errors="coerce")
    withdrawn_before_cutoff = dates.notna() & (dates < cutoff_day)
    return frame.loc[~withdrawn_before_cutoff].copy(), int(withdrawn_before_cutoff.sum())


def validate_model_inputs(frame: pd.DataFrame) -> None:
    missing = sorted(set(FEATURE_COLUMNS) - set(frame.columns))
    if missing:
        raise ValueError(f"missing approved activity features: {missing}")
    present_forbidden = sorted(FORBIDDEN_MODEL_COLUMNS & set(frame.columns))
    if present_forbidden:
        raise ValueError(f"forbidden columns are present in the model input frame: {present_forbidden}")


def split_chronologically_student_disjoint(frame: pd.DataFrame) -> tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame, dict[str, Any]]:
    """Keep each pseudonymous learner in the earliest presentation observed."""

    required = {GROUP_COLUMN, "code_presentation"}
    missing = sorted(required - set(frame.columns))
    if missing:
        raise ValueError(f"split frame missing columns: {missing}")
    presentations = sorted(frame["code_presentation"].astype(str).unique(), key=presentation_key)
    if presentations != ["2013B", "2013J", "2014B", "2014J"]:
        raise ValueError(f"unexpected OULAD presentation order: {presentations}")
    order = {value: index for index, value in enumerate(presentations)}
    working = frame.copy()
    working["_presentation_order"] = working["code_presentation"].map(order)
    first_order = working.groupby(GROUP_COLUMN)["_presentation_order"].transform("min")
    working["_first_presentation_order"] = first_order
    train = working[(working["_presentation_order"] <= 1) & (working["_first_presentation_order"] == working["_presentation_order"])].copy()
    validation = working[(working["_presentation_order"] == 2) & (working["_first_presentation_order"] == 2)].copy()
    holdout = working[(working["_presentation_order"] == 3) & (working["_first_presentation_order"] == 3)].copy()
    for part in (train, validation, holdout):
        part.drop(columns=["_presentation_order", "_first_presentation_order"], inplace=True)
    groups = [set(part[GROUP_COLUMN]) for part in (train, validation, holdout)]
    overlap = (groups[0] & groups[1]) | (groups[0] & groups[2]) | (groups[1] & groups[2])
    if overlap:
        raise AssertionError("student-disjoint split failed")
    if not (max(train["code_presentation"].map(order)) < min(validation["code_presentation"].map(order)) < min(holdout["code_presentation"].map(order))):
        raise AssertionError("chronological split ordering failed")
    metadata = {
        "presentation_order": presentations,
        "train_presentations": ["2013B", "2013J"],
        "validation_presentations": ["2014B"],
        "holdout_presentations": ["2014J"],
        "student_assignment_rule": "keep each pseudonymous learner only in their earliest observed presentation",
        "student_overlap_count": 0,
        "rows": {"train": int(len(train)), "validation": int(len(validation)), "holdout": int(len(holdout))},
        "students": {"train": int(train[GROUP_COLUMN].nunique()), "validation": int(validation[GROUP_COLUMN].nunique()), "holdout": int(holdout[GROUP_COLUMN].nunique())},
    }
    return train, validation, holdout, metadata
