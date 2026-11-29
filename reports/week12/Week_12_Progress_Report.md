# TrustDTI — Week 12 Progress Report

**Reporting date:** 29 November 2026  
**Reporting window:** 23–29 November 2026  
**Project:** [PRJ-35] TrustDTI — An Uncertainty-Aware Drug–Protein Interaction Network with Evidence-Guided Drug Repurposing  
**Programme:** MSc Data Science, Semester III · Academic Year 2026–27  
**Team:** Abhishek Raj Urs KS (25PG00003) and Acchutha KS (25PG00004)  
**Faculty guide:** Dr. Shubhada Hegde, Associate Professor, School of Biosciences  
**Repository:** https://github.com/Itsabhirajurs/Trust_DTI

> This report records work supported by the project records and local execution outputs available by 29 November 2026. It does not claim external validation, clinical usefulness, a successful adaptive-retrieval hypothesis or completion of the full future system.

## 1. Executive summary

Week 12 focused on connecting the main TrustDTI data, model, evidence and interface components and preparing a usable local prototype. The project has two curated networks: Network 1 contains measured compound–protein interactions, and Network 2 links proteins to diseases using Open Targets 26.09. The corrected Network 2 validator passed all 17 critical checks.

A ChemBERTa + ESM-2 fusion model was compared with the Morgan-fingerprint + protein-family logistic-regression baseline across random, drug-cold, target-cold and temporal pilot splits. Fusion achieved higher raw ROC-AUC on all four sampled test splits. This is a row-capped, single-run comparison, not external or prospective validation.

The Fusion V1 predictor was integrated locally. Its tests passed 14/14, a real-pair CPU parity smoke test passed within tolerance, and the selected full regression suite reported 99 passed and 1 deselected. A disease-first Streamlit prototype detected five expected local datasets and demonstrated disease search, a three-layer disease–protein–compound graph, protein/compound profiles and pair-level prediction.

A small human-reviewed evidence set contains eight unique candidate–publication pairs: seven SUPPORT and one UNKNOWN, with no CONTRADICT labels. All reviewed records were disease-context evidence. Therefore, the pilot does not test whether the router finds mechanistic or counter-evidence, and no improvement in evidence precision or counter-evidence recall is claimed.

## 2. Project objective and V1 scope

TrustDTI investigates whether drug–protein interaction predictions become more useful for research prioritisation when prediction uncertainty and curated protein–disease context guide literature retrieval.

The current system aims to:
1. Build a curated network of measured compound–protein pairs with explicit ACTIVE and INACTIVE labels; unmeasured pairs remain untested.
2. Predict candidate interactions using classical and pretrained molecular/protein representations.
3. Calibrate model probabilities and return prediction sets that express uncertainty.
4. Link proteins to diseases using curated association records.
5. Use deterministic rules to allocate literature search effort and preserve source provenance for human review.
6. Provide a local interface for disease-first network exploration and pair-level prediction.

Real-time ingestion, continuous graph updates, LLM-generated summaries and explainable-AI attribution are not completed features in this V1 release.

## 3. Work completed during Week 12

### 3.1 Fusion model and inference integration

The V1 model uses frozen ChemBERTa compound representations (384 dimensions) and ESM-2 protein representations (320 dimensions), concatenated into 704 input features for a compact multilayer perceptron.

- ChemBERTa embedded 28,315 of 28,332 available compounds. Seventeen overlength strings were excluded from this experiment; they were not relabelled INACTIVE.
- ESM-2 embeddings were generated for 1,807 human protein sequences. 274 long sequences required chunking and residue-weighted aggregation; cross-chunk context is not retained.
- Four split-specific checkpoints, scalers and calibration/conformal settings were packaged for local inference. These are separate evaluation models, not an ensemble.
- Fusion predictor tests passed 14/14.
- A real-pair CPU smoke test reproduced the reference calibrated probability within the 0.005 tolerance (absolute difference approximately 0.00013).
- The selected full regression suite reported 99 passed and 1 deselected.

### 3.2 Disease-first local application

