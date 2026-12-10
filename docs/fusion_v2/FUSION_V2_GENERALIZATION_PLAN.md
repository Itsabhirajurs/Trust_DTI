# TrustDTI Fusion V2 — generalisation and screening engineering plan

**Status:** Engineering design + first isolated evaluation utility. Not a claim of improved predictive performance.  
**Current model preserved:** fusion-v1-full-20261204T184537Z (seed 42). Do not overwrite its weights or calibration files.

## 1. Product objective

Build a research-grade system that supports three distinct tasks:

1. **Pair scoring:** Given a compound SMILES and a protein sequence, estimate activity and provide calibrated uncertainty plus an applicability-domain warning.
2. **Target-to-compound screening:** Given a protein, search a defined compound catalogue and rank candidate compounds for that target.
3. **Compound-to-target screening:** Given a compound, search a defined protein catalogue (initially the human reference proteome) and rank candidate targets.

The outputs must be ranked hypotheses, not claims of certain activity. A system cannot guarantee correct predictions for every unseen compound or protein. It must be allowed to return INSUFFICIENT_EVIDENCE / abstain when the query is outside its supported domain.

A target-only query cannot generate a meaningful list of compounds without a declared candidate-compound library. Similarly, compound-only screening requires a defined target catalogue. The UI must show which catalogue was searched, its version/date, and the fraction successfully scored.

## 2. Audit findings from the preserved Fusion V1.1 package

The package model card, embedding specification, and training source identify the following limitations:

- The compound encoder is frozen DeepChem/ChemBERTa-77M-MLM; the protein encoder is frozen facebook/esm2_t6_8M_UR50D.
- Each compound is mean-pooled to one 384-dimensional vector; each protein is mean-pooled to one 320-dimensional vector (1022-residue chunks with residue-weighted aggregation).
- The two vectors are concatenated into 704 features and passed through Linear(704,256) -> ReLU -> Dropout(0.2) -> Linear(256,2).
- This is a pair classifier over global representations. It does not explicitly compare compound atoms/tokens with protein residues, model a binding pocket, or simulate covalent chemistry.
- The encoders are frozen. The DTI objective only trains the small MLP head to use their existing representations.
- The full Network 1 cohort has 1,905,586 labelled pairs, 1,006,840 compounds and 2,312 proteins. The roughly 20,000-human-protein catalogue is therefore not covered by the current supervised interaction labels.
- The model has four independent split heads: random, drug-cold, target-cold and temporal. These are not an ensemble and must not be averaged as four votes.
- In the preserved training function, the early-stopping validation subset is created by random pair-level train_test_split for every head. For drug-cold and target-cold, this means model selection is performed on validation pairs that share training scaffolds / proteins. This is not aligned with the intended cold-start claim. A prior target-disjoint diagnostic in the package reached best validation AUC 0.8034, far below the in-distribution validation AUC (~0.9868), confirming the model-selection mismatch.
- Calibration is split-specific and fitted on the corresponding calibration partition. However, those calibration guarantees do not automatically extend to a pair where both the compound and protein are outside the entire Network 1 entity universe.
- The primary temporal head has only about 70% empirical Mondrian coverage in its temporal test set, not the nominal 90%. This is a known limitation, not a model bug to fix by changing quantiles after looking at test results.
- Protein encoders are loaded by model name without enforcing the recorded Hugging Face revision. This weakens reproducibility.
- Current label construction aggregates heterogeneous IC50, Ki, Kd and EC50-derived activity to a single binary label. Those endpoints are related but not interchangeable; endpoint and assay context need to be represented explicitly in V2.

The external GMPS example is a useful challenge case: both entities were absent from Network 1, all four heads predicted INACTIVE, while the cited BindingDB/patent record reports an IC50 of 6.20 nM. Preserve this as an external false-negative example. Do not tune V2 directly to this single pair or report it as a representative performance estimate.

## 3. Why simply adding more human protein sequences is insufficient

A protein language model can encode a sequence it has never seen in the supervised DTI table. A chemical language model can encode a new SMILES. That only gives the classifier numerical representations. It does not give the supervised head examples of how those novel entities participate in interactions.

