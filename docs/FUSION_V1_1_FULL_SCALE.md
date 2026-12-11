# TrustDTI Fusion V1.1 — full-cohort seed-42 model

**Primary model ID:** fusion-v1-full-20261204T184537Z  
**Artifact version:** fusion-v1-full-1  
**Primary seed:** 42  
**Handover package:** fusion_v1_full_seed42_2026-12-09.zip

This model is a teammate-produced local full-cohort reproduction. It is a new model version, not the original Week 12 row-capped checkpoint. The Week 12 pilot remains available separately as a comparator.

## What is included

The local artifact package contains four split-specific model heads, one scaler and one calibration/metrics pair per split:

- fusion_head_{split}.pt
- scaler_{split}.joblib
- calibration_{split}.json
- metrics_{split}.json
- manifest.json
- seed_variance.json (copied from the package's multi-seed analysis)

The four heads are independent models, not an ensemble. Do not mix a head, scaler or calibration file between splits.

Large binaries are deliberately not committed to Git. Use scripts/dev/import_fusion_v1_full_package.ps1 to verify the ZIP checksums and install the primary artifacts into models/fusion_v1_full/ under the configured TRUSTDTI_ARTIFACT_ROOT.

## Architecture and inference contract

| Component | Configuration |
|---|---|
| Compound encoder | DeepChem/ChemBERTa-77M-MLM, 384 dimensions |
| Protein encoder | facebook/esm2_t6_8M_UR50D, 320 dimensions |
| Fusion input | 704 dimensions |
| MLP head | 704 → 256 → 2 |
| Activation / dropout | ReLU / 0.2 |
| Encoder training | Frozen encoders; local inference computes embeddings on demand |
| Compound pooling | Mean last hidden states, excluding padding/special tokens; max 128 tokens |
| Protein pooling | Mean last hidden states, excluding padding/special tokens; 1,022-residue chunks combined using residue-weighted aggregation |
| Feature scaling | Split-specific scikit-learn StandardScaler |
| Probability calibration | Temperature scaling |
| Prediction sets | Marginal and Mondrian (class-conditional) split-conformal sets, alpha 0.10 |

Pinned Hugging Face revisions used by the handover package:

- ChemBERTa: ed8a5374f2024ec8da53760af91a33fb8f6a15ff
- ESM-2: c731040fcd8d73dceaa04b0a8e6329b345b0f5df

The API adapter pins these revisions. The model runs from the local encoder cache when available; otherwise, it needs network access to download the model snapshots once.

## Seed-42 held-out results

All rows below are from the teammate's metrics JSON files and manifest. These are recorded local held-out results, not external validation.

| Split | Train rows | Calibration rows | Test rows | ROC-AUC | Average precision | Accuracy | Balanced accuracy | Mondrian coverage |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Random | 1,333,906 | 285,834 | 285,836 | 0.9851 | 0.9746 | 93.97% | 94.32% | 90.07% |
| Drug-cold | 1,327,910 | 303,649 | 274,017 | 0.9617 | 0.9376 | 88.47% | 89.42% | 89.13% |
| Target-cold | 1,297,577 | 250,019 | 357,980 | 0.8920 | 0.7911 | 83.25% | 79.76% | 93.36% |
| Temporal | 724,910 | 127,926 | 392,879 | 0.8030 | 0.7717 | 71.84% | 72.35% | 70.02% |

Network 1 contains 1,905,586 source pair rows. The handover's full-model cohort has 1,905,576 valid pair rows after excluding ten rows linked to invalid-valence SMILES. Temporal split counts cover the dated temporal cohort; records without usable publication years are not silently added to the temporal train/calibration/test partitions.

## Multi-seed stability and model-selection notes

The supplied variance report contains five additional full-cohort runs (seeds 1–5). Their observed test ROC-AUC mean ± sample SD are:

| Split | ROC-AUC mean ± SD (seeds 1–5) | Mondrian coverage mean ± SD |
|---|---:|---:|
| Random | 0.9848 ± 0.0001 | 90.05% ± 0.05 |
| Drug-cold | 0.9613 ± 0.0012 | 89.31% ± 0.16 |
| Target-cold | 0.9024 ± 0.0030 | 93.34% ± 0.13 |
| Temporal | 0.8026 ± 0.0098 | 69.27% ± 0.79 |

These five-seed statistics exclude the primary seed-42 run. Seed 42 remains the deployed primary checkpoint; seed 1 is not selected despite having some higher test results, avoiding choosing a deployed seed based on test-set performance. The finite-seed SDs describe observed spread, not confidence intervals.

## Important generalisation and calibration cautions

1. **Temporal conformal coverage is poor.** Seed 42 temporal Mondrian coverage is 70.02%, materially below the nominal 90% target. The temporal set must not be described as a reliable 90% prediction set without a new temporal calibration strategy.
2. **Target-cold validation can be optimistic.** The target-cold test contains 347 unique unseen proteins. The supplied diagnostic trained/validated with proteins disjoint between the diagnostic train and validation folds and obtained a best disjoint-validation ROC-AUC of 0.8034, versus about 0.9868 for the in-distribution validation fold. This is a warning about checkpoint-selection generalisation, not a replacement for the official target-cold test metric.
3. **No external validation is included.** All reported metrics are internal split-based results.
4. **Network 1 labels are measured assay labels aggregated from heterogeneous source data.** A predicted ACTIVE result is not clinical efficacy, safety, causal mechanism or therapeutic validation.
5. **The model is not the original Week 12 checkpoint.** It is a separate locally trained full-cohort reproduction with a different two-logit head and temperature/Mondrian calibration contract.

## Application routing

- Model Evidence displays the full seed-42 metrics and multi-seed stability alongside the retained Week 12 pilot.
- Fusion Scoring defaults to full-scale V1.1 when its local artifacts are installed; the Week 12 pilot remains selectable.
- Disease-linked Candidate Triage and Europe PMC evidence runs use full-scale V1.1 by default.
- Evidence Router consumes the selected model's class-conditional conformal set and the curated disease-anchor tier.
- If the full artifact directory is missing, the API reports V1.1 unavailable. It does not substitute pilot scores.

## Local installation

From the code checkout root:

    .\scripts\dev\import_fusion_v1_full_package.ps1 -PackageZip "C:\path\to\fusion_v1_full_seed42_2026-12-09.zip"

Then restart FastAPI and run the validation script:

    .\scripts\dev\check_fusion_v1_full.ps1

It checks that GET /api/fusion/status?variant=full reports available: true and loads the four split metrics. Then run the disease-aware workflow demonstration to exercise actual V1.1 inference and Europe PMC retrieval against a selected candidate.

Install/confirm the fusion dependencies:

    .\.venv\Scripts\python.exe -m pip install -r requirements-fusion.txt

Install a PyTorch CPU or CUDA build suitable for the workstation if the existing environment does not already have one. Full-model scoring may download the pinned encoder snapshots on first use.


## Interpreting an individual empty Mondrian set

The model reports both a marginal conformal set and a class-conditional Mondrian set. The router uses the Mondrian set. These can differ for an individual pair even when both methods achieve similar aggregate held-out coverage.

For the seed-42 random split, the supplied calibration thresholds are:
- Marginal quantile: 0.308886
- Mondrian quantiles in `[INACTIVE, ACTIVE]` order: 0.364108, 0.248733

For the GSK046–SMARCA4 demo result, the rounded active probability was 0.7495. Its ACTIVE nonconformity score is therefore approximately (1 - 0.7495 = 0.2505). This is below the marginal quantile (so the marginal set includes ACTIVE), but just above the ACTIVE Mondrian quantile (0.248733), so the class-conditional set excludes ACTIVE. The INACTIVE score is approximately 0.7495, which exceeds both its marginal and Mondrian thresholds. Consequently:

- Marginal set: ACTIVE
- Mondrian set: EMPTY
- Router behaviour: abstain / LOW_PRIORITY

This is consistent with the supplied conformal implementation. It is not a reason to replace the Mondrian set with the argmax label. The app and demo script display both sets and the class thresholds so this distinction remains visible. A higher argmax probability alone does not constitute conformal inclusion.