A Streamlit prototype was built around local Parquet data. The Data & Provenance page detected five expected datasets: Network 1, Network 2 overall-direct associations, standardized compounds, UniProt sequences and ChEMBL targets. The Disease Explorer performs bounded local queries and renders a disease–protein–compound neighbourhood. Selected nodes open detail panels with identifiers and measured links.

| Disease selected | Protein nodes | Compound nodes | ACTIVE links | INACTIVE links |
|---|---:|---:|---:|---:|
| Bilateral breast cancer (EFO_0022984) | 5 | 25 | 22 | 3 |
| Pheochromocytoma/paraganglioma syndrome 4 (MONDO_0007273) | 15 | 75 | 50 | 25 |

These counts describe the graph neighbourhood returned under selected UI limits and filters, not the complete disease network. A selected SDHB profile (UniProt P21912) displayed a disease association score of 0.111 and evidence count 1 for the bilateral breast cancer entry. A compound profile also showed an EGLN3 (Q9H6Z9) measured INACTIVE link with median pChEMBL 4.6696 and four exact observations.

A Fusion V1 target-cold CPU prediction was run in the app for a BRCA1 (P38398)–compound pair. Displayed calibrated P(ACTIVE) was 0.171, predicted label INACTIVE, and conformal set INACTIVE. This is an application workflow smoke test, not independent model validation or a new experimental result.

### 3.3 Human-reviewed literature evidence and policy pilot

The accepted human-reviewed ledger contains eight unique candidate–publication pairs: seven SUPPORT, one UNKNOWN and zero CONTRADICT. All reviewed publications were classified as DISEASE_CONTEXT.

| Strategy | Strategy exposures | Candidate coverage (of 9) | SUPPORT/CONTRADICT precision |
|---|---:|---:|---:|
| fixed | 3 | 3 (33.3%) | 0.667 |
| uncertainty_only | 0 | 0 (0%) | Not defined |
| disease_only | 8 | 3 (33.3%) | 0.875 |
| combined | 4 | 2 (22.2%) | 0.750 |

The 15 strategy exposures represent eight unique candidate–publication pairs; they are not 15 independent publications. Precision values are descriptive for this small set. Since all evidence was disease-context and no CONTRADICT record was found, the pilot cannot assess counter-evidence discovery. No strategy is claimed to be generally superior.

## 4. Dataset and network status

### 4.1 Network 1 — measured compound–protein interactions

Network 1 was built from human-target ChEMBL and BindingDB activity records, after standardisation, target mapping, aggregation and explicit label curation. The processed table contains:

- 1,905,586 compound–protein pairs
- 1,006,840 compounds
- 2,312 proteins
- 748,430 ACTIVE and 1,157,156 INACTIVE pairs
- Four split definitions: random, drug-cold, target-cold and temporal

Earlier validation passed 13 checks and confirmed one retained row per compound–protein pair. ACTIVE and INACTIVE describe measured evidence under the project rules. No usable measurement is not an INACTIVE label. A missing edge is not a negative result.

### 4.2 Network 2 — curated protein–disease associations

Open Targets 26.09 was used for protein–disease mapping and associations:

- 2,295 high-confidence UniProt-to-target mappings
- 1,739,224 source-specific direct association records
- 1,633,220 overall-direct association records
- 21,268 disease IDs
- Corrected joint validation: 17/17 critical checks passed; zero warnings

The overall-direct score is a disease-context prioritisation signal. It is not a causal probability and does not establish that a compound binds the protein.

## 5. Fusion model evaluation

Each split used approximately 5,000 training rows, 1,000 calibration rows and 2,000 test rows. Both models were evaluated on the same retained pair rows. The table reports raw test ROC-AUC; positive-slope Platt calibration preserves ranking and therefore does not change ROC-AUC.

| Split | Classical baseline ROC-AUC | Fusion ROC-AUC | Difference |
|---|---:|---:|---:|
| Random | 0.8096 | 0.8663 | +0.0567 |
| Drug-cold | 0.7782 | 0.8698 | +0.0916 |
| Target-cold | 0.8002 | 0.8343 | +0.0341 |
| Temporal | 0.6108 | 0.7084 | +0.0976 |

