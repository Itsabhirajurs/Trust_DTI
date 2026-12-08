from __future__ import annotations

"""Read-only data access shared by the local TrustDTI API and dashboard.

The app reads existing processed tables. It does not regenerate retrieval or
annotation artifacts, and it never reads or writes blinded annotation sheets.
"""

import json
from pathlib import Path

import pandas as pd
from pyarrow import parquet as pq

from src import config
from src.retrieval.chembl_drug_names import (
    USEFUL_SYNONYM_TYPES,
    load_drug_identity,
)

DISPLAY_SYNONYM_TYPES = (*USEFUL_SYNONYM_TYPES, "PND")

NETWORK1 = config.PROCESSED / "network1_v1.parquet"
NETWORK2 = config.PROCESSED / "network2_overall_direct.parquet"
NETWORK2_VALIDATION_AUDIT = (
    config.ARTIFACT_ROOT / "outputs" / "week10" / "network2_validation_audit.json"
)
NETWORK2_TARGET_AUDIT = (
    config.ARTIFACT_ROOT
    / "outputs"
    / "week09_network2"
    / "opentargets_target_validation_audit.json"
)
DISEASE_METADATA = (
    config.DATA
    / "external"
    / "opentargets"
    / "26.09"
    / "disease"
    / "00000000.parquet"
)
CANDIDATES = config.PROCESSED / "week10_candidates.csv"
COMPOUNDS = config.INTERIM / "compounds_standardized.parquet"
SEQUENCES = config.INTERIM / "uniprot_human_sequences.parquet"
BASELINE_DIR = config.REPORTS / "model_baseline"
WEEK12_EVIDENCE = config.REPORTS / "week12" / "WEEK12_EXECUTION_EVIDENCE.json"
FUSION_MANIFEST = config.ARTIFACT_ROOT / "models" / "fusion_v1" / "artifact_manifest.json"


DISEASE_COLUMNS = [
    "diseaseId",
    "disease_name",
    "disease_code",
    "disease_description",
    "disease_therapeutic_areas",
]
ASSOCIATION_COLUMNS = [
    "diseaseId",
    "disease_name",
    "uniprot_accession",
    "approved_gene_symbol",
    "targetId",
    "target_biotype",
    "associationScore",
    "evidenceCount",
    "currentNovelty",
]
MEASURED_COLUMNS = [
    "pik",
    "accession",
    "label",
    "median_p",
    "n_exact",
    "iqr",
    "has_cens",
    "provenance",
]


def parquet_rows(path: Path) -> int | None:
    """Return row count from Parquet metadata without reading the table."""
    if not path.exists():
        return None
    return int(pq.ParquetFile(path).metadata.num_rows)


def load_disease_index() -> pd.DataFrame:
    """One row per disease, derived from the overall direct-association table."""
    if not NETWORK2.exists():
        return pd.DataFrame(columns=DISEASE_COLUMNS)
    frame = pd.read_parquet(NETWORK2, columns=DISEASE_COLUMNS)
    frame = frame.drop_duplicates("diseaseId").copy()
    for column in ("disease_name", "disease_code", "disease_description"):
        frame[column] = frame[column].fillna("").astype(str)
    frame = frame.sort_values("disease_name", kind="mergesort").reset_index(drop=True)
    return frame


def search_diseases(index: pd.DataFrame, query: str, limit: int = 50) -> pd.DataFrame:
    """Case-insensitive search over disease name, identifier, and code."""
    if index.empty:
        return index
    text = str(query or "").strip()
    if not text:
        return index.head(limit)
    mask = (
        index["disease_name"].str.contains(text, case=False, regex=False)
        | index["diseaseId"].str.contains(text, case=False, regex=False)
        | index["disease_code"].str.contains(text, case=False, regex=False)
    )
    return index.loc[mask].head(limit)


