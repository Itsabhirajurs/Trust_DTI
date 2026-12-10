# Fusion V1.1 audit findings for the GMPS external challenge case

This audit uses the preserved fusion-v1-full-20261204T184537Z model package that was available in the conversation, including its model card, embedding notes, fusion predictor and training source. The local live application outputs supplied for the GMPS pair are recorded below as challenge-case evidence.

## 1. Observed GMPS challenge case

The exact model outputs supplied for the same custom pair (CHEMBL5094230-associated SMILES + human GMPS P49915 sequence) were:

| Head | P(ACTIVE) | P(INACTIVE) | Predicted class | Conformal set |
|---|---:|---:|---|---|
| Random | 0.0236 | 0.9764 | INACTIVE | INACTIVE only |
| Temporal | 0.0026 | 0.9974 | INACTIVE | INACTIVE only |
| Drug-cold | 0.0610 | 0.9390 | INACTIVE | INACTIVE only |
| Target-cold | 0.1109 | 0.8891 | INACTIVE | INACTIVE only |

The pair was checked against the entire Network 1 Parquet file: its compound parent InChIKey and the GMPS accession P49915 both returned absent. The experimental reference used for this challenge case is a patent-derived biochemical assay with reported IC50 6.20 nM against recombinant human GMPS. This is one external challenge point, not a representative benchmark and not two independent experimental confirmations.

## 2. Concrete implementation limitations

### 2.1 Global pooled embeddings do not explicitly model an interaction interface

The V1.1 implementation mean-pools ChemBERTa token states to one 384-dimensional compound vector and ESM-2 token states to one 320-dimensional protein vector. The scorer concatenates those vectors, applies the saved scaler, and passes the 704 values to the split-specific MLP. No compound-token/protein-residue cross-attention, binding-pocket representation, or covalent-reaction representation is computed.

This architecture can learn statistical associations between whole-molecule and whole-protein embeddings, but it does not directly learn which atoms may contact which residues. It may therefore miss target-specific or mechanism-specific interactions, especially for entities outside the supervised training support.

### 2.2 Frozen encoders limit task adaptation

Both foundation encoders are frozen during the documented V1 feature generation. The learned interaction function is a compact 704 -> 256 -> 2 MLP. New entities can still be embedded, but the supervised head has only learned interaction patterns from the compounds and targets represented in its labelled training data.

### 2.3 Cold-head early stopping is not fully cold-start aligned

In the preserved training source, the head-training function uses a row-level stratified train/validation split of the training partition for early stopping. The drug-cold and target-cold validation rows therefore share compound scaffolds or target identities with the optimisation rows. Final calibration/test partitions remain group-disjoint according to the original split rules, but model selection uses an easier in-distribution validation sample.

A separate target-disjoint diagnostic in the bundle reported best protein-disjoint validation ROC-AUC 0.8034 versus in-distribution validation AUC around 0.9868. This is evidence that the validation regime changes the observed difficulty.

### 2.4 The scaler currently sees internal validation rows

The training loop fits StandardScaler on the whole declared training partition before the head-training function carves out its internal validation rows. This is unsupervised feature exposure rather than label leakage, but it makes the validation pipeline less clean. V2 training should create validation indices first, then fit all learned transforms on optimisation rows only.

### 2.5 No supervised double-cold benchmark exists in V1

The documented heads are random, drug-cold, target-cold and temporal. There is no head trained and calibrated on an evaluation design where both compound scaffolds and protein sequence clusters are disjoint across training, calibration and test. The four V1 heads cannot be relabelled as a double-cold model after the fact.

### 2.6 Calibration does not transfer automatically to double-cold OOD inputs

Temperature scaling and Mondrian conformal quantiles were estimated from the original split-specific calibration partitions. Their stated coverage relies on the calibration/test assumptions for those regimes. A pair whose compound and protein are both absent from the entire Network 1 universe is outside those demonstrated regimes. A singleton INACTIVE conformal set is not a guarantee that such an out-of-distribution pair is inactive.

### 2.7 The supervised target universe is much smaller than the human proteome

Network 1 contains 2,312 proteins. ESM-2 can generate a vector for a sequence outside that set, but the supervised head has not learned interaction patterns over all human proteins. A UniProt proteome download broadens the searchable sequence catalogue; it does not provide activity labels.

### 2.8 Endpoint aggregation can blur biological meaning

V1's pair labels pool IC50, Ki, Kd and EC50-derived activity into one binary classification task. These assays have different biological interpretations and context. For V2, preserve raw measurements and use endpoint-conditioned tasks (for example, binding affinity versus functional inhibition) rather than implying one universal interaction probability.

### 2.9 Reproducibility metadata is not fully enforced

The package records Hugging Face model snapshot IDs but its loader does not consistently pin explicit revisions. V2 should pin encoder and tokenizer revisions, RDKit/Transformers versions, source snapshots and preprocessing hashes.

## 3. Required fixes, ordered by dependency

1. Add sequence-cluster-based double-cold split and leakage audit.
2. Change early stopping to match the evaluation regime: scaffold-group validation for drug-cold; sequence-cluster validation for target-cold; time-forward validation for temporal; stratified pair validation only for random.
3. Fit scalers and every learned preprocessing step on the optimisation subset only.
4. Build a dedicated double-cold calibration/test run; never reuse V1 quantiles for its predictions.
5. Add nearest-neighbour chemical similarity and protein sequence similarity diagnostics; calibrate warning/abstention behaviour against double-cold validation.
6. Expand measurement data and retain assay endpoint/source provenance.
7. Experiment with a retrieval dual encoder plus pairwise atom/residue interaction reranker.
8. Build target-to-compound and compound-to-target screening over named, versioned catalogues.

## 4. Non-negotiable interpretation rule

A model that emits a score for an unseen input has shown that it can compute an output. It has not shown that the output is reliable. Reliability must be demonstrated on held-out double-cold and external experimental benchmarks, with calibration, novelty-distance and screening-ranking metrics.
