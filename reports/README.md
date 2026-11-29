# TrustDTI — Reports and Experimental Outputs

This directory consolidates experimental results, validation manifests, and formal weekly course submissions.

## Directory Structure

| Folder | Stage / Phase | Description | Key Contents |
|---|---|---|---|
| [stage0/](stage0/) | Stage 1 (Data) | ChEMBL 37 & BindingDB extraction and profiling outputs | Profiles, source distributions and manifests |
| [week2/](week2/) | Stage 2 (Network 1) | Network 1 construction, scope lock and leakage checks | Dataset manifests and validation summaries |
| [week02_dataset_selection/](week02_dataset_selection/) | Course Week 2 | Dataset selection, review, attributes and planning | Report, form entries and figures |
| [week03_data_pipeline/](week03_data_pipeline/) | Course Week 3 | Data pipeline implementation, profiling and trial/error | Report, form entries and figures |
| [week04_network1/](week04_network1/) | Course Week 4 | Network 1 construction and leakage validation | Report, figures and form entries |
| [week06_network1_validation/](week06_network1_validation/) | Course Week 6 | Reproducible Network 1 validation | Validation results and form entries |
| [week07_embedding_pilot/](week07_embedding_pilot/) | Course Week 7 | Sequence audit, embedding pilot and NPZ arrays | Progress report, form entries and figures |
| [week09/](week09/) | Course Week 9 | Open Targets identifier bridge and Network 2 preparation | Mapping audits and bridge outputs |
| [week10/](week10/) | Course Week 10 | Full direct-association extraction, overall-direct anchor, QA correction and adaptive retrieval prototype | Report, infographic, form entries, reproduction guide and extraction summaries |
| [week11/](week11/) | Course Week 11 | Data-backed Network 2 validation, fixed label-blind candidate run, initial four-policy literature retrieval and query diagnostics; human annotation/evaluation remain open | Interim report, SVG infographic, activity log, form entries, diagnostic note, evidence JSON and checklist |
| [week12/](week12/) | Course Week 12 | Fusion V1 inference integration, small human-reviewed evidence pilot and disease-first local Streamlit prototype | Progress report, form entries, activity log, execution evidence JSON and SVG infographic |
| [_build/](_build/) | Tooling | Automated figure and PDF rendering scripts | Figure and report build tools |

## Weekly engineering milestones

- Week 9: Open Targets identifier bridge and Network 2 preparation.
- Week 10: Full direct-association extraction, overall-direct anchor, null-sentinel QA correction and adaptive retrieval prototype.
- Week 11: Local Network 2 validator passed 17/17; nine label-blind candidates generated; initial four-policy Europe PMC run and compound/query diagnostics completed.
- Week 12: Fusion V1 inference integration passed local tests and a real-pair CPU parity smoke test; the selected regression suite reported 99 passed and 1 deselected; a disease-first local Streamlit prototype was demonstrated; eight unique candidate–publication pairs were human-reviewed (7 SUPPORT, 1 UNKNOWN, 0 CONTRADICT). The evidence set is disease-context-only, so adaptive-retrieval benefit remains unproven.

See each weekly folder README for its full report pack.