# STATUS: current TrustDTI project state

*Last updated: 2026-12-08. Detailed history is maintained in `PROJECT_LOG.md`.*

## One-line state

**TrustDTI has a validated measured DTI network, a curated protein–disease association network, a classical baseline, a row-capped ChemBERTa + ESM-2 Fusion V1 pilot, an integrated local fusion inference path, a small human-reviewed literature pilot, and a working disease-first local Streamlit graph prototype.** The main retrieval hypothesis is not yet established: the reviewed evidence set is small and disease-context-only, with no CONTRADICT records. The application operates on local curated Parquet data and is not a continuously updating knowledge graph.

## Current verified checkpoint — 29 November 2026

- Fusion V1: 14/14 predictor tests passed; real-pair CPU parity smoke test passed within the 0.005 tolerance (absolute probability difference approximately 0.00013).
- Selected full regression suite: 99 passed, 1 deselected.
- Human evidence review: 8 unique candidate–publication pairs; 7 SUPPORT, 1 UNKNOWN, 0 CONTRADICT; all reviewed records were DISEASE_CONTEXT.
- Four-policy pilot: 15 strategy exposures across fixed (3), uncertainty_only (0), disease_only (8) and combined (4); 8 unique candidate–publication pairs. These are exposures, not 15 independent publications.
- Disease-first prototype: five local datasets detected; disease search, three-layer graph, protein/compound profiles and pair-level Fusion V1 prediction demonstrated locally.
- No external/prospective or experimental validation; no adaptive-retrieval benefit claim; no clinical or therapeutic claim.

## Data foundation

### Network 1 — measured compound–protein interactions
- 1,905,586 measured compound–protein pairs.
- 1,006,840 compounds and 2,312 proteins.
- 748,430 ACTIVE and 1,157,156 INACTIVE records.
- Random, drug-cold, target-cold and temporal split definitions.
- Earlier data validation passed 13 checks; one retained row per compound–protein pair.
- Unmeasured pairs remain untested; they are not relabelled INACTIVE.

### Network 2 — curated protein–disease associations
- Open Targets 26.09 high-confidence mapping bridge: 2,295 targets.
- Source-specific direct associations: 1,739,224 rows.
- Overall-direct associations: 1,633,220 rows.
- 21,268 disease IDs.
- Corrected local joint validation: 17/17 critical checks passed; zero warnings.
- The Open Targets overall-direct score is an association/prioritisation signal, not a causal probability or proof of a compound–protein interaction.

## DTI models and evaluation

- Classical baseline: RDKit Morgan radius-2, 2,048-bit fingerprints + protein-family one-hot features + logistic regression.
- Fusion V1: frozen ChemBERTa (384 dimensions) + ESM-2 (320 dimensions), concatenated into 704 features and passed to a compact MLP head.
- Embeddings: 28,315/28,332 compounds; 17 overlength compound strings excluded from the pilot, not labelled inactive; 1,807 human proteins; 274 long sequences chunked.
- Raw ROC-AUC, baseline → fusion: random 0.8096 → 0.8663; drug-cold 0.7782 → 0.8698; target-cold 0.8002 → 0.8343; temporal 0.6108 → 0.7084.
- Fusion empirical conformal coverage: random 89.38%, drug-cold 88.99%, target-cold 93.35%, temporal 80.72%. Temporal classwise coverage is asymmetric: ACTIVE 95.19%, INACTIVE 67.98%.
- Benchmark is row-capped and single-run. No repeat-seed confidence intervals or external validation. Conformal coverage is empirical; no distribution-free future guarantee is claimed.

## Evidence retrieval pilot

- Nine fixed label-blind candidates; maximum budget five documents per candidate per policy.
- Human-reviewed accepted set: eight unique candidate–publication pairs (7 SUPPORT, 1 UNKNOWN, 0 CONTRADICT).
- Every reviewed item was disease-context evidence. No mechanistic or counter-evidence record was present.
- Descriptive strategy precision: fixed 0.6667 (3 exposures); disease_only 0.875 (8); combined 0.75 (4); uncertainty_only returned zero records, so precision is undefined.
- These small, evidence-type-limited results do **not** establish that adaptive retrieval improves evidence precision or counter-evidence recall. UNKNOWN is not CONTRADICT; empty retrieval is not biological counter-evidence.

## Next.js / FastAPI disease-aware integration — 8 December 2026