def load_disease_associations(disease_id: str) -> pd.DataFrame:
    """Curated protein-disease associations for one disease."""
    if not NETWORK2.exists():
        return pd.DataFrame(columns=ASSOCIATION_COLUMNS)
    frame = pd.read_parquet(
        NETWORK2,
        columns=ASSOCIATION_COLUMNS,
        filters=[("diseaseId", "==", disease_id)],
    )
    frame["associationScore"] = pd.to_numeric(
        frame["associationScore"], errors="coerce"
    )
    frame["evidenceCount"] = pd.to_numeric(frame["evidenceCount"], errors="coerce")
    frame["currentNovelty"] = pd.to_numeric(
        frame["currentNovelty"], errors="coerce"
    )
    return frame.sort_values(
        ["associationScore", "evidenceCount"],
        ascending=[False, False],
        kind="mergesort",
    ).reset_index(drop=True)


def derive_network2_coverage(
    validation: dict, target_validation: dict
) -> dict | None:
    """Derive display-ready global Network 2 coverage from audit records."""
    try:
        checks = validation.get("checks") or {}
        bridge = validation["bridge"]
        overall = validation["overall_direct"]
        statuses = target_validation["target_validation_status_distribution"]

        input_proteins = int(target_validation["input_uniprot_accessions"])
        mapped_proteins = int(bridge["unique_uniprot_accessions"])
        one_to_one = int(statuses["ONE_TO_ONE_TARGET_XREF_CONFIRMED"])
        one_to_many_total = int(
            statuses["ONE_TO_MANY_REVIEW_REQUIRED_XREF_AVAILABLE"]
        )
        no_ensembl = int(statuses["NO_ENSEMBL_MAPPING"])
        no_target = int(statuses["NO_OPENTARGETS_TARGET"])

        one_to_many_resolved = mapped_proteins - one_to_one
        review_proteins = input_proteins - mapped_proteins
        one_to_many_unresolved = one_to_many_total - one_to_many_resolved

        if not validation.get("all_critical_checks_passed"):
            return None
        if validation.get("warnings"):
            return None
        if not checks or not all(bool(value) for value in checks.values()):
            return None
        if int(bridge["rows"]) != mapped_proteins:
            return None
        if one_to_one + one_to_many_resolved != mapped_proteins:
            return None
        if review_proteins != no_ensembl + no_target + one_to_many_unresolved:
            return None
        if min(
            input_proteins,
            mapped_proteins,
            review_proteins,
            one_to_one,
            one_to_many_total,
            one_to_many_resolved,
            one_to_many_unresolved,
            no_ensembl,
            no_target,
        ) < 0:
            return None

        release = validation.get("release") or target_validation.get("release") or ""
        return {
            "release": str(release),
            "input_proteins": input_proteins,
            "mapped_proteins": mapped_proteins,
            "review_proteins": review_proteins,
            "one_to_one_proteins": one_to_one,
            "one_to_many_total": one_to_many_total,
            "one_to_many_resolved": one_to_many_resolved,
            "one_to_many_unresolved": one_to_many_unresolved,
            "no_ensembl_mapping": no_ensembl,
            "no_open_targets_target": no_target,
            "diseases": int(overall["unique_disease_ids"]),
            "target_disease_pairs": int(overall["unique_target_disease_pairs"]),
        }
    except (KeyError, TypeError, ValueError):
        return None


def load_network2_coverage() -> dict | None:
    """Read the Network 2 audits without inventing fallback values."""
    if not (NETWORK2_VALIDATION_AUDIT.exists() and NETWORK2_TARGET_AUDIT.exists()):
        return None
    try:
        validation = json.loads(
            NETWORK2_VALIDATION_AUDIT.read_text(encoding="utf-8")
        )
        target_validation = json.loads(
            NETWORK2_TARGET_AUDIT.read_text(encoding="utf-8")
        )
    except (OSError, ValueError):
        return None
    return derive_network2_coverage(validation, target_validation)


def load_measured_edges(accessions: list[str]) -> pd.DataFrame:
    """Measured compound-protein edges for a set of UniProt accessions."""
    accessions = [str(a) for a in accessions if a]
    if not accessions or not NETWORK1.exists():
        return pd.DataFrame(columns=MEASURED_COLUMNS)
    return pd.read_parquet(
        NETWORK1,
        columns=MEASURED_COLUMNS,
        filters=[("accession", "in", accessions)],
    )


