"""Split-aware early-stopping validation for TrustDTI model training.

Random validation is appropriate only for the random pair split. Drug-cold and
protein-cold heads need group-disjoint validation; temporal heads need a
chronological holdout. The caller must fit scalers and any learned preprocessing
on train_indices only, then use those fitted transforms on validation/calib/test.
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import numpy as np
from sklearn.model_selection import GroupShuffleSplit, train_test_split


@dataclass(frozen=True)
class ValidationPlan:
    train_indices: np.ndarray
    validation_indices: np.ndarray
    metadata: dict[str, Any]


def _binary_labels(labels: np.ndarray) -> np.ndarray:
    y = np.asarray(labels)
    if y.ndim != 1 or len(y) < 4:
        raise ValueError("labels must be a one-dimensional array with at least four rows")
    unique = set(np.unique(y).tolist())
    if not unique.issubset({0, 1}):
        raise ValueError(f"labels must be encoded as 0/1; found {sorted(unique)}")
    if unique != {0, 1}:
        raise ValueError("training partition must contain both classes")
    return y.astype(np.int8, copy=False)


def _class_counts(y: np.ndarray, indices: np.ndarray) -> dict[str, int]:
    values = np.bincount(y[indices], minlength=2)
    return {"INACTIVE": int(values[0]), "ACTIVE": int(values[1])}


def _check_partition(y: np.ndarray, train_idx: np.ndarray, val_idx: np.ndarray) -> None:
    if len(train_idx) == 0 or len(val_idx) == 0:
        raise ValueError("train/validation split produced an empty partition")
    if set(np.unique(y[train_idx]).tolist()) != {0, 1}:
        raise ValueError("training subset must contain both ACTIVE and INACTIVE rows")
    if set(np.unique(y[val_idx]).tolist()) != {0, 1}:
        raise ValueError("validation subset must contain both ACTIVE and INACTIVE rows")
    if set(train_idx.tolist()) & set(val_idx.tolist()):
        raise AssertionError("train/validation row overlap detected")


def _group_validation(
    y: np.ndarray,
    groups: np.ndarray,
    *,
    seed: int,
    validation_fraction: float,
    candidate_splits: int,
) -> ValidationPlan:
    group_values = np.asarray(groups).astype(str)
    if group_values.shape != y.shape:
        raise ValueError("groups must have the same length as labels")
    if np.any(group_values == "") or np.any(group_values == "None"):
        raise ValueError("group values contain missing/empty values")
    if len(np.unique(group_values)) < 3:
        raise ValueError("at least three unique groups are required for group validation")

    splitter = GroupShuffleSplit(
        n_splits=candidate_splits,
        test_size=validation_fraction,
        random_state=seed,
    )
    global_active_rate = float(y.mean())
    best: tuple[float, np.ndarray, np.ndarray] | None = None
    for train_idx, val_idx in splitter.split(np.zeros(len(y)), y, group_values):
        if set(np.unique(y[train_idx]).tolist()) != {0, 1}:
            continue
        if set(np.unique(y[val_idx]).tolist()) != {0, 1}:
            continue
        row_fraction_error = abs((len(val_idx) / len(y)) - validation_fraction)
        prevalence_error = abs(float(y[val_idx].mean()) - global_active_rate)
        score = row_fraction_error + 0.5 * prevalence_error
        if best is None or score < best[0]:
            best = (score, train_idx, val_idx)

    if best is None:
        raise ValueError(
            "Could not find a group-disjoint validation split containing both classes. "
            "Inspect group-level label coverage or reduce the requested validation fraction."
        )

    _, train_idx, val_idx = best
    _check_partition(y, train_idx, val_idx)
    train_groups = set(group_values[train_idx])
    val_groups = set(group_values[val_idx])
    if train_groups & val_groups:
        raise AssertionError("group leakage detected in validation split")
    metadata = {
        "strategy": "group_disjoint",
        "validation_fraction_requested": float(validation_fraction),
        "validation_fraction_actual": float(len(val_idx) / len(y)),
        "train_rows": int(len(train_idx)),
        "validation_rows": int(len(val_idx)),
        "train_class_counts": _class_counts(y, train_idx),
        "validation_class_counts": _class_counts(y, val_idx),
        "train_unique_groups": int(len(train_groups)),
        "validation_unique_groups": int(len(val_groups)),
        "group_overlap": int(len(train_groups & val_groups)),
        "candidate_splits_checked": int(candidate_splits),
    }
    return ValidationPlan(train_idx, val_idx, metadata)


def _temporal_validation(
    y: np.ndarray,
    years: np.ndarray,
    *,
    validation_fraction: float,
) -> ValidationPlan:
    year_values = np.asarray(years)
    if year_values.shape != y.shape:
        raise ValueError("years must have the same length as labels")
    try:
        numeric_years = year_values.astype(float)
    except (TypeError, ValueError) as exc:
        raise ValueError("years must be numeric publication years") from exc
    if not np.isfinite(numeric_years).all():
        raise ValueError("temporal training partition contains missing/non-finite years")
    unique_years = np.unique(numeric_years)
    if len(unique_years) < 3:
        raise ValueError("at least three distinct years are required for temporal validation")

    best: tuple[float, float, np.ndarray, np.ndarray] | None = None
    for cutoff in unique_years[1:]:
        train_idx = np.flatnonzero(numeric_years < cutoff)
        val_idx = np.flatnonzero(numeric_years >= cutoff)
        if len(train_idx) == 0 or len(val_idx) == 0:
            continue
        if set(np.unique(y[train_idx]).tolist()) != {0, 1}:
            continue
        if set(np.unique(y[val_idx]).tolist()) != {0, 1}:
            continue
        actual_fraction = len(val_idx) / len(y)
        size_error = abs(actual_fraction - validation_fraction)
        if best is None or size_error < best[0]:
            best = (size_error, float(cutoff), train_idx, val_idx)

    if best is None:
        raise ValueError(
            "Could not create a chronological validation window with both classes "
            "in train and validation. Inspect year coverage."
        )
    _, cutoff, train_idx, val_idx = best
    _check_partition(y, train_idx, val_idx)
    train_max = float(numeric_years[train_idx].max())
    val_min = float(numeric_years[val_idx].min())
    if train_max >= val_min:
        raise AssertionError("temporal validation ordering violation")
    metadata = {
        "strategy": "chronological_holdout",
        "cutoff_year": cutoff,
        "train_max_year": train_max,
        "validation_min_year": val_min,
        "validation_fraction_requested": float(validation_fraction),
        "validation_fraction_actual": float(len(val_idx) / len(y)),
        "train_rows": int(len(train_idx)),
        "validation_rows": int(len(val_idx)),
        "train_class_counts": _class_counts(y, train_idx),
        "validation_class_counts": _class_counts(y, val_idx),
    }
    return ValidationPlan(train_idx, val_idx, metadata)


def make_validation_plan(
    labels: np.ndarray,
    *,
    mode: str,
    groups: np.ndarray | None = None,
    years: np.ndarray | None = None,
    seed: int = 42,
    validation_fraction: float = 0.10,
    candidate_splits: int = 128,
) -> ValidationPlan:
    """Create early-stopping indices aligned with the evaluation split.

    Modes:
      - random: stratified pair-level split.
      - drugcold: group-disjoint split; pass scaffold_group values.
      - targetcold: group-disjoint split; pass sequence-cluster IDs (accession
        is an identity-only fallback and does not prevent homolog leakage).
      - temporal: latest-year holdout from within the pre-cutoff training data.
    """
    if not 0 < validation_fraction < 0.5:
        raise ValueError("validation_fraction must be between 0 and 0.5")
    y = _binary_labels(labels)
    indices = np.arange(len(y), dtype=np.int64)

    if mode == "random":
        train_idx, val_idx = train_test_split(
            indices,
            test_size=validation_fraction,
            random_state=seed,
            stratify=y,
        )
        _check_partition(y, train_idx, val_idx)
        metadata = {
            "strategy": "stratified_pair_random",
            "validation_fraction_requested": float(validation_fraction),
            "validation_fraction_actual": float(len(val_idx) / len(y)),
            "train_rows": int(len(train_idx)),
            "validation_rows": int(len(val_idx)),
            "train_class_counts": _class_counts(y, train_idx),
            "validation_class_counts": _class_counts(y, val_idx),
        }
        return ValidationPlan(train_idx, val_idx, metadata)

    if mode in {"drugcold", "targetcold"}:
        if groups is None:
            raise ValueError(f"groups are required for {mode} validation")
        plan = _group_validation(
            y,
            groups,
            seed=seed,
            validation_fraction=validation_fraction,
            candidate_splits=candidate_splits,
        )
        return ValidationPlan(
            plan.train_indices,
            plan.validation_indices,
            {"mode": mode, **plan.metadata},
        )

    if mode == "temporal":
        if years is None:
            raise ValueError("years are required for temporal validation")
        plan = _temporal_validation(y, years, validation_fraction=validation_fraction)
        return ValidationPlan(
            plan.train_indices,
            plan.validation_indices,
            {"mode": mode, **plan.metadata},
        )

    raise ValueError(f"Unsupported validation mode: {mode}")
