"""Build an auditable double-cold DTI split.

A row is assigned to train/calibration/test only when BOTH its compound scaffold
cluster and protein sequence cluster belong to the same partition. Cross-block
pairs are retained in the output with a null split label and are excluded from
this strict evaluation. This prevents a test compound or target cluster from
appearing in training or calibration.

The caller must supply protein sequence clusters (for example, from MMseqs2).
Using accession-only groups is supported only when explicitly requested; that
checks exact protein identity but does not control homolog leakage.
"""

from __future__ import annotations

import argparse
import json
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Mapping

import numpy as np
import pandas as pd

PARTITIONS = ("train", "calib", "test")
REQUIRED_NETWORK_COLUMNS = ("pik", "accession", "label", "scaffold_group")


@dataclass(frozen=True)
class SplitFractions:
    train: float = 0.70
    calib: float = 0.15
    test: float = 0.15

    def validate(self) -> None:
        vals = (self.train, self.calib, self.test)
        if any(v <= 0 or v >= 1 for v in vals):
            raise ValueError("Every split fraction must be between 0 and 1.")
        if not np.isclose(sum(vals), 1.0, atol=1e-8):
            raise ValueError("train + calib + test fractions must sum to 1.")


def _assign_groups(groups: pd.Series, fractions: SplitFractions, seed: int) -> dict[str, str]:
    """Deterministically assign whole groups to partitions."""
    fractions.validate()
    unique = sorted(groups.astype("string").dropna().unique().tolist())
    if len(unique) < 3:
        raise ValueError(
            f"At least three unique groups are required; found {len(unique)}."
        )
    rng = np.random.default_rng(seed)
    order = np.asarray(unique, dtype=object)
    rng.shuffle(order)

    n_train = int(round(len(order) * fractions.train))
    n_calib = int(round(len(order) * fractions.calib))
    n_train = min(max(n_train, 1), len(order) - 2)
    n_calib = min(max(n_calib, 1), len(order) - n_train - 1)

    result: dict[str, str] = {}
    for i, group in enumerate(order):
        if i < n_train:
            part = "train"
        elif i < n_train + n_calib:
            part = "calib"
        else:
            part = "test"
        result[str(group)] = part
    return result


def _class_counts(frame: pd.DataFrame, split_col: str) -> dict[str, dict[str, int]]:
    result: dict[str, dict[str, int]] = {}
    for part in PARTITIONS:
        values = frame.loc[frame[split_col].eq(part), "label"].astype(str)
        result[part] = {str(k): int(v) for k, v in values.value_counts().sort_index().items()}
    return result


def _group_sets(frame: pd.DataFrame, split_col: str, group_col: str) -> dict[str, set[str]]:
    return {
        part: set(
            frame.loc[frame[split_col].eq(part), group_col]
            .dropna()
            .astype(str)
            .unique()
        )
        for part in PARTITIONS
    }


