# TrustDTI frontend + Week 12 Fusion V1 backend integration

## What this integration connects

- Next.js frontend (port 3000) to a local FastAPI backend (port 8000).
- Network 1 measured DTI, Network 2 curated disease associations, the frozen Week 10 candidate set, baseline metrics, and Week 12 evidence.
- The preserved Week 12 ChemBERTa + ESM-2 Fusion V1 predictor, using the four original split-specific checkpoints and their scaler/calibration metadata.

The dashboard reads existing local artifacts. The disease-aware workflow added on `feature/disease-aware-retrieval-pipeline` can select candidates for the active disease, run the preserved Week 12 Fusion V1 checkpoint, execute live Europe PMC searches, and save human evidence annotations locally. It does not regenerate the source datasets or create a continuously updating graph. The original research data and model binaries remain on the workstation and are not committed.

## Supported folder layouts

The original data workspace is `C:\Users\91701\code\Trust_DTI`. The integration clone may be nested inside it or beside it:

```text
# Nested clone (as used in the earlier terminal path)
Trust_DTI/
  data/
  reports/
  outputs/
  models/fusion_v1/
  .venv/
  Trust_DTI_Frontend/  # Git clone on feature/frontend-integration
    api/
    frontend/
    src/

# Sibling clone is also supported
code/
  Trust_DTI/           # local data/model workspace + .venv
  Trust_DTI_Frontend/  # Git clone on feature/frontend-integration
```

`start_api.ps1` looks for the original `data\processed\network1_v1.parquet` and reuses the original project `.venv`. To bypass auto-detection, set `TRUSTDTI_ARTIFACT_ROOT` to the original Trust_DTI folder.

## Install dependencies

Run from the integration clone root in PowerShell:

```powershell
$artifactRoot = "C:\Users\91701\code\Trust_DTI"
$python = Join-Path $artifactRoot ".venv\Scripts\python.exe"

& $python -m pip install -r requirements-api.txt
& $python -m pip install -r requirements-fusion.txt
```

The first real SMILES/sequence prediction uses pinned Hugging Face encoder revisions (`DeepChem/ChemBERTa-77M-MLM` and `facebook/esm2_t6_8M_UR50D`). Their encoder weights must be available in the local Hugging Face cache; internet may be needed on first prediction. Start with CPU inference.

## Configure frontend

Copy `frontend/.env.local.example` to `frontend/.env.local`. The default API URL is `http://127.0.0.1:8000`. This file is ignored by Git.

## Start both servers

Terminal 1, from the integration clone root:

```powershell
.\scripts\dev\start_api.ps1
```

Terminal 2, from the integration clone root:

```powershell
.\scripts\dev\start_web.ps1
```

Open `http://localhost:3000`. API documentation: `http://127.0.0.1:8000/docs`. Health check: `http://127.0.0.1:8000/api/health`.

## Fast API cross-check

With the backend running, open a third PowerShell terminal at the integration clone root:

```powershell
.\scripts\dev\check_api.ps1
```

This checks health, overview, disease search/detail, candidates, router policy/simulation, model evidence, baseline metrics, and Fusion V1 status/metrics. To also run one actual prediction through the saved Fusion V1 checkpoint:

```powershell
.\scripts\dev\check_api.ps1 -ScoreFirstCandidate
```

The first inference may need to download the pinned ChemBERTa and ESM-2 encoder weights. The prediction check has a 10-minute request timeout.

## Verify

From the integration clone root, in a third terminal:

```powershell
$env:TRUSTDTI_ARTIFACT_ROOT = "C:\Users\91701\code\Trust_DTI"
$python = Join-Path $env:TRUSTDTI_ARTIFACT_ROOT ".venv\Scripts\python.exe"

& $python -m compileall -q api src
& $python -m pytest tests\test_data_access_candidates.py tests\test_fusion_predictor.py -q
& $python -m pytest tests\test_api.py tests\test_fusion_api_contract.py -q
```

The first pair checks schema normalization and the saved checkpoint inference path. The API tests read the real local Parquet/CSV/JSON artifacts and include the expected Week 12 disease examples and candidate counts. Do not treat a green frontend build alone as proof that those data-backed requests work.

## Live Fusion V1 scoring

The scorer uses `models/fusion_v1/` in the original artifact root, not a reproduction model. It supports `random`, `drugcold`, `targetcold`, and `temporal` split checkpoints. The four are separate models, not an ensemble. `targetcold` is the default.