Development is in progress on `feature/disease-aware-retrieval-pipeline`, based on the existing `feature/frontend-integration` branch. The original frontend integration branch and research artifacts are preserved.

Implemented in the development branch:
- Disease Explorer links the active disease to Candidate Triage.
- Candidate Triage builds a disease-specific pool by joining all direct Open Targets disease–protein associations to random-split baseline pair keys, and excludes pairs without local standardised SMILES or mapped human UniProt sequences.
- The old nine-pair Week 10 candidate set is retained as a separately labelled historical pilot, not the default disease candidate set.
- Selected disease candidates can be scored on demand by the saved Week 12 Fusion V1 random-split checkpoint.
- The Evidence Router can display saved live retrieval runs, actual Europe PMC article metadata/abstracts, and human SUPPORT / CONTRADICT / UNKNOWN annotations.
- Europe PMC query expansion uses ChEMBL preferred names and searchable synonyms where available; retrieved records remain UNANNOTATED until human review.
- Model Evidence separates total available Network 1/Network 2 dataset size from the row-capped Fusion V1 train/calibration/test sample sizes.
- Empty conformal sets remain low-priority abstentions in the combined intent-budget allocation.

Important validation boundaries:
- The candidate pool source is the random-split classical-baseline prediction artifact. The classical probability is not displayed as a Fusion V1 prediction.
- Pair-level overlap between this pair pool and the separate Fusion V1 training subset has not yet been independently audited. Live Fusion scores on this pool are exploratory prioritisation results, not independent test estimates.
- The Week 12 Fusion V1 checkpoints remain row-capped pilot models: about 5,000 training, 1,000 calibration and 2,000 test rows per split. Full-dataset Fusion V1 is still unavailable; 1,905,586 is the Network 1 measured-pair count, not the Fusion training count.
- The policy matrix and simulator preview are deterministic rules only. Actual literature retrieval runs only after a disease-linked candidate is scored and the Europe PMC action is triggered.
- Live run JSON and reviewer annotations are local under `outputs/live_retrieval/` and git-ignored.
- GitHub CI now includes backend workflow tests and a frontend typecheck/lint/test/build job. A green CI run does not replace the required local data-backed smoke test against the workstation's Parquet files, ChEMBL database and Fusion checkpoints.

The local Windows workflow and runbook are documented in `docs/FRONTEND_BACKEND_INTEGRATION.md`. Do not claim this branch is fully data-validated until the live disease-candidate endpoint, real Fusion scoring, Europe PMC retrieval and annotation round-trip have been run locally.

## Local prototype

The local Streamlit application uses DuckDB queries over curated Parquet files and a Cytoscape graph view. It demonstrates disease → protein → measured compound exploration, node profiles and on-demand pair prediction. Measured Network 1 edges are kept distinct from model-predicted overlays. The app is a local prototype, not a live API ingestion service or continuously updating graph database.

Demonstrated examples:
- Bilateral breast cancer (EFO_0022984): 5 protein nodes, 25 compound nodes, 22 measured ACTIVE links and 3 measured INACTIVE links.
- Pheochromocytoma/paraganglioma syndrome 4 (MONDO_0007273): 15 protein nodes, 75 compound nodes, 50 measured ACTIVE links and 25 measured INACTIVE links.

These are graph neighbourhood counts under the selected UI filters/limits, not the complete disease network.

## Next work

1. Improve compound synonym and target-alias query construction and rerun all four strategies on a fixed candidate pool.
2. Broaden and balance the human-reviewed evidence set, especially mechanistic and counter-evidence records.
3. Complete a defensible matched-budget comparison with transparent denominators; report null or negative findings if that is what the data support.
4. Repeat fusion experiments with multiple seeds and evaluate modality ablations and temporal calibration.
5. Improve graph labels/layout and verify the complete disease → protein → compound → prediction → evidence journey.
6. Keep LLM synthesis, explainable-AI attribution and live network expansion as future work until implemented and evaluated.

## Research safeguards

- Keep measured DTI, predicted DTI and curated disease associations separate with provenance.
- Do not convert untested pairs, absent papers or technical failures into INACTIVE or CONTRADICT.
- Do not interpret Open Targets association scores as probabilities or causality.
- Do not claim prospective performance, clinical efficacy, adaptive retrieval benefit or guaranteed conformal coverage.
- Do not commit raw local Parquet datasets, local model checkpoints/caches, private annotation sheets or retrieval strategy keys.
- Weekly progress documentation is under `reports/week12/`.
