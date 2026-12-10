# Integrating the split-aware early-stopping helper into V1 training

The tested helper is src/model/validation_strategy.py. The current V1 training script should be updated in a separate, reviewed commit rather than replacing the preserved seed-42 artifacts.

## Required call order

The critical change is to create optimisation/validation indices before fitting the scaler. Fit the scaler on optimisation rows only.

Example call pattern:

    from src.model.validation_strategy import make_validation_plan

    if split == "drugcold":
        plan = make_validation_plan(
            train_labels,
            mode="drugcold",
            groups=train_df["scaffold_group"].astype(str).to_numpy(),
            seed=args.seed,
        )
    elif split == "targetcold":
        plan = make_validation_plan(
            train_labels,
            mode="targetcold",
            groups=train_df["target_cluster"].astype(str).to_numpy(),
            seed=args.seed,
        )
    elif split == "temporal":
        plan = make_validation_plan(
            train_labels,
            mode="temporal",
            years=train_df["year"].to_numpy(),
            seed=args.seed,
        )
    else:
        plan = make_validation_plan(
            train_labels,
            mode="random",
            seed=args.seed,
        )

    # Fit scaler on optimisation indices only; never on validation rows.
    scaler = _fit_scaler_indexed(
        train_c[plan.train_indices],
        train_p[plan.train_indices],
        compound_vectors,
        protein_vectors,
    )

    # Refactor the training function to accept these exact indices.
    model, training = train_head_indexed(
        train_c,
        train_p,
        train_labels,
        compound_tensor,
        protein_tensor,
        scaler,
        args.seed,
        device=device,
        batch_size=args.train_batch_size,
        train_pos=plan.train_indices,
        val_pos=plan.validation_indices,
    )
    training["validation_plan"] = plan.metadata

## Data columns to retain in the training pair table

The current training loader should preserve scaffold_group and year from Network 1 when building sampled_pairs.parquet. It should also join the versioned protein-cluster map and preserve target_cluster. In the absence of a sequence cluster map, accession-only validation may be used as an interim identity-disjoint check, but the report must explicitly state that homolog leakage is not controlled.

## Temporal validation

The temporal helper holds out the latest year block(s) inside the declared pre-cutoff training partition and requires train years to be strictly earlier than validation years. It will fail closed if both classes cannot be represented in both partitions. Do not silently fall back to a random row split for the temporal head.

## Artifact discipline

- Preserve fusion-v1-full-20261204T184537Z and its SHA-256 hashes unchanged.
- Train corrected V1 heads into a new artifact directory/model ID.
- Record the validation strategy and group overlap counts in each split metrics JSON.
- Refit temperature and conformal calibration only on that split's calibration partition.
- Evaluate once on its untouched test partition.
