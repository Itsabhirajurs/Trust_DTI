# TrustDTI

TrustDTI is an uncertainty-aware drug–protein interaction research prototype. It explores whether calibrated DTI prediction uncertainty and curated protein–disease context can guide evidence retrieval and drug-repurposing prioritisation. It is a research workflow, not a clinical decision tool or proof of binding, efficacy, safety or causality.

## Current verified state — 29 November 2026

- **Network 1:** 1,905,586 measured compound–protein pairs, 1,006,840 compounds and 2,312 proteins; 748,430 ACTIVE and 1,157,156 INACTIVE records. Unmeasured pairs remain untested.
- **Network 2:** Open Targets 26.09, 2,295 high-confidence UniProt-to-target mappings, 1,739,224 source-specific associations, 1,633,220 overall-direct associations and 21,268 diseases. Corrected local joint validation passed 17/17 critical checks with zero warnings.
- **Classical baseline:** RDKit Morgan radius-2 fingerprints + protein-family one-hot features + logistic regression.
- **Fusion V1:** frozen ChemBERTa (384 dimensions) + ESM-2 (320 dimensions), concatenated into 704 features and passed to an MLP head. The preserved Week 12 bundle contains four separate row-capped split checkpoints, not an ensemble.
- **Recorded ROC-AUC (baseline → Fusion V1):** random 0.8096 → 0.8663; drug-cold 0.7782 → 0.8698; target-cold 0.8002 → 0.8343; temporal 0.6108 → 0.7084. These are single-run pilot results without external validation or repeat-seed confidence intervals.
- **Conformal coverage:** random 89.38%, drug-cold 88.99%, target-cold 93.35%, temporal 80.72%. Temporal classwise coverage is asymmetric (ACTIVE 95.19%, INACTIVE 67.98%); coverage is empirical, not a future-data guarantee.
- **Evidence pilot:** nine fixed label-blind candidates; 15 strategy exposures and eight unique candidate–publication pairs. Human review: seven SUPPORT, one UNKNOWN, zero CONTRADICT; all reviewed records were disease-context evidence. No adaptive-retrieval benefit is established.
- **Application:** `feature/frontend-integration` contains the teammate-authored Next.js frontend and the local FastAPI integration layer. The backend reads the existing local Parquet files and uses the preserved Week 12 Fusion V1 predictor. Local validation against the research workstation data is the final integration gate.

The local application reads curated Parquet and model artifacts from the research workstation. It does not run live data ingestion or maintain a continuously updating graph database. See [`docs/STATUS.md`](docs/STATUS.md) for the verified project state and research caveats.

## Local dashboard

The Next.js frontend runs at `http://localhost:3000`; the FastAPI backend runs at `http://127.0.0.1:8000`. Large Parquet datasets and Fusion V1 checkpoint binaries remain on the local research workstation and must not be committed. Set `TRUSTDTI_ARTIFACT_ROOT` to the original `Trust_DTI` folder when the integration branch is cloned separately.

## Disease-aware live workflow — development branch

The development branch `feature/disease-aware-retrieval-pipeline` adds a disease-linked flow:

`Disease Explorer → disease-specific Candidate Triage → full-scale Fusion V1.1 score → deterministic Evidence Router → live Europe PMC retrieval → human evidence annotation`.

Candidate pairs are drawn from the existing random-split baseline pair-key artifact, joined to all direct Open Targets associations for the selected disease, and filtered to pairs with local standardised SMILES and a mapped human protein sequence. The historical nine-pair Week 10 literature pilot remains separate and is not the default disease candidate list.

Disease-linked candidate scoring and retrieval use the teammate's separate Fusion V1.1 full-cohort seed-42 checkpoint by default. It uses frozen ChemBERTa-77M (384d) + ESM-2 8M (320d), a 704→256→2 MLP, per-split StandardScaler, temperature scaling and Mondrian conformal calibration. The four split heads use their complete eligible training partitions and keep calibration/test partitions separate. The preserved Week 12 row-capped pilot (about 5k train / 1k calibration / 2k test rows per split) remains separately available as a comparator. Full model artifacts are installed locally with scripts/dev/import_fusion_v1_full_package.ps1; they are intentionally not committed to Git. Pair-level overlap between the disease candidate source and the full Fusion V1.1 train rows has not yet been independently audited, so disease-linked live scores are exploratory prioritisation signals, not independent test estimates.

The new UI-triggered Europe PMC workflow runs actual title/abstract searches, keeps records `UNANNOTATED` until a person reviews them, and stores local evidence runs under the git-ignored `outputs/live_retrieval/` directory. The policy matrix/simulator remains a deterministic preview; it is not a literature search by itself.

This branch has automated backend and frontend CI workflows. The new workflow still requires a data-backed local run against the research workstation's Parquet and model artifacts before it should be described as fully verified.

Follow [`docs/FRONTEND_BACKEND_INTEGRATION.md`](docs/FRONTEND_BACKEND_INTEGRATION.md) for the Windows artifact audit, dependency installation, and two-terminal launch steps. The first live SMILES/sequence prediction requires the pinned ChemBERTa and ESM-2 encoder weights to be available in the local Hugging Face cache; they are downloaded on first use if not already cached.

**Model evaluation boundary:** the V1.1 seed-42 held-out results are internal split metrics, not external validation. Temporal Mondrian coverage is about 70% rather than the nominal 90%; target-cold generalisation also has a protein-disjoint validation caveat. See [the V1.1 model card](docs/FUSION_V1_1_FULL_SCALE.md). Live predictions remain prioritisation signals for human review.

## Pick up the research workspace

Working folder: `C:\Users\91701\code\Trust_DTI` (the original local data/model workspace).

```powershell
git fetch origin
git switch main
git pull --ff-only origin main
.venv\Scripts\Activate.ps1
python -m pytest -q
```

In Git Bash, activate the environment with `source .venv/Scripts/activate` instead.

## Where to read what

| Topic | Reference |
|---|---|
| Current state and ordered next steps | [`docs/STATUS.md`](docs/STATUS.md) |
| Session history | [`docs/PROJECT_LOG.md`](docs/PROJECT_LOG.md) |
| Project design and research question | [`docs/PROJECT_GUIDE.md`](docs/PROJECT_GUIDE.md) |
| Methodological decisions | [`DECISIONS.md`](DECISIONS.md) |
| Stage-by-stage explanations | [`docs/stages/`](docs/stages/README.md) |
| Network 2 mapping and association concepts | [`docs/stages/network2.md`](docs/stages/network2.md) |
| Baseline implementation and limitations | [`docs/stages/baseline_before_fusion.md`](docs/stages/baseline_before_fusion.md) |
| Weekly reports and results | [`reports/`](reports/README.md) |
| Week 12 evidence | [`reports/week12/`](reports/week12/) |
| Frontend/backend setup | [`docs/FRONTEND_BACKEND_INTEGRATION.md`](docs/FRONTEND_BACKEND_INTEGRATION.md) |

## Run the research tests

```powershell
.venv\Scripts\Activate.ps1
python -m pytest -q
```

Raw ChEMBL/BindingDB pulls, interim and processed data, local environments, caches, trained model binaries, private annotation sheets and retrieval strategy keys must not be committed.