def aggregate_compounds(edges: pd.DataFrame) -> pd.DataFrame:
    """Collapse measured edges to one row per protein-compound pair."""
    columns = [
        "accession",
        "pik",
        "n_measurements",
        "n_active",
        "active_fraction",
        "median_p",
        "n_exact",
    ]
    if edges.empty:
        return pd.DataFrame(columns=columns)
    working = edges.copy()
    working["is_active"] = working["label"].astype(str).str.upper().eq("ACTIVE")
    grouped = (
        working.groupby(["accession", "pik"], as_index=False)
        .agg(
            n_measurements=("label", "size"),
            n_active=("is_active", "sum"),
            median_p=("median_p", "median"),
            n_exact=("n_exact", "sum"),
        )
        .reset_index(drop=True)
    )
    grouped["active_fraction"] = grouped["n_active"] / grouped["n_measurements"]
    grouped = grouped.sort_values(
        ["accession", "active_fraction", "n_measurements", "n_exact"],
        ascending=[True, False, False, False],
        kind="mergesort",
    )
    return grouped[columns]


def attach_compound_names(
    frame: pd.DataFrame, max_compounds: int = 500
) -> pd.DataFrame:
    """Add a readable ChEMBL name to each compound.

    Preference order: preferred name, useful synonym, ChEMBL identifier, then a
    stable anonymous label containing only the connectivity block. The full
    InChIKey stays in the ``pik`` column for detail views and citations.
    """
    if frame.empty:
        return frame.assign(
            compound_name=[],
            compound_chembl_id=[],
            search_terms=[],
            display_name=[],
        )
    working = frame.copy()
    piks = (
        working["pik"]
        .astype(str)
        .drop_duplicates()
        .head(max_compounds)
        .tolist()
    )
    identity_by_pik: dict[str, tuple[str, str, list[str]]] = {}
    try:
        identity = load_drug_identity(
            config.CHEMBL_DB,
            piks,
            synonym_types=DISPLAY_SYNONYM_TYPES,
        )
        for row in identity.itertuples(index=False):
            terms = row.search_terms if isinstance(row.search_terms, list) else []
            name = next(
                (str(term).strip() for term in terms if str(term).strip()),
                "",
            )
            identity_by_pik[str(row.pik)] = (
                name,
                str(row.chembl_id or "").strip(),
                [str(term).strip() for term in terms if str(term).strip()],
            )
    except Exception:
        identity_by_pik = {}

    working["compound_name"] = working["pik"].map(
        lambda pik: identity_by_pik.get(str(pik), ("", "", []))[0]
    )
    working["compound_chembl_id"] = working["pik"].map(
        lambda pik: identity_by_pik.get(str(pik), ("", "", []))[1]
    )
    working["search_terms"] = working["pik"].map(
        lambda pik: identity_by_pik.get(str(pik), ("", "", []))[2]
    )
    working["display_name"] = working.apply(
        lambda row: (
            row["compound_name"]
            or row["compound_chembl_id"]
            or f"Compound {str(row['pik']).split('-')[0]}"
        ),
        axis=1,
    )
    return working


