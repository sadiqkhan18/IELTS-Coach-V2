"""Research-only IELTS Writing Task 2 score-estimation helpers.

This module intentionally contains no application route or database integration.
It defines the audit rules, leakage-safe grouping, deterministic split helpers,
lightweight linguistic features, and inference safety rules used by the Phase 05
research script.
"""

from __future__ import annotations

import hashlib
import re
import unicodedata
from typing import Any, Iterable

import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.model_selection import GroupShuffleSplit
from sklearn.neighbors import NearestNeighbors


RESEARCH_VERSION = "writing_score_research_v1"
TASK_TYPE = "task2"
TARGET_COLUMN = "overall_band"
SCORE_MIN = 0.0
SCORE_MAX = 9.0
SCORE_STEP = 0.5
PRODUCTION_ACTIVATION = False
DATASET_SOURCE_URL = "https://huggingface.co/datasets/chillies/ielts-writing-task2-essays"
DATASET_LICENSE = "CC-BY-4.0 as declared by the dataset card; attribution required"
EXPECTED_COLUMNS = (
    "essay_id",
    "topic",
    "question",
    "essay_text",
    "gpt_advices",
    "gpt_positive_highlights",
    "overall_band",
    "task_achievement_band",
    "coherence_cohesion_band",
    "lexical_resource_band",
    "grammatical_range_band",
)
CRITERION_COLUMNS = (
    "task_achievement_band",
    "coherence_cohesion_band",
    "lexical_resource_band",
    "grammatical_range_band",
)
MODEL_INPUT_COLUMNS = ("essay_text", "word_count", "sentence_count", "paragraph_count", "avg_sentence_words", "avg_word_length", "unique_word_ratio", "comma_rate", "punctuation_rate", "repetition_rate")
TARGET_LEAKAGE_PATTERN = re.compile(r"\b(?:band|score)\s*[0-9](?:\.5)?\b", re.IGNORECASE)
WORD_PATTERN = re.compile(r"\b[\w'-]+\b", re.UNICODE)


def sha256_file(path: Any, chunk_size: int = 1024 * 1024) -> str:
    digest = hashlib.sha256()
    with open(path, "rb") as handle:
        while chunk := handle.read(chunk_size):
            digest.update(chunk)
    return digest.hexdigest()


def normalize_text(value: object) -> str:
    text = unicodedata.normalize("NFKC", str(value or "")).casefold()
    return re.sub(r"\s+", " ", text).strip()


def stable_hash(value: object) -> str:
    return hashlib.sha256(str(value).encode("utf-8")).hexdigest()


def normalized_text_hash(value: object) -> str:
    return stable_hash(normalize_text(value))


def validate_dataset_schema(frame: pd.DataFrame) -> None:
    missing = sorted(set(EXPECTED_COLUMNS) - set(frame.columns))
    if missing:
        raise ValueError(f"writing dataset is missing required columns: {missing}")
    if len(frame.columns) != len(EXPECTED_COLUMNS) or set(frame.columns) != set(EXPECTED_COLUMNS):
        unexpected = sorted(set(frame.columns) - set(EXPECTED_COLUMNS))
        raise ValueError(f"writing dataset schema changed; unexpected columns: {unexpected}")
    if frame.empty:
        raise ValueError("writing dataset is empty")


def score_is_half_band(value: object) -> bool:
    try:
        numeric = float(value)
    except (TypeError, ValueError):
        return False
    return np.isfinite(numeric) and SCORE_MIN <= numeric <= SCORE_MAX and np.isclose(numeric * 2, round(numeric * 2))


def target_leakage_indices(frame: pd.DataFrame) -> list[int]:
    if "essay_text" not in frame.columns:
        raise ValueError("essay_text is required for target leakage screening")
    return [int(index) for index, text in frame["essay_text"].items() if TARGET_LEAKAGE_PATTERN.search(str(text or ""))]


def linguistic_features(texts: Iterable[object]) -> pd.DataFrame:
    rows: list[dict[str, float]] = []
    for raw in texts:
        text = str(raw or "")
        words = WORD_PATTERN.findall(text)
        sentences = [part for part in re.split(r"[.!?]+", text) if part.strip()]
        paragraphs = [part for part in re.split(r"\n\s*\n", text) if part.strip()]
        normalized_words = [word.casefold() for word in words]
        repeated = sum(max(count - 1, 0) for count in pd.Series(normalized_words).value_counts().tolist()) if normalized_words else 0
        punctuation_count = len(re.findall(r"[,;:!?]", text))
        rows.append(
            {
                "word_count": float(len(words)),
                "sentence_count": float(max(len(sentences), 1)),
                "paragraph_count": float(max(len(paragraphs), 1)),
                "avg_sentence_words": float(len(words) / max(len(sentences), 1)),
                "avg_word_length": float(sum(len(word) for word in words) / max(len(words), 1)),
                "unique_word_ratio": float(len(set(normalized_words)) / max(len(normalized_words), 1)),
                "comma_rate": float(text.count(",") / max(len(words), 1) * 100.0),
                "punctuation_rate": float(punctuation_count / max(len(words), 1) * 100.0),
                "repetition_rate": float(repeated / max(len(normalized_words), 1)),
            }
        )
    return pd.DataFrame(rows)