UniProt sequence coverage expands the input catalogue; it does not create experimental interaction labels. To learn interactions across more targets, TrustDTI needs more measured compound-target assay records from additional data sources and a rigorous strategy for harmonising and deduplicating them.

Unmeasured pairs must not be relabelled as INACTIVE. They are unknown. Training can use positive-unlabelled or carefully controlled sampled-negative objectives, but the evaluation set must distinguish experimentally measured inactive pairs from untested pairs and report the negative construction explicitly.

## 4. Data layer V2

### 4.1 Sources

- Retain ChEMBL 37 as the existing, reproducible baseline.
- Add a versioned BindingDB snapshot as an additional source. BindingDB publishes measurement-level records, publication/curation dates, assay mappings, target sequences and source-partition downloads. Use a dated archive so a training run can be reproduced.
- Retain provenance per measurement: source, source record ID, publication/patent, assay ID, target accession, original endpoint, relation, value, unit, organism, construct/isoform, assay description and source release.
- Do not blindly merge BindingDB and ChEMBL. BindingDB includes source-partition subsets derived from ChEMBL; keep independent-source evidence distinguishable and deduplicate by compound parent identity + target + assay/publication evidence. Preserve original source rows rather than erasing provenance.
- Use UniProt's human reference proteome as a target catalogue, not as a source of positive or negative interaction labels. Track reviewed/unreviewed status, isoform and sequence version.

### 4.2 Harmonised measurement model

Keep raw measurements separate from pair-level aggregates. Create one measurement table and one pair-level training view.

Separate at least these tasks:

- Binding/affinity: Ki and Kd.
- Functional inhibition/effect: IC50 and EC50, with assay context retained.
- Optional endpoint-specific regression for pKi, pKd, pIC50 and pEC50.

Do not merge potency/AC50, single-point inhibition, kinetic rates and binding affinity as if they measured the same quantity. Keep censored values as bounds. Preserve GRAY, UNTESTED and conflicting evidence rather than forcing every pair into binary labels.

Train a multi-task objective where the assay endpoint (and, where available, assay format / organism / construct) is explicit. The user-facing pair score should state which task it represents. If no assay context is supplied, return endpoint-specific scores or a clearly named broad interaction-likelihood score rather than implying a universal binding probability.

### 4.3 Negative evidence

Use experimentally measured weak/inactive pairs as high-quality negatives where the assay has adequate concentration range and quality. Treat unmeasured pairs as unlabelled. If using sampled unlabelled pairs for contrastive or PU training, record the sampling protocol and do not use the same sampling process to claim external test accuracy.

## 5. Evaluation must precede architecture selection

Create a versioned evaluation matrix. Publish entity IDs and group assignments (subject to source terms), source cutoffs, cluster thresholds, class counts, and overlap checks.

1. Pair-random: new pairs among seen entity identities.
2. Scaffold-cold: new compound scaffolds against seen targets.
3. Protein-cold: new protein sequence clusters against seen compound scaffolds.
4. Temporal: later publications/measurements, with a strict cutoff and no future data in train/calibration.
5. **Double-cold:** test compounds are scaffold-disjoint AND test proteins are sequence-cluster-disjoint from both training and calibration.
6. **External prospective:** a frozen source snapshot or later evidence release with publication dates beyond the training data cutoff, adjudicated after model freeze.

For a strict double-cold split, assign compound scaffold groups independently to train/calibration/test and protein sequence clusters independently to train/calibration/test. Include a pair row in a partition only when both of its entities are assigned to the same partition. Cross-partition pairs are omitted from that benchmark. This produces independent entity sets for train, calibration and test. Report how many source rows are excluded by this strict intersection. If either calibration or test lacks enough positives/negatives, fail the benchmark rather than silently weakening it.

Protein clusters should be generated using sequence similarity, not only accession disjointness. Start with MMseqs2 (e.g. 30% identity and 80% coverage) and run sensitivity analyses at alternative thresholds. The exact sequence clustering configuration and mapping must be versioned.

### Metrics