def build_double_cold_split(
    network: pd.DataFrame,
    protein_clusters: pd.DataFrame,
    *,
    seed: int = 42,
    fractions: SplitFractions = SplitFractions(),
    min_class_rows: int = 1,
) -> tuple[pd.DataFrame, dict]:
    """Return the annotated network and a JSON-serialisable audit manifest.

    Args:
        network: Labelled Network 1 rows. Requires pik, accession, label,
            scaffold_group. One row per (pik, accession) is expected.
        protein_clusters: One row per accession with columns accession and
            target_cluster. target_cluster should group homologous sequences.
        seed: Reproducibility seed; compound and target assignments use seed
            and seed + 1 respectively.
        fractions: Group-level fractions for each entity axis.
        min_class_rows: Required number of ACTIVE and INACTIVE rows in both
            calibration and test. Set to 0 only for exploratory split creation.
    """
    fractions.validate()
    if min_class_rows < 0:
        raise ValueError("min_class_rows cannot be negative.")
    missing = sorted(set(REQUIRED_NETWORK_COLUMNS) - set(network.columns))
    if missing:
        raise ValueError(f"Network is missing required columns: {missing}")
    missing_cluster_cols = sorted({"accession", "target_cluster"} - set(protein_clusters.columns))
    if missing_cluster_cols:
        raise ValueError(f"Protein cluster map is missing columns: {missing_cluster_cols}")

    frame = network.copy()
    if frame[list(REQUIRED_NETWORK_COLUMNS)].isna().any().any():
        bad = frame[list(REQUIRED_NETWORK_COLUMNS)].isna().sum()
        bad = {k: int(v) for k, v in bad.items() if v}
        raise ValueError(f"Required network fields contain null values: {bad}")

    frame["pik"] = frame["pik"].astype(str)
    frame["accession"] = frame["accession"].astype(str)
    frame["scaffold_group"] = frame["scaffold_group"].astype(str)
    frame["label"] = frame["label"].astype(str).str.upper()
    if not set(frame["label"].unique()).issubset({"ACTIVE", "INACTIVE"}):
        raise ValueError("label must contain only ACTIVE and INACTIVE rows.")
    if frame.duplicated(["pik", "accession"]).any():
        n_dup = int(frame.duplicated(["pik", "accession"]).sum())
        raise ValueError(f"Expected one row per compound-protein pair; duplicates={n_dup}.")
    if frame["scaffold_group"].str.strip().eq("").any():
        raise ValueError("scaffold_group contains empty values; assign unique acyclic fallback groups first.")

    compound_group_counts = frame.groupby("pik", dropna=False)["scaffold_group"].nunique()
    inconsistent_compounds = compound_group_counts[compound_group_counts > 1]
    if not inconsistent_compounds.empty:
        raise ValueError(
            "A parent InChIKey maps to multiple scaffold groups; examples="
            f"{inconsistent_compounds.index.astype(str).tolist()[:10]}"
        )

    cluster_map = protein_clusters[["accession", "target_cluster"]].copy()
    cluster_map["accession"] = cluster_map["accession"].astype(str)
    cluster_map["target_cluster"] = cluster_map["target_cluster"].astype(str)
    if cluster_map["accession"].duplicated().any():
        raise ValueError("Protein cluster map must contain exactly one row per accession.")
    if cluster_map["target_cluster"].str.strip().eq("").any():
        raise ValueError("target_cluster contains empty values.")

    frame = frame.merge(cluster_map, on="accession", how="left", validate="many_to_one")
    unmapped = sorted(frame.loc[frame["target_cluster"].isna(), "accession"].unique().tolist())
    if unmapped:
        preview = unmapped[:10]
        raise ValueError(
            f"{len(unmapped)} network accessions have no sequence cluster; examples={preview}"
        )

    compound_assignment = _assign_groups(frame["scaffold_group"], fractions, seed)
    target_assignment = _assign_groups(frame["target_cluster"], fractions, seed + 1)
    frame["compound_group_partition"] = frame["scaffold_group"].map(compound_assignment)
    frame["target_group_partition"] = frame["target_cluster"].map(target_assignment)

    same_partition = frame["compound_group_partition"].eq(frame["target_group_partition"])
    frame["split_doublecold"] = pd.Series(pd.NA, index=frame.index, dtype="string")
    frame.loc[same_partition, "split_doublecold"] = frame.loc[
        same_partition, "compound_group_partition"
    ].astype("string")
    frame["split_doublecold_status"] = np.where(
        same_partition, "included", "excluded_cross_partition"
    )

    included = frame.loc[frame["split_doublecold"].notna()].copy()
    class_counts = _class_counts(included, "split_doublecold")
    for part in PARTITIONS:
        for label in ("ACTIVE", "INACTIVE"):
            count = class_counts[part].get(label, 0)
            if count < min_class_rows:
                raise ValueError(
                    f"{part} has {count} {label} rows; minimum required is {min_class_rows}."
                )

    scaffold_sets = _group_sets(included, "split_doublecold", "scaffold_group")
    target_sets = _group_sets(included, "split_doublecold", "target_cluster")
    overlap_report = {}
    for name, sets in (("scaffold_groups", scaffold_sets), ("target_clusters", target_sets)):
        overlap_report[name] = {
            "train_calib": len(sets["train"] & sets["calib"]),
            "train_test": len(sets["train"] & sets["test"]),
            "calib_test": len(sets["calib"] & sets["test"]),
        }
    if any(v != 0 for group_report in overlap_report.values() for v in group_report.values()):
        raise AssertionError(f"Double-cold entity leakage detected: {overlap_report}")

    per_part = {}
    for part in PARTITIONS:
        subset = included.loc[included["split_doublecold"].eq(part)]
        per_part[part] = {
            "rows": int(len(subset)),
            "active": int(subset["label"].eq("ACTIVE").sum()),
            "inactive": int(subset["label"].eq("INACTIVE").sum()),
            "unique_compounds": int(subset["pik"].nunique()),
            "unique_scaffolds": int(subset["scaffold_group"].nunique()),
            "unique_proteins": int(subset["accession"].nunique()),
            "unique_target_clusters": int(subset["target_cluster"].nunique()),
        }

    manifest = {
        "split_name": "double_cold_v1",
        "seed": int(seed),
        "fractions": asdict(fractions),
        "novelty_definition": {
            "compound": "Bemis-Murcko scaffold_group disjoint across train/calib/test",
            "protein": "sequence-derived target_cluster disjoint across train/calib/test",
            "test_claim": "Both the test compound scaffold and protein sequence cluster are absent from model training and calibration.",
        },
        "source_rows": int(len(frame)),
        "unique_parent_compounds": int(frame["pik"].nunique()),
        "unique_scaffold_groups": int(frame["scaffold_group"].nunique()),
        "unique_protein_accessions": int(frame["accession"].nunique()),
        "unique_target_clusters": int(frame["target_cluster"].nunique()),
        "included_rows": int(len(included)),
        "excluded_cross_partition_rows": int((~same_partition).sum()),
        "class_counts": class_counts,
        "partitions": per_part,
        "entity_overlap": overlap_report,
        "compound_group_counts": {
            part: sum(value == part for value in compound_assignment.values())
            for part in PARTITIONS
        },
        "target_cluster_counts": {
            part: sum(value == part for value in target_assignment.values())
            for part in PARTITIONS
        },
        "min_class_rows": int(min_class_rows),
        "notes": [
            "Cross-partition compound-target pairs are excluded from this strict double-cold benchmark.",
            "Sequence-cluster quality and threshold must be recorded with the cluster-map provenance.",
            "Pretrained encoder exposure is not controlled by this supervised-data split.",
            "Do not tune thresholds or model architecture on the final test partition.",
        ],
    }
    return frame, manifest


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--network", type=Path, required=True, help="Network 1 Parquet")
    parser.add_argument("--protein-clusters", type=Path, required=True, help="CSV/TSV with accession,target_cluster")
    parser.add_argument("--output", type=Path, required=True, help="Output annotated Parquet")
    parser.add_argument("--manifest", type=Path, required=True, help="Output JSON manifest")
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--train-frac", type=float, default=0.70)
    parser.add_argument("--calib-frac", type=float, default=0.15)
    parser.add_argument("--test-frac", type=float, default=0.15)
    parser.add_argument("--min-class-rows", type=int, default=100)
    args = parser.parse_args()

    network = pd.read_parquet(args.network)
    clusters = pd.read_csv(args.protein_clusters, sep=None, engine="python")
    annotated, manifest = build_double_cold_split(
        network,
        clusters,
        seed=args.seed,
        fractions=SplitFractions(args.train_frac, args.calib_frac, args.test_frac),
        min_class_rows=args.min_class_rows,
    )
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.manifest.parent.mkdir(parents=True, exist_ok=True)
    annotated.to_parquet(args.output, index=False)
    args.manifest.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(json.dumps(manifest, indent=2))


if __name__ == "__main__":
    main()
