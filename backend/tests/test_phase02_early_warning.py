from __future__ import annotations

import pandas as pd
import pytest
from sklearn.linear_model import LogisticRegression

from app.ml.early_warning import (
    CUTOFF_DAY,
    FEATURE_COLUMNS,
    eligible_activity_rows,
    eligible_population,
    pseudonymize_student,
    PRODUCTION_ACTIVATION,
    split_chronologically_student_disjoint,
    validate_model_inputs,
)
from scripts.train_early_warning_day30 import make_pipeline


def feature_frame(rows: list[dict[str, object]]) -> pd.DataFrame:
    base = {column: 0.0 for column in FEATURE_COLUMNS}
    return pd.DataFrame([{**base, **row} for row in rows])


def test_day_30_and_post_cutoff_activity_are_excluded() -> None:
    frame = pd.DataFrame({"date": [29, 30, 31], "sum_click": [1, 2, 3]})

    eligible = eligible_activity_rows(frame, CUTOFF_DAY)

    assert eligible["date"].tolist() == [29]


def test_unverified_future_scores_are_not_model_features() -> None:
    frame = feature_frame([{}]).assign(score=[70.0])

    with pytest.raises(ValueError, match="forbidden columns"):
        validate_model_inputs(frame)


def test_demographics_and_outcomes_are_not_model_features() -> None:
    frame = feature_frame([{}]).assign(gender=["M"], final_result=["Fail"])

    with pytest.raises(ValueError, match="forbidden columns"):
        validate_model_inputs(frame)


def test_pre_cutoff_withdrawals_are_excluded_but_day_30_is_not() -> None:
    frame = pd.DataFrame({"student_group": ["a", "b", "c"], "date_unregistration": [29, 30, None]})

    eligible, removed = eligible_population(frame, CUTOFF_DAY)

    assert removed == 1
    assert eligible["student_group"].tolist() == ["b", "c"]


def test_student_disjoint_chronological_split_is_deterministic() -> None:
    rows = []
    for student, presentations in {
        "repeat": ["2013B", "2014J"],
        "train": ["2013J"],
        "validation": ["2014B"],
        "holdout": ["2014J"],
    }.items():
        for presentation in presentations:
            rows.append({"student_group": student, "code_presentation": presentation, "at_risk": 0, **{column: 0.0 for column in FEATURE_COLUMNS}})
    frame = pd.DataFrame(rows)

    train, validation, holdout, metadata = split_chronologically_student_disjoint(frame)

    assert metadata["student_overlap_count"] == 0
    assert "repeat" in set(train.student_group)
    assert "repeat" not in set(holdout.student_group)
    assert set(validation.code_presentation) == {"2014B"}
    assert set(holdout.code_presentation) == {"2014J"}
    assert pseudonymize_student(123) == pseudonymize_student(123)


def test_preprocessing_is_fitted_on_training_rows_only() -> None:
    train = feature_frame([{"total_vle_clicks": 2.0}, {"total_vle_clicks": 4.0}])
    holdout = feature_frame([{"total_vle_clicks": 999.0}])
    pipeline = make_pipeline(LogisticRegression(max_iter=100, random_state=42))

    pipeline.fit(train, pd.Series([0, 1]))

    imputer = pipeline.named_steps["preprocess"].named_transformers_["activity"].named_steps["imputer"]
    assert imputer.statistics_[0] == 3.0
    assert float(holdout.iloc[0]["total_vle_clicks"]) == 999.0


def test_research_model_activation_remains_disabled() -> None:
    assert PRODUCTION_ACTIVATION is False