def load_candidates() -> pd.DataFrame:
    """Load the frozen label-blind candidate set and normalize export variants.

    The enriched Week 10 builder exports search_terms/ChEMBL metadata. Older
    compact exports omit those display-only fields and sometimes retain the
    original source column names. Normalize both without changing the source CSV.
    """
    if not CANDIDATES.exists():
        return pd.DataFrame()

    frame = pd.read_csv(
        CANDIDATES,
        dtype={
            "candidate_id": "string",
            "pik": "string",
            "uniprot_accession": "string",
        },
    )

    aliases = {
        "ensembl_gene_id": "target_id",
        "approved_gene_symbol": "gene_symbol",
        "diseaseId": "disease_id",
        "associationScore": "anchor_score",
        "evidence_count": "evidenceCount",
        "current_novelty": "currentNovelty",
    }
    for source, destination in aliases.items():
        if destination not in frame.columns and source in frame.columns:
            frame = frame.rename(columns={source: destination})

    required = {
        "candidate_id",
        "pik",
        "uniprot_accession",
        "p_active",
        "conformal_set",
        "conformal_state",
        "anchor_tier",
    }
    missing = sorted(required - set(frame.columns))
    if missing:
        raise ValueError(
            "Week 10 candidate CSV is missing required label-blind fields: "
            + ", ".join(missing)
        )

    # These fields improve display/search but are not required by the original
    # compact candidate export. Empty values are explicit; no synthetic identity
    # or prediction is created here.
    defaults = {
        "drug_name": "",
        "drug_name_source": "not_provided",
        "search_terms": "[]",
        "chembl_id": "",
        "max_phase": pd.NA,
        "name_match": "not_provided",
        "target_id": "",
        "gene_symbol": "",
        "target_biotype": "",
        "disease_id": "",
        "disease_name": "",
        "anchor_score": pd.NA,
        "evidenceCount": pd.NA,
        "currentNovelty": pd.NA,
    }
    for column, default in defaults.items():
        if column not in frame.columns:
            frame[column] = default

    frame["p_active"] = pd.to_numeric(frame["p_active"], errors="coerce")
    frame["anchor_score"] = pd.to_numeric(frame["anchor_score"], errors="coerce")
    frame["evidenceCount"] = pd.to_numeric(frame["evidenceCount"], errors="coerce")
    frame["currentNovelty"] = pd.to_numeric(frame["currentNovelty"], errors="coerce")
    frame["max_phase"] = pd.to_numeric(frame["max_phase"], errors="coerce")
    return frame


def load_compound_smiles(pik: str) -> str | None:
    """Return the standardized parent SMILES for an InChIKey when available."""
    if not COMPOUNDS.exists() or not pik:
        return None
    frame = pd.read_parquet(
        COMPOUNDS,
        columns=["parent_smiles"],
        filters=[("parent_inchikey", "==", str(pik))],
    )
    if frame.empty:
        return None
    value = frame.iloc[0]["parent_smiles"]
    return str(value) if isinstance(value, str) and value.strip() else None


def load_protein_sequence(accession: str) -> str | None:
    """Return the validated UniProt sequence for an accession when available."""
    if not SEQUENCES.exists() or not accession:
        return None
    frame = pd.read_parquet(
        SEQUENCES,
        columns=["sequence"],
        filters=[("accession", "==", str(accession))],
    )
    if frame.empty:
        return None
    value = frame.iloc[0]["sequence"]
    return str(value) if isinstance(value, str) and value.strip() else None


def load_baseline_metrics(split: str) -> dict:
    path = BASELINE_DIR / f"baseline_metrics_{split}_morgan_family.json"
    return json.loads(path.read_text(encoding="utf-8"))


def load_week12_evidence() -> dict:
    if not WEEK12_EVIDENCE.exists():
        return {}
    return json.loads(WEEK12_EVIDENCE.read_text(encoding="utf-8"))


def format_disease_label(row: pd.Series) -> str:
    name = row["disease_name"] or row["diseaseId"]
    return f"{name}  [{row['diseaseId']}]"


def local_file_table() -> pd.DataFrame:
    """Small status table for the overview page."""
    files = [
        ("Network 1 measured edges", NETWORK1),
        ("Network 2 overall direct", NETWORK2),
        ("Open Targets disease metadata", DISEASE_METADATA),
        ("Week 10 candidate set", CANDIDATES),
        ("Week 12 execution evidence", WEEK12_EVIDENCE),
        ("Fusion V1 reproduction manifest", FUSION_MANIFEST),
        ("ChEMBL 37 SQLite", config.CHEMBL_DB),
    ]
    rows = []
    for label, path in files:
        rows.append(
            {
                "artifact": label,
                "present": path.exists(),
                "rows": parquet_rows(path) if path.suffix == ".parquet" else None,
                "path": str(path.relative_to(config.ARTIFACT_ROOT)) if path.exists() else str(path),
            }
        )
    return pd.DataFrame(rows)
