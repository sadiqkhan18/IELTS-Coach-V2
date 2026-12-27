"""Validation for the operator-managed Phase 10 consent manifest."""

from __future__ import annotations

import csv
from pathlib import Path


class ConsentManifestError(ValueError):
    """Raised when a dataset consent manifest is missing or invalid."""


def load_consented_user_ids(path: Path) -> set[int]:
    if not path.is_file():
        raise ConsentManifestError(f"Consent manifest does not exist: {path}")
    with path.open(newline="", encoding="utf-8") as source:
        reader = csv.DictReader(source)
        required = {"user_id", "consented_at", "scope"}
        if not reader.fieldnames or not required.issubset(reader.fieldnames):
            raise ConsentManifestError("Consent manifest requires user_id, consented_at, and scope columns")
        ids: set[int] = set()
        for row in reader:
            if row.get("scope", "").strip() != "ml_training":
                continue
            try:
                ids.add(int(row["user_id"]))
            except (KeyError, TypeError, ValueError) as exc:
                raise ConsentManifestError("Consent manifest contains an invalid user_id") from exc
    if not ids:
        raise ConsentManifestError("Consent manifest contains no ml_training consent")
    return ids