Report AUROC and especially AUPRC; balanced accuracy; sensitivity/specificity; MCC; precision@k / recall@k / enrichment for screening; Brier score; log loss; ECE/reliability plots; conformal coverage by class and prediction-set size; OOD-risk vs coverage curves. Include bootstrap confidence intervals and at least five independent model seeds. Report results by novelty class, source, assay endpoint and nearest-neighbour similarity band.

Baselines must use the exact same splits: current V1 concatenation MLP, Morgan fingerprint + target features, a simple bilinear dual-encoder, and a published DTI baseline suitable for the available data. Do not select a model or threshold from the final test set.

## 6. Model V2 architecture

Build V2 alongside V1; retain the V1 checkpoints as an immutable baseline.

### Stage A — scalable dual-encoder retrieval

- Compound tower: chemically standardised molecular graph (RDKit atom/bond features and a chemical language-model representation.
- Protein tower: residue/token representation from a stronger, revision-pinned protein language model; preserve residue-level information and domain/chunk metadata rather than only one global mean.
- Project compound and protein representations into a shared retrieval space and train with a measured-positive / carefully selected negative or PU-aware contrastive objective.
- Use separate embeddings and ANN indexes for the defined compound and protein catalogues.
- Candidate generation is a retrieval/ranking operation over a named catalogue, not an assertion that all possible compounds or all 20,000 human proteins are covered.

### Stage B — pairwise reranker

- Rerank top candidates with a pairwise interaction module.
- Introduce token/residue cross-attention or a light interaction network that lets compound atom/token representations attend to protein residue representations and vice versa.
- Where reliable structures exist, add optional pocket/structure features as a separate evidence channel. Do not silently require a structure for every pair.
- Keep an explicit global-embedding branch so the V1 baseline can be compared ablation-by-ablation.
- Use task/endpoint-conditioned heads for binding and functional activity, plus optional affinity regression.

### Stage C — applicability domain and uncertainty

For each query, calculate and expose:
- nearest chemical neighbour similarity (e.g. Morgan fingerprint Tanimoto to the training compound set),
- nearest protein sequence identity / cluster similarity to the training target set,
- embedding-space distance to training/calibration support,
- source/endpoint support and sequence/structure validity.

Do not invent an OOD cutoff. Fit warning/abstention thresholds on validation data and select them by coverage-risk curves. If a query lies outside the validated support, return a score with an explicit OOD warning or abstain. Recalibrate on a held-out double-cold calibration set; V1 conformal quantiles must not be reused for this claim.

## 7. Screening workflows

### Protein -> candidate compounds

1. Validate and encode the input protein.
2. Search a named compound library (initially the locally indexed, standardised ChEMBL/BindingDB compounds).
3. Generate a manageable shortlist with the dual-encoder ANN index.
4. Rerank shortlisted pairs with the V2 pairwise interaction model.
5. Return top candidates with endpoint-specific probabilities/affinity estimates, prediction sets, OOD distances, nearest known analogues and provenance.

### Compound -> candidate proteins

1. Standardise and encode the compound.
2. Search a named protein catalogue (initially human UniProt reviewed reference proteome; optionally expand later).
3. Retrieve candidate targets with the protein ANN index.
4. Rerank shortlisted pairs with V2.
5. Return top targets, sequence/domain support, OOD distances and evidence provenance.

### Suggested API surface

- POST /api/v2/predict/pair: SMILES + sequence; returns endpoint-specific score, uncertainty, OOD audit and model/data versions.
- POST /api/v2/screen/target: protein sequence/accession + compound-library ID + top_k.
- POST /api/v2/screen/compound: SMILES + proteome/library ID + top_k.
- GET /api/v2/screen/jobs/{job_id}: progress/results for large screens.

Screen endpoints must report the library/proteome version, total candidates, successfully encoded candidates, excluded candidates and run provenance. Use batched inference and cached entity embeddings. Do not score the full Cartesian product of one million compounds by 20,000 proteins.

## 8. Implementation phases and gates

### Phase 0 — preserve and audit (no checkpoint changes)

- Freeze and checksum current V1 artefacts.
- Resolve the stale frontend/helper text that calls the full V1.1 scorer a row-capped Week 12 pilot, if still present in the repository. The actual full checkpoint result in the user's recent run identifies fusion-v1-full-20261204T184537Z.
- Confirm model and encoder revisions are pinned in the model manifest.
- Retain the GMPS external false-negative as a challenge case.

### Phase 1 — evaluation foundation (first build)

- Create protein sequence clusters with MMseqs2.
- Build strict double-cold partitions with disjoint scaffold and protein-cluster sets for train/calibration/test.
- Add leakage/coverage/label-count audits and tests.
- Fix early stopping: random head may use stratified pair validation; drug-cold must hold out scaffold groups; target-cold must hold out protein clusters; temporal must use an earlier-to-later validation window. Fit the scaler only on the actual optimisation subset, never on validation/calibration/test rows.
- Reproduce all existing V1 metrics, then evaluate V1 on the new double-cold split as a baseline.

**Gate:** no V2 architecture claim until the split passes all overlap audits and has adequate class counts; publish the excluded-row counts.

### Phase 2 — data expansion

- Import a dated BindingDB archive and relevant ChEMBL records with full provenance.
- Deduplicate independent and mirrored records while retaining source evidence.
- Expand the measured target set beyond the current 2,312 proteins where data support it.
- Rebuild endpoint-specific measurements, pair views and embedding caches.

**Gate:** report coverage changes, new unique compounds/targets, target-family distribution, assay endpoint distributions, and duplicate audit.

### Phase 3 — V2 model experiments

- Establish dual-encoder retrieval baseline.
- Add pairwise cross-attention reranker.
- Compare frozen vs partial fine-tuning and alternative encoder sizes under identical splits.
- Run ablations for chemical graph, sequence token features, endpoint conditioning and structures.
- Evaluate across all split regimes, at least five seeds, with confidence intervals.

**Gate:** V2 must beat V1 and simpler baselines on double-cold AUPRC / screening precision@k without unacceptable calibration or OOD coverage loss. If not, do not promote it.

### Phase 4 — calibration and safe screening

- Fit independent calibrators on a disjoint double-cold calibration set.
- Add applicability-domain risk and abstention thresholds selected on validation only.
- Evaluate reliability by novelty bands, endpoint, source and protein family.

**Gate:** only report calibrated probabilities for regimes in which empirical calibration is demonstrated. Otherwise show ranking scores and uncertainty/abstention, not probability claims.

### Phase 5 — app integration

- Add pair prediction v2 and two screening endpoints.
- Build catalogue manifests / ANN indexes, caching and batched reranking.
- Add UI for top candidates, score type, uncertainty, OOD warnings, similar training examples and evidence links.
- Make source/model/library versions visible on every result.

## 9. Acceptance criteria

A V2 release is not accepted because it correctly predicts one known pair. It must meet all of these conditions:

- Double-cold split has zero scaffold overlap and zero target-sequence-cluster overlap across train, calibration and test.
- Calibration and test entities are absent from training; the model-selection validation groups are also disjoint for the relevant novelty regime.
- No unlabelled pair is silently treated as a verified inactive pair.
- All raw assay provenance and endpoint distinctions are retained.
- Performance beats V1 and non-neural baselines on held-out double-cold tests with uncertainty intervals, not only on random splits.
- Calibration, OOD coverage-risk and abstention performance are reported on matching novelty regimes.
- GMPS challenge pair remains reported as an error unless a new frozen model genuinely corrects it without test leakage.
- Target-to-compound and compound-to-target screening are evaluated with precision@k / enrichment on an independent set, not just pairwise AUROC.
- All model weights, embedding encoders, data snapshots, split manifests and candidate catalogues are versioned and checksummed.

## 10. Immediate implementation order

1. Generate the sequence-cluster map.
2. Build and validate the strict double-cold split (the first patch in this package).
3. Modify V1 training so early stopping matches each split and its scaler is fit only on optimisation rows.
4. Re-score all four V1 heads on the GMPS challenge pair and a broader external challenge panel; preserve results.
5. Establish V1 double-cold baseline and data sufficiency.
6. Expand measured data, then build and compare V2 retrieval + reranker.

This ordering avoids changing architecture before we know whether the dominant failure is data support, validation design, endpoint noise, representation quality, or lack of pairwise interaction modelling.
