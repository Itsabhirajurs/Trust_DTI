import pandas as pd
import pytest

from src.model.double_cold_split import (
    SplitFractions,
    build_double_cold_split,
)
from src.model.validation_strategy import make_validation_plan


def synthetic_data(n_groups=30):
    rows = []
    clusters = []
    for i in range(n_groups):
        accession = f"P{i:05d}"
        clusters.append({"accession": accession, "target_cluster": f"TC{i:05d}"})
        for j in range(n_groups):
            rows.append(
                {
                    "pik": f"IK{i:05d}{j:05d}",
                    "accession": accession,
                    "label": "ACTIVE" if (i + j) % 2 else "INACTIVE",
                    "scaffold_group": f"SC{i:05d}{j:05d}",
                }
            )
    return pd.DataFrame(rows), pd.DataFrame(clusters)


def test_double_cold_groups_are_disjoint_and_cross_pairs_excluded():
    network, clusters = synthetic_data()
    result, manifest = build_double_cold_split(network, clusters, seed=42)

    assert manifest["entity_overlap"]["scaffold_groups"] == {
        "train_calib": 0, "train_test": 0, "calib_test": 0
    }
    assert manifest["entity_overlap"]["target_clusters"] == {
        "train_calib": 0, "train_test": 0, "calib_test": 0
    }
    assert result.loc[result["split_doublecold"].notna(), "split_doublecold"].isin(
        ["train", "calib", "test"]
    ).all()
    assert result.loc[result["split_doublecold"].isna(), "split_doublecold_status"].eq(
        "excluded_cross_partition"
    ).all()
    assert manifest["excluded_cross_partition_rows"] > 0
    assert manifest["partitions"]["calib"]["active"] > 0
    assert manifest["partitions"]["calib"]["inactive"] > 0
    assert manifest["partitions"]["test"]["active"] > 0
    assert manifest["partitions"]["test"]["inactive"] > 0


def test_split_is_reproducible():
    network, clusters = synthetic_data()
    first, first_manifest = build_double_cold_split(network, clusters, seed=123)
    second, second_manifest = build_double_cold_split(network, clusters, seed=123)
    pd.testing.assert_series_equal(first["split_doublecold"], second["split_doublecold"])
    assert first_manifest == second_manifest


def test_missing_cluster_mapping_fails_closed():
    network, clusters = synthetic_data()
    clusters = clusters.iloc[:-1].copy()
    with pytest.raises(ValueError, match="no sequence cluster"):
        build_double_cold_split(network, clusters)


def test_duplicate_pairs_are_rejected():
    network, clusters = synthetic_data()
    network = pd.concat([network, network.iloc[[0]]], ignore_index=True)
    with pytest.raises(ValueError, match="duplicates"):
        build_double_cold_split(network, clusters)


def test_invalid_fractions_are_rejected():
    with pytest.raises(ValueError, match="sum to 1"):
        SplitFractions(0.7, 0.2, 0.2).validate()


def test_drugcold_validation_holds_out_complete_scaffolds():
    labels = []
    groups = []
    for group in range(80):
        for item in range(4):
            groups.append(f"S{group}")
            labels.append((group + item) % 2)
    plan = make_validation_plan(
        labels,
        mode="drugcold",
        groups=groups,
        seed=7,
        validation_fraction=0.15,
    )
    train_groups = {groups[i] for i in plan.train_indices}
    val_groups = {groups[i] for i in plan.validation_indices}
    assert train_groups.isdisjoint(val_groups)
    assert plan.metadata["group_overlap"] == 0


def test_targetcold_validation_holds_out_target_clusters():
    labels = []
    groups = []
    for group in range(80):
        for item in range(4):
            groups.append(f"TARGET_CLUSTER_{group}")
            labels.append((group + item) % 2)
    plan = make_validation_plan(
        labels,
        mode="targetcold",
        groups=groups,
        seed=17,
        validation_fraction=0.15,
    )
    assert {groups[i] for i in plan.train_indices}.isdisjoint(
        {groups[i] for i in plan.validation_indices}
    )


def test_temporal_validation_is_forward_in_time():
    years = []
    labels = []
    for year in range(2000, 2020):
        for row in range(20):
            years.append(year)
            labels.append(row % 2)
    plan = make_validation_plan(
        labels,
        mode="temporal",
        years=years,
        seed=42,
        validation_fraction=0.10,
    )
    assert plan.metadata["train_max_year"] < plan.metadata["validation_min_year"]


def test_random_validation_is_stratified():
    labels = [0] * 90 + [1] * 30
    plan = make_validation_plan(labels, mode="random", seed=9)
    assert set(labels[i] for i in plan.train_indices) == {0, 1}
    assert set(labels[i] for i in plan.validation_indices) == {0, 1}


def test_cold_validation_requires_groups():
    with pytest.raises(ValueError, match="groups are required"):
        make_validation_plan([0, 1, 0, 1], mode="drugcold")