A manual SMILES + protein sequence request runs the pinned ChemBERTa and ESM-2 encoders, concatenates their 384-D and 320-D embeddings, and passes the 704-D vector to the selected saved MLP checkpoint, scaler, Platt calibration and conformal threshold. Candidate scoring reads the candidate's SMILES and UniProt sequence from the existing local Parquet files.

Full-dataset Fusion V1 is not available in this Week 12 artifact bundle; the API reports it as unavailable instead of substituting a different model. Predictions are prioritisation signals, not proof of binding or efficacy.

## Data safety

Do not commit `data/`, model `.pt` checkpoints, `.joblib` scalers, ChEMBL SQLite, credentials, raw retrieval records, private annotation sheets, or retrieval strategy keys. The integration code and tests can be committed; the data and model binaries remain local.


## Disease-aware candidate → Fusion V1 → Europe PMC workflow

The live research path is:

1. In Disease Explorer, select a disease and choose **Review candidates for this disease**.
2. The API joins all direct Open Targets associations for that disease to the random-split held-out pair-key artifact at `reports/model_baseline/baseline_predictions_random_morgan_family.csv`.
3. Only pairs with a local standardised compound SMILES and a mapped human UniProt sequence are returned. The historical Week 10 nine-pair review sample remains separate and is available explicitly as `/candidates?pilot=week10`.
4. Select a pair and run the **random** Week 12 Fusion V1 checkpoint. The candidate pool is based on random-split baseline pair keys; the baseline probability is not displayed as a Fusion prediction. Pair-level overlap between this pool and the separate Fusion V1 training subset has not yet been independently audited, so these live scores are exploratory prioritisation signals, not independent test estimates.
5. Choose **Apply router policy and search Europe PMC**. The API uses the actual Fusion V1 conformal set plus the selected disease-anchor tier to determine the fixed policy and allocate up to five search-result slots across mechanistic, counter-evidence, disease-context and general queries. A confidently INACTIVE set normally produces STOP and zero queries. For an explicitly requested negative-result review, Candidate Triage also exposes **Search counter-evidence anyway (override STOP)**. This preserves the STOP decision in the saved run but allocates the budget to COUNTER and GENERAL searches only; the override is recorded separately.
6. Europe PMC queries use ChEMBL preferred names and searchable synonyms when available. Retrieved records are saved as `UNANNOTATED`. A person must open the publication and assign `SUPPORT`, `CONTRADICT` or `UNKNOWN`, with an optional reviewer note.
7. The saved run is opened in Evidence Router at `/router?run_id=<run-id>`. Live records and reviewer annotations are stored under `outputs/live_retrieval/`, which is git-ignored and must remain local.

New API endpoints:

| Endpoint | Purpose |
|---|---|
| `GET /api/diseases/{disease_id}/candidates` | Disease-specific scoreable pair pool, with pagination |
| `POST /api/diseases/{disease_id}/candidates/{candidate_id}/score` | Run actual Week 12 Fusion V1 inference |
| `POST /api/diseases/{disease_id}/candidates/{candidate_id}/evidence` | Re-score, route and perform live Europe PMC retrieval |
| `GET /api/evidence-runs/{run_id}` | Load a saved live evidence run |
| `POST /api/evidence-runs/{run_id}/annotations/{record_id}` | Save a human evidence label and note |

The router's policy matrix and simulator remain deterministic rule references. They are not themselves literature searches. The historical nine-candidate route table is shown only when explicitly requested with `/router?pilot=week10`.

## Dataset size versus Fusion training size

Network 1 contains 1,905,586 measured compound–protein pairs. That is the available research dataset size, **not** the number of examples used to train the preserved Week 12 Fusion V1 checkpoints. Each saved split checkpoint is a row-capped pilot (approximately 5,000 training rows, 1,000 calibration rows and 2,000 test rows). The four split checkpoints are separate models, not an ensemble. No full-dataset Fusion V1 checkpoint is present in this workspace; the UI must not describe the pilot as full-data training.

Model Evidence metrics are recorded, reproducible benchmark results. They do not change when a user runs an individual live prediction. Live candidate predictions are produced by the Fusion Scoring API.


## End-to-end local smoke test

With the FastAPI and Next.js servers running, execute from the TrustDTI code root:

```powershell
# Follow the automatic routing policy
.\scripts\dev\demo_disease_workflow.ps1 -DiseaseId EFO_0022984 -DocumentBudget 5

# For a confidently INACTIVE pair, explicitly retrieve counter-evidence anyway
.\scripts\dev\demo_disease_workflow.ps1 -DiseaseId EFO_0022984 -DocumentBudget 5 -OverrideStop
```

The script checks API health, loads the first page of disease-linked scoreable pairs, prompts for a candidate, calls the real Week 12 Fusion V1 random-split scorer, triggers the combined Europe PMC retrieval endpoint, and prints the saved Evidence Router URL. Missing compound names are shown using the ChEMBL identifier or a shortened InChIKey, never as `nan`. The optional `-OverrideStop` flag preserves the model's STOP decision but explicitly requests counter-evidence and general-context literature searches. It runs actual local inference and makes actual Europe PMC requests; it is not a mock/demo fixture. The selected disease may return zero eligible pairs if none of its associated targets and available compound pairs have both local model inputs.

## Full-scale Fusion V1.1 model import and runtime

The supplied handover ZIP contains a primary seed-42 full-cohort model bundle. It is distinct from the Week 12 row-capped Fusion V1 checkpoint. The development branch includes a separate inference adapter; it does not overwrite the pilot predictor.

### Install the local artifacts

Run from the repository code root after pulling `feature/disease-aware-retrieval-pipeline`:

```powershell
.\scripts\dev\import_fusion_v1_full_package.ps1 -PackageZip "C:\path\to\fusion_v1_full_seed42_2026-12-09.zip"
.\.venv\Scripts\python.exe -m pip install -r requirements-fusion.txt
```

The importer:
- verifies all entries in the ZIP's SHA256SUMS file;
- checks the primary model ID, artifact version and 704→256→2 architecture;
- stages four split checkpoints, four StandardScaler joblib files, four calibration JSON files, four metrics JSON files, the manifest and the full-model seed-variance report;
- swaps the staged package into `models/fusion_v1_full/` under the configured artifact root, retaining a backup if an earlier full model folder exists.

Install a PyTorch CPU or CUDA build compatible with the local workstation if one is not already installed. The pinned ChemBERTa and ESM-2 model snapshots are fetched on first inference if they are not present in the Hugging Face cache.

### Verify the model

Restart FastAPI after import. Then run:

```powershell
Invoke-RestMethod "http://127.0.0.1:8000/api/fusion/status?variant=full"
Invoke-RestMethod "http://127.0.0.1:8000/api/fusion/metrics/random?variant=full"
```

The status response must report `available: true`, model ID `fusion-v1-full-20261204T184537Z`, seed 42, four splits and no missing artifacts.

Fusion Scoring defaults to V1.1 when the full package is installed. Select **Week 12 Fusion V1 · row-capped pilot** to run the original comparator. The app does not silently substitute one model for the other.

Disease-linked Candidate Triage and its Europe PMC evidence endpoint use V1.1 by default. The Evidence Router records the model ID, split, probability and conformal set used for each literature run.

### V1.1 calibration and result semantics

The full model uses a two-logit head and temperature scaling, followed by marginal and Mondrian conformal prediction. It does not use the pilot's Platt slope/intercept. The displayed conformal set is the Mondrian class-conditional set; the saved marginal set is returned separately.

Seed-42 temporal Mondrian coverage is approximately 70.02%, materially below the nominal 90% level. Do not describe temporal prediction sets as reliable 90% sets. The target-cold diagnostic also shows weaker protein-disjoint validation performance than the standard in-distribution validation. No external validation is included. See `docs/FUSION_V1_1_FULL_SCALE.md` for full metrics and seed variance.

The supplied bundle contains five additional full-cohort seeds (1–5) and twenty pilot seeds. Only the primary seed-42 weights are installed by the importer; the five-seed full-model results are included in `seed_variance.json` and shown in Model Evidence. Extra seed checkpoints are retained in the original handover ZIP and are not required for V1.1 inference.


After importing V1.1 and restarting FastAPI, run the compact artifact check:

```powershell
.\scripts\dev\check_fusion_v1_full.ps1
```

This loads the model status and metric records for all four splits. Then run the existing disease workflow demo; its disease-linked scoring and Europe PMC endpoint use V1.1 by default.