class _UnionFind:
    def __init__(self, size: int) -> None:
        self.parent = list(range(size))

    def find(self, value: int) -> int:
        while self.parent[value] != value:
            self.parent[value] = self.parent[self.parent[value]]
            value = self.parent[value]
        return value

    def union(self, first: int, second: int) -> None:
        left, right = self.find(first), self.find(second)
        if left != right:
            self.parent[right] = left


def build_leakage_groups(frame: pd.DataFrame, near_duplicate_threshold: float = 0.97) -> tuple[pd.Series, dict[str, Any]]:
    """Connect prompt groups and high-similarity essay pairs.

    The nearest-neighbour audit is deliberately bounded to the closest other
    essay per row. It is a computationally reproducible screening rule, not a
    claim that author identities or revisions are fully recoverable.
    """

    validate_dataset_schema(frame)
    working = frame.reset_index(drop=True)
    size = len(working)
    union = _UnionFind(size)
    prompt_keys = working["question"].map(normalize_text)
    prompt_first: dict[str, int] = {}
    for index, prompt in enumerate(prompt_keys):
        if prompt in prompt_first:
            union.union(index, prompt_first[prompt])
        else:
            prompt_first[prompt] = index

    nearest_pairs: list[tuple[int, int, float]] = []
    if size >= 2:
        vectorizer = TfidfVectorizer(analyzer="char", ngram_range=(5, 5), min_df=1, max_features=50_000, dtype=np.float32)
        matrix = vectorizer.fit_transform(working["essay_text"].map(normalize_text))
        nearest = NearestNeighbors(n_neighbors=2, metric="cosine", n_jobs=1).fit(matrix)
        distances, neighbours = nearest.kneighbors(matrix)
        for index in range(size):
            other = int(neighbours[index, 1])
            similarity = float(1.0 - distances[index, 1])
            if other != index and similarity >= near_duplicate_threshold:
                pair = (min(index, other), max(index, other), similarity)
                if pair not in nearest_pairs:
                    nearest_pairs.append(pair)
                    union.union(index, other)

    root_members: dict[int, list[str]] = {}
    for index in range(size):
        root_members.setdefault(union.find(index), []).append(str(working.iloc[index]["essay_id"]))
    root_hashes = {root: stable_hash("|".join(sorted(members)))[:20] for root, members in root_members.items()}
    group_values = [root_hashes[union.find(index)] for index in range(size)]
    groups = pd.Series(group_values, index=frame.index, name="leakage_group")
    metadata = {
        "grouping_rule": "normalized prompt groups connected with nearest char-5-gram essay pairs at cosine similarity >= 0.97",
        "near_duplicate_threshold": near_duplicate_threshold,
        "normalized_exact_essay_duplicate_rows": int(working["essay_text"].map(normalize_text).duplicated(keep=False).sum()),
        "normalized_exact_essay_duplicate_groups": int(working["essay_text"].map(normalize_text).value_counts().gt(1).sum()),
        "prompt_group_count": int(prompt_keys.nunique()),
        "near_duplicate_candidate_pairs": len(nearest_pairs),
        "near_duplicate_candidate_max_similarity": round(max((pair[2] for pair in nearest_pairs), default=0.0), 6),
        "leakage_group_count": int(groups.nunique()),
        "author_identifier_available": False,
    }
    return groups, metadata


