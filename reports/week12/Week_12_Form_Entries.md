# Week 12 — form-ready progress entries

**Reporting date:** 29 November 2026  
**Project:** TrustDTI — An Uncertainty-Aware Drug–Protein Interaction Network with Evidence-Guided Drug Repurposing  
**Team:** Abhishek Raj Urs KS (25PG00003); Acchutha KS (25PG00004)  
**Guide:** Dr. Shubhada Hegde  
**Academic year:** 2026–27

## Tasks & Work Completed During This Week

Integrated the trained ChemBERTa + ESM-2 Fusion V1 predictor into the local TrustDTI repository and validated the inference path. The fusion predictor test suite passed 14/14 tests. A real compound–protein pair CPU smoke test reproduced the reference calibrated probability within the 0.005 tolerance, and the selected full regression suite reported 99 passed and 1 deselected. Completed a small human review of the accepted literature set: eight unique candidate–publication pairs were reviewed, with seven SUPPORT and one UNKNOWN label; no CONTRADICT label was assigned, and all reviewed records were disease-context evidence. Built and locally tested a disease-first Streamlit prototype using the five expected local Parquet datasets. The prototype supports disease search, interactive disease–protein–compound graph exploration, protein and compound profiles, and pair-level Fusion V1 prediction. Demonstrated the explorer on bilateral breast cancer and pheochromocytoma/paraganglioma syndrome 4 and recorded a Fusion V1 target-cold CPU application smoke-test result. Kept measured DTI edges separate from predicted overlays and preserved source/label provenance.

## Results / Evidence

- Network 1: 1,905,586 measured compound–protein pairs; 1,006,840 compounds; 2,312 proteins; 748,430 ACTIVE and 1,157,156 INACTIVE.
- Network 2: 1,739,224 source-specific and 1,633,220 overall-direct records; 2,295 mapped targets; 21,268 disease IDs; corrected local joint validation 17/17 checks passed.
- Fusion V1 raw ROC-AUC (baseline → fusion): random 0.8096 → 0.8663; drug-cold 0.7782 → 0.8698; target-cold 0.8002 → 0.8343; temporal 0.6108 → 0.7084.
- Fusion V1 integration: 14/14 predictor tests passed; real-pair CPU parity smoke test passed within tolerance; selected full regression suite 99 passed, 1 deselected.
- Prototype: five local datasets detected; disease-first graph and node profiles demonstrated. Bilateral breast cancer example: 5 protein nodes, 25 compound nodes, 22 measured ACTIVE links and 3 measured INACTIVE links. Pheochromocytoma/paraganglioma syndrome 4 example: 15 protein nodes, 75 compound nodes, 50 measured ACTIVE links and 25 measured INACTIVE links.
- Human-reviewed evidence: eight unique candidate–publication pairs; 7 SUPPORT, 1 UNKNOWN, 0 CONTRADICT; all DISEASE_CONTEXT.

## Roadblocks & Challenges Encountered

The human-reviewed evidence sample is small and limited to disease-context publications. No mechanistic or counter-evidence record was available, so counter-evidence recall and the central adaptive-retrieval hypothesis cannot be evaluated from the current sample. The Fusion V1 comparison is row-capped and single-run, and temporal calibration and inactive-class empirical coverage remain weak. The current disease-first application is a local prototype over curated Parquet datasets; it is not a live-updating knowledge graph. LLM-based synthesis and explainable-AI attribution have not been implemented.

## Plan & Roadmap for Next Week

Improve literature search coverage with controlled compound synonym and target-alias queries, then run a larger fixed-candidate matched-budget comparison. Continue human evidence review using SUPPORT / CONTRADICT / UNKNOWN labels and keep UNKNOWN distinct from CONTRADICT. Repeat model training with multiple seeds and investigate temporal calibration. Refine the disease graph layout and verify the full disease-to-protein-to-compound-to-prediction-to-evidence workflow. Keep live API ingestion and LLM/Explainable-AI features outside the current V1 completion claims unless separately implemented and validated.

## Technologies / Tools Used

Python 3.12.6; pandas; PyArrow; Parquet; RDKit; scikit-learn; PyTorch; ChemBERTa; ESM-2; Hugging Face Transformers; Streamlit; Streamlit Cytoscape; DuckDB; Open Targets 26.09; ChEMBL 37; BindingDB 2026-09; UniProt; Europe PMC REST API; pytest; PowerShell; Git and GitHub.

## Development Hours Invested

Enter actual hours from personal/team time records. Hours have not been inferred from timestamps or Git commits.

## Key Learning Outcome

A useful DTI system needs more than a probability score. Curated interaction labels, realistic train/test splits, probability calibration, prediction sets and disease context must be kept separate and traceable. The current fusion pilot shows improved ROC-AUC over the selected classical baseline on four sampled splits, but it also exposes temporal calibration weaknesses. The retrieval pilot shows that a technically working API can still return an unbalanced evidence set; search coverage and evidence type matter. Human review and transparent UNKNOWN labels are essential before making claims about evidence quality.

## GitHub Repository / Supporting Links

Repository: https://github.com/Itsabhirajurs/Trust_DTI
Week 12 documentation branch: https://github.com/Itsabhirajurs/Trust_DTI/tree/reports/week12-progress-update
Week 12 report folder: https://github.com/Itsabhirajurs/Trust_DTI/tree/reports/week12-progress-update/reports/week12
Project status: https://github.com/Itsabhirajurs/Trust_DTI/blob/reports/week12-progress-update/docs/STATUS.md

## Supporting Documents

- Editable DOCX report and PDF report: included in the downloadable TrustDTI Week 12 report pack.
- Markdown report: `reports/week12/Week_12_Progress_Report.md`
- Form entries: `reports/week12/Week_12_Form_Entries.md`
- Activity log: `reports/week12/Week_12_Activity_Log.md`
- Infographic source: `reports/week12/WEEK12_INFOGRAPHIC.svg`
- Execution evidence: `reports/week12/WEEK12_EXECUTION_EVIDENCE.json`

## Submission Note

This is a Week 12 progress update. It does not claim external or experimental validation, clinical efficacy, a proven adaptive-retrieval advantage, real-time knowledge-graph updates or LLM-based explanation.