After Platt calibration, fusion also had higher balanced accuracy and lower Brier score on all four pilot splits. Calibrated ECE favoured fusion on drug-cold, target-cold and temporal; random ECE slightly favoured the baseline (0.0223 baseline vs 0.0277 fusion). Temporal calibration remains a weakness (fusion ECE 0.1824).

Conformal prediction used alpha = 0.10 and a separate reference subset after probability calibration. Fusion empirical overall test coverage was 89.38% random, 88.99% drug-cold, 93.35% target-cold and 80.72% temporal. Temporal classwise coverage was 95.19% for ACTIVE and 67.98% for INACTIVE. Nominal 90% is not a guaranteed future coverage rate under pair dependence, group separation and temporal shift.

## 6. Application and integration validation

| Check | Result |
|---|---|
| Five expected local datasets detected | Passed |
| Disease search and selection | Demonstrated |
| Disease–protein–compound graph generation | Demonstrated |
| Protein profile and measured compound links | Demonstrated |
| Compound profile and reverse traversal | Demonstrated in local walkthrough |
| Fusion V1 predictor unit tests | 14/14 passed |
| Real-pair CPU parity smoke test | Passed within 0.005 tolerance |
| Selected full regression suite | 99 passed, 1 deselected |

The graph is a view over local Parquet networks, not a continuously updating graph database. Model-predicted edges are shown separately from measured edges. A selected-pair result is a software demonstration, not a prospective benchmark.

## 7. Challenges and limitations

1. Only eight unique candidate–publication pairs were human-reviewed.
2. All reviewed records were disease-context; no mechanistic or counter-evidence record was retrieved.
3. No CONTRADICT labels were present, so counter-evidence recall cannot be assessed.
4. The fusion comparison is row-capped and single-run; repeated seeds and confidence intervals are not available.
5. Fusion and baseline use different input modalities, so improvement cannot be attributed to architecture alone.
6. Temporal calibration and INACTIVE-class empirical conformal coverage remain weaknesses.
7. The application uses local curated Parquet data; real-time API ingestion and continuous graph expansion are not implemented.
8. LLM-generated summaries and feature-attribution explanations have not been implemented in V1.

## 8. Plan for the next stage

1. Refine Europe PMC queries with validated compound synonyms/identifiers and target aliases.
2. Increase and balance literature coverage, especially mechanistic and counter-evidence searches.
3. Add further human-reviewed publications with SUPPORT / CONTRADICT / UNKNOWN labels.
4. Repeat the matched-budget policy evaluation with explicit denominators; do not claim an advantage unless supported by measurements.
5. Repeat Fusion V1 runs with multiple seeds and, where possible, ChemBERTa-only, ESM-2-only and modality-matched baseline comparisons.
6. Investigate temporal calibration and the lower INACTIVE-class empirical coverage.
7. Improve graph labels/layout and verify the disease → protein → compound → prediction → evidence workflow.
8. Keep LLM summaries, explainable-AI attribution and real-time network expansion as future work until implemented and evaluated.

## 9. Development hours

Actual development hours were not available in the supplied evidence. Team members should enter hours from their own time records. No hours are inferred from file timestamps or Git commits.

## 10. References and data sources

1. ChEMBL Database, release 37. https://www.ebi.ac.uk/chembl/
2. BindingDB, 2026-09 release. https://www.bindingdb.org/
3. UniProt Knowledgebase. https://www.uniprot.org/
4. Open Targets Platform, release 26.09. https://platform.opentargets.org/ and https://platform-docs.opentargets.org/associations
5. DeepChem/ChemBERTa-77M-MLM. https://huggingface.co/DeepChem/ChemBERTa-77M-MLM
6. Facebook ESM-2 8M. https://huggingface.co/facebook/esm2_t6_8M_UR50D
7. Europe PMC REST API. https://europepmc.org/RestfulWebService
8. TrustDTI source repository and project records. https://github.com/Itsabhirajurs/Trust_DTI
