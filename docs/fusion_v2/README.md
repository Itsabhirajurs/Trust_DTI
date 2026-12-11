# TrustDTI Fusion V2 generalisation foundation

This directory documents the first engineering foundation for evaluating and improving generalisation to compounds and proteins that are absent from the supervised Network 1 interaction dataset.

## Contents

- FUSION_V2_GENERALIZATION_PLAN.md — product requirements, architecture direction, staged implementation and acceptance criteria.
- FUSION_V1_AUDIT_FINDINGS.md — limitations identified from the preserved V1.1 code/model package and the GMPS challenge case.
- V1_TRAINING_INTEGRATION_NOTES.md — how to integrate split-aligned early stopping and fit learned preprocessing only on optimisation rows.

## New code

- src/model/double_cold_split.py builds a strict benchmark in which Bemis–Murcko scaffold groups and protein sequence clusters are disjoint across training, calibration and test.
- src/model/validation_strategy.py creates split-aligned early-stopping validation indices for random, drug-cold, target-cold and temporal regimes.
- scripts/cluster_proteins_mmseqs.py generates protein sequence clusters using MMseqs2.

## Local checks

The isolated patch tests passed:

    python -m pytest tests/test_double_cold_split.py tests/test_cluster_proteins.py -q

Result: 12 passed. These are synthetic/unit tests only. The split generator has not yet been run against the full 1.9M-row Network 1 dataset, and the training helper has not yet been integrated into the V1.1 trainer or a new V2 training command.

## Build and scientific safeguards

1. Keep the V1.1 seed-42 model package immutable as the comparison baseline.
2. Generate protein clusters from versioned human protein sequences and record MMseqs2 version, identity threshold, coverage and source snapshot.
3. Create and audit the double-cold split before training. Cross-partition compound-target edges are excluded from this benchmark.
4. Use split-aligned validation and fit learned preprocessing only on optimisation rows.
5. Fit temperature and conformal calibration only on the double-cold calibration partition.
6. Evaluate once on the untouched double-cold test partition and preserve the challenge-case results.
7. Do not claim universal or perfect prediction. Expose novelty, uncertainty and abstention to the application.

Model weights, research Parquet datasets, local environment files and API credentials are intentionally not included in this source patch.