def split_grouped(frame: pd.DataFrame, groups: pd.Series, seed: int = 42) -> tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame, dict[str, Any]]:
    """Create deterministic approximately 70/15/15 group-disjoint partitions."""

    if len(frame) != len(groups):
        raise ValueError("frame and grouping series have different lengths")
    row_frame = frame.reset_index(drop=True)
    group_values = groups.reset_index(drop=True).astype(str)
    first_split = GroupShuffleSplit(n_splits=1, test_size=0.15, random_state=seed)
    train_validation_indices, holdout_indices = next(first_split.split(row_frame, groups=group_values))
    train_validation = row_frame.iloc[train_validation_indices].copy()
    train_validation_groups = group_values.iloc[train_validation_indices]
    second_split = GroupShuffleSplit(n_splits=1, test_size=(0.15 / 0.85), random_state=seed + 1)
    train_indices, validation_indices = next(second_split.split(train_validation, groups=train_validation_groups))
    train = train_validation.iloc[train_indices].copy()
    validation = train_validation.iloc[validation_indices].copy()
    holdout = row_frame.iloc[holdout_indices].copy()
    partitions = {"train": train, "validation": validation, "holdout": holdout}
    partition_groups = {name: set(group_values.iloc[part.index]) for name, part in partitions.items()}
    overlap_count = sum(len(partition_groups[left] & partition_groups[right]) for left, right in (("train", "validation"), ("train", "holdout"), ("validation", "holdout")))
    if overlap_count:
        raise AssertionError("group-disjoint split failed")
    prompt_keys = row_frame["question"].map(normalize_text)
    prompt_sets = {name: set(prompt_keys.iloc[part.index]) for name, part in partitions.items()}
    prompt_overlap_count = sum(len(prompt_sets[left] & prompt_sets[right]) for left, right in (("train", "validation"), ("train", "holdout"), ("validation", "holdout")))
    if prompt_overlap_count:
        raise AssertionError("prompt-disjoint split failed")
    metadata: dict[str, Any] = {
        "seed": seed,
        "split_rule": "GroupShuffleSplit twice on connected prompt/near-duplicate groups; holdout was not used for model selection",
        "target_proportions": {"train": 0.70, "validation": 0.15, "holdout": 0.15},
        "rows": {name: int(len(part)) for name, part in partitions.items()},
        "unique_essays": {name: int(part["essay_id"].nunique()) for name, part in partitions.items()},
        "unique_prompts": {name: int(part["question"].map(normalize_text).nunique()) for name, part in partitions.items()},
        "unique_leakage_groups": {name: int(group_values.iloc[part.index].nunique()) for name, part in partitions.items()},
        "group_overlap_count": int(overlap_count),
        "prompt_overlap_count": int(prompt_overlap_count),
        "author_overlap_verification": "not provable; author/student identifiers are absent",
        "score_distributions": {name: {str(key): int(value) for key, value in part[TARGET_COLUMN].value_counts().sort_index().items()} for name, part in partitions.items()},
        "score_means": {name: round(float(part[TARGET_COLUMN].mean()), 6) for name, part in partitions.items()},
    }
    return train, validation, holdout, metadata


def make_model_frame(frame: pd.DataFrame) -> pd.DataFrame:
    features = linguistic_features(frame["essay_text"])
    result = pd.concat([frame[["essay_text"]].reset_index(drop=True), features.reset_index(drop=True)], axis=1)
    return result.loc[:, list(MODEL_INPUT_COLUMNS)]


def flatten_text_column(values: Any) -> np.ndarray:
    return np.asarray(values).reshape(-1).astype(str)


def quantize_band(values: Iterable[float]) -> np.ndarray:
    return np.clip(np.round(np.asarray(list(values), dtype=float) * 2.0) / 2.0, SCORE_MIN, SCORE_MAX)


def validate_inference_input(task_type: str, essay_text: object, model_available: bool = True) -> tuple[bool, str]:
    if task_type != TASK_TYPE:
        return False, "UNSUPPORTED_TASK_TYPE"
    if not isinstance(essay_text, str) or not essay_text.strip():
        return False, "EMPTY_ESSAY"
    if len(WORD_PATTERN.findall(essay_text)) < 20:
        return False, "INSUFFICIENT_ESSAY_TEXT"
    if not model_available:
        return False, "MODEL_ARTIFACT_UNAVAILABLE"
    return True, "OK"


def research_response_policy() -> dict[str, Any]:
    return {
        "supported_task_type": TASK_TYPE,
        "target_definition": TARGET_COLUMN,
        "score_scale": "publisher-labelled Writing Task 2 overall_band on 0.0-9.0 in 0.5 increments",
        "production_activation": PRODUCTION_ACTIVATION,
        "research_only": True,
        "uncertainty_status": "NOT_VALIDATED",
        "label_provenance": "publisher-claimed human/expert scores; independent certified examiner provenance was not established",
        "limitations": [
            "The dataset is not an official IELTS examination record.",
            "Author identity and revision history are unavailable.",
            "The model is restricted to Writing Task 2 source essays and does not generalize to Task 1, other skills, or official examination scores.",
            "No independent calibration partition was reserved; prediction intervals are not validated.",
        ],
    }
