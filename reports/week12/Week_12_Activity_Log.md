# TrustDTI — Week 12 activity log

**Reporting date:** 29 November 2026  
**Evidence window:** 23–29 November 2026  
**Evidence basis:** local test results and application screenshots supplied during the project work; no hours inferred.

## Model integration and validation

- Integrated the local Fusion V1 predictor package with four split-specific checkpoints and calibration/scaler artifacts.
- Ran Fusion V1 predictor tests: 14 passed.
- Ran a real-pair CPU parity smoke test. The calibrated probability differed from the saved reference by approximately 0.00013, within the 0.005 tolerance; the conformal set matched.
- Ran the selected full TrustDTI regression suite: 99 passed, 1 deselected.

## Evidence review

- Completed human review for eight unique candidate–publication pairs in the accepted pilot set.
- Recorded seven SUPPORT and one UNKNOWN; no CONTRADICT labels were present.
- All reviewed records were classified as DISEASE_CONTEXT. Counter-evidence and mechanistic coverage therefore remain unresolved.

## Disease-first prototype

- Ran the local Streamlit application with five expected local datasets detected.
- Tested disease search and graph generation for bilateral breast cancer and pheochromocytoma/paraganglioma syndrome 4.
- Tested protein and compound profile inspection, including SDHB (P21912) and a compound-linked EGLN3 (Q9H6Z9) record.
- Demonstrated a target-cold Fusion V1 CPU prediction (P(ACTIVE)=0.171; predicted INACTIVE; conformal set INACTIVE) for the selected BRCA1 pair. This is an application smoke test, not independent evaluation.
- Confirmed the UI distinguishes measured Network 1 edges from model-predicted overlays.

## Open items

- Repeat-seed model evaluation and improved temporal calibration.
- Broader and more balanced literature retrieval with mechanistic and counter-evidence records.
- Larger blinded human-reviewed evidence set and matched-policy evaluation.
- Prototype visual refinements and complete end-to-end demonstration.
- Actual development hours should be entered from the team's records.
