from __future__ import annotations

"""Resolve literature-searchable drug names from the local ChEMBL 37 SQLite database.

Provenance: D-024. Initial implementation by Acchutha KS; ChEMBL 37 integration
and retrieval changes added in this repository.

Why this exists
---------------
`scripts/week10/build_candidate_set.py` resolves compound names through the PubChem
REST API and falls back to the literal string ``f"compound {inchikey}"`` when that
fails (line ~70). Both outcomes break literature retrieval:

* the fallback puts an InChIKey into a TITLE_ABS query, which can never match;
* a resolved PubChem *Title* is often a systematic IUPAC name for research
  compounds, which also never appears in a title or abstract.

The Week 11 diagnostic observed this directly: 12 of 12 probe queries returned zero
hits even though 8 of 9 PubChem titles had resolved.

The local ChEMBL database already holds what is needed:

* ``molecule_dictionary.pref_name``  - the preferred (usually INN) name
* ``molecule_dictionary.max_phase``  - 4 = approved, 1-3 = clinical, 0/NULL = research
* ``molecule_synonyms``              - trade names, INN, USAN, research codes

``docs/chembl_schema_notes.md`` already records ``max_phase = 4 => approved drug
(useful for the repurposing universe later)``. This module is that "later".

Integration
-----------
In ``scripts/week10/build_candidate_set.py``::

    from src.retrieval.chembl_drug_names import (
        load_drug_identity, attach_drug_identity, filter_literature_searchable,
    )

    # before the per-state sampling loop, so the sample is drawn from
    # compounds that could plausibly have literature at all:
    identity = load_drug_identity(CHEMBL_DB, merged["pik"].unique())
    merged = attach_drug_identity(merged, identity)
    merged = filter_literature_searchable(merged, min_max_phase=1)

    # ... existing groupby / sample / dedup ...

    # then replace the add_drug_names(selected) call with nothing - the names
    # are already attached. Keep the PubChem cache as a secondary source if you
    # want, but it must never produce "compound <inchikey>".

Then in ``src/retrieval/europe_pmc.py``, use ``search_terms`` (a list) rather than
``drug_name`` (a single string) and join the alternatives with OR::

    drug_clause = "(" + " OR ".join(f'"{t}"' for t in candidate["search_terms"]) + ")"

Caveat
------
``pik`` in Network 1 is a *parent* InChIKey produced by RDKit standardisation. ChEMBL
stores ``compound_structures.standard_inchi_key`` for the record as deposited, which
may be a salt form. This module matches on the full key first and then falls back to
the 14-character connectivity block, flagging which match was used so the fallback is
auditable rather than silent.

This module only reads the database. It never writes to it.
"""

import sqlite3
from pathlib import Path
from typing import Iterable, Sequence

import pandas as pd

# Synonym types that tend to appear in published titles and abstracts. Research
# codes (RESEARCH_CODE) are deliberately included: for pre-approval compounds the
# code is usually the only name the literature uses.
USEFUL_SYNONYM_TYPES = (
    "INN",
    "USAN",
    "BAN",
    "JAN",
    "TRADE_NAME",
    "RESEARCH_CODE",
    "FDA",
    "USP",
    "MERCK_INDEX",
)

# A term longer than this is almost certainly a systematic chemical name and will
# not appear verbatim in a title or abstract.
MAX_TERM_LENGTH = 40

# Characters that mark a systematic IUPAC-style name rather than a drug name.
SYSTEMATIC_MARKERS = ("[", "]", "{", "}", "(1", "(2", "(3", "(4", "(5")


def _connectivity_block(inchikey: str) -> str:
    """First InChIKey block: identical across salts and stereoisomers."""
    return str(inchikey).split("-")[0]


def looks_like_a_drug_name(term: str) -> bool:
    """Reject systematic chemical names, keep names a paper would actually print."""
    if not term:
        return False
    text = str(term).strip()
    if not text or len(text) > MAX_TERM_LENGTH:
        return False
    if any(marker in text for marker in SYSTEMATIC_MARKERS):
        return False
    # Systematic names are comma- and hyphen-heavy: "2-amino-4,6-dimethyl-..."
    if text.count(",") >= 2 or text.count("-") >= 4:
        return False
    # Require at least three consecutive letters somewhere.
    letters = 0
    for char in text:
        letters = letters + 1 if char.isalpha() else 0
        if letters >= 3:
            return True
    return False


def load_drug_identity(
    chembl_db: str | Path,
    inchikeys: Iterable[str],
    synonym_types: Sequence[str] = USEFUL_SYNONYM_TYPES,
) -> pd.DataFrame:
    """Look up ChEMBL identity for a set of parent InChIKeys.

    Returns one row per input key with columns:
        pik, chembl_id, pref_name, max_phase, synonyms (list[str]),
        search_terms (list[str]), name_match (EXACT | CONNECTIVITY | NONE)

    Keys with no ChEMBL match still appear, with empty names and name_match NONE,
    so nothing is dropped without being visible.
    """
    db_path = Path(chembl_db)
    if not db_path.exists():
        raise FileNotFoundError(
            f"ChEMBL SQLite not found at {db_path}. Point this at the extracted "
            "chembl_37.db recorded in data/MANIFEST.md."
        )

    keys = [str(k) for k in dict.fromkeys(inchikeys)]  # de-duplicate, keep order
    if not keys:
        return pd.DataFrame(
            columns=[
                "pik", "chembl_id", "pref_name", "max_phase",
                "synonyms", "search_terms", "name_match",
            ]
        )

    blocks = {_connectivity_block(k): k for k in keys}

    with sqlite3.connect(f"file:{db_path}?mode=ro", uri=True) as conn:
        conn.execute("CREATE TEMP TABLE wanted (pik TEXT PRIMARY KEY, block TEXT)")
        conn.executemany(
            "INSERT OR IGNORE INTO wanted (pik, block) VALUES (?, ?)",
            [(k, _connectivity_block(k)) for k in keys],
        )

        exact = pd.read_sql_query(
            """
            SELECT w.pik                      AS pik,
                   md.molregno                AS molregno,
                   md.chembl_id               AS chembl_id,
                   md.pref_name               AS pref_name,
                   md.max_phase               AS max_phase
            FROM wanted w
            JOIN compound_structures cs ON cs.standard_inchi_key = w.pik
            JOIN molecule_dictionary md ON md.molregno = cs.molregno
            """,
            conn,
        )
        exact["name_match"] = "EXACT"

        matched = set(exact["pik"].astype(str))
        remaining_blocks = [b for b, k in blocks.items() if k not in matched]

        fallback = pd.DataFrame(columns=exact.columns)
        if remaining_blocks:
            conn.execute("CREATE TEMP TABLE wanted_blocks (block TEXT PRIMARY KEY)")
            conn.executemany(
                "INSERT OR IGNORE INTO wanted_blocks (block) VALUES (?)",
                [(b,) for b in remaining_blocks],
            )
            fallback = pd.read_sql_query(
                """
                SELECT substr(cs.standard_inchi_key, 1, 14) AS block,
                       md.molregno                          AS molregno,
                       md.chembl_id                         AS chembl_id,
                       md.pref_name                         AS pref_name,
                       md.max_phase                         AS max_phase
                FROM wanted_blocks wb
                JOIN compound_structures cs
                  ON substr(cs.standard_inchi_key, 1, 14) = wb.block
                JOIN molecule_dictionary md ON md.molregno = cs.molregno
                GROUP BY block
                """,
                conn,
            )
            if not fallback.empty:
                fallback["pik"] = fallback["block"].map(blocks)
                fallback = fallback.drop(columns=["block"])
                fallback["name_match"] = "CONNECTIVITY"

        identity = pd.concat([exact, fallback], ignore_index=True)

        synonyms = pd.DataFrame(columns=["molregno", "synonyms", "syn_type"])
        if not identity.empty:
            placeholders = ",".join("?" for _ in identity["molregno"])
            synonyms = pd.read_sql_query(
                f"""
                SELECT molregno, synonyms, syn_type
                FROM molecule_synonyms
                WHERE molregno IN ({placeholders})
                """,
                conn,
                params=[int(m) for m in identity["molregno"]],
            )

    wanted_types = {t.upper() for t in synonym_types}
    by_molregno: dict[int, list[str]] = {}
    for row in synonyms.itertuples(index=False):
        if str(row.syn_type or "").upper() not in wanted_types:
            continue
        by_molregno.setdefault(int(row.molregno), []).append(str(row.synonyms))

    records = []
    seen = set()
    for row in identity.itertuples(index=False):
        pik = str(row.pik)
        if pik in seen:
            continue
        seen.add(pik)
        syns = by_molregno.get(int(row.molregno), [])
        terms, lowered = [], set()
        for candidate in [row.pref_name, *syns]:
            if not candidate:
                continue
            text = str(candidate).strip()
            if text.lower() in lowered or not looks_like_a_drug_name(text):
                continue
            lowered.add(text.lower())
            terms.append(text)
        records.append(
            {
                "pik": pik,
                "chembl_id": row.chembl_id,
                "pref_name": row.pref_name or "",
                "max_phase": row.max_phase,
                "synonyms": syns,
                "search_terms": terms,
                "name_match": row.name_match,
            }
        )

    for key in keys:
        if key not in seen:
            records.append(
                {
                    "pik": key,
                    "chembl_id": "",
                    "pref_name": "",
                    "max_phase": None,
                    "synonyms": [],
                    "search_terms": [],
                    "name_match": "NONE",
                }
            )

    return pd.DataFrame.from_records(records)


def attach_drug_identity(frame: pd.DataFrame, identity: pd.DataFrame) -> pd.DataFrame:
    """Left-join identity onto a candidate frame keyed by ``pik``."""
    if "pik" not in frame.columns:
        raise ValueError("Candidate frame must contain a 'pik' column.")
    merged = frame.merge(identity, on="pik", how="left", validate="many_to_one")
    merged["search_terms"] = merged["search_terms"].apply(
        lambda value: value if isinstance(value, list) else []
    )
    # drug_name stays for backward compatibility, but is never an InChIKey now.
    merged["drug_name"] = merged["search_terms"].apply(
        lambda terms: terms[0] if terms else ""
    )
    merged["drug_name_source"] = merged["name_match"].fillna("NONE").map(
        {"EXACT": "CHEMBL_EXACT", "CONNECTIVITY": "CHEMBL_CONNECTIVITY"}
    ).fillna("UNRESOLVED")
    return merged


def filter_literature_searchable(
    frame: pd.DataFrame,
    min_max_phase: int = 1,
    require_name: bool = True,
) -> pd.DataFrame:
    """Keep only candidates that could plausibly have literature.

    ``min_max_phase=1`` keeps compounds that reached at least clinical testing.
    ``min_max_phase=4`` restricts to approved drugs, which is the most conservative
    choice and the one most likely to produce MECHANISTIC and COUNTER hits.

    Set ``min_max_phase=0`` to disable the phase filter and rely on names alone.
    """
    keep = pd.Series(True, index=frame.index)
    if min_max_phase > 0:
        phase = pd.to_numeric(frame.get("max_phase"), errors="coerce")
        keep &= phase.fillna(-1) >= min_max_phase
    if require_name:
        keep &= frame["search_terms"].apply(lambda terms: bool(terms))
    filtered = frame[keep].copy()
    if filtered.empty:
        raise SystemExit(
            "No candidates survived the literature-searchable filter. "
            "Lower min_max_phase, or check that the ChEMBL path is correct."
        )
    return filtered


def summarise(frame: pd.DataFrame) -> dict:
    """Audit counts to write next to the candidate set."""
    phase = pd.to_numeric(frame.get("max_phase"), errors="coerce")
    return {
        "candidates": int(len(frame)),
        "with_search_terms": int(frame["search_terms"].apply(bool).sum()),
        "approved_max_phase_4": int((phase == 4).sum()),
        "clinical_max_phase_1_to_3": int(phase.between(1, 3).sum()),
        "name_match_exact": int((frame.get("name_match") == "EXACT").sum()),
        "name_match_connectivity": int((frame.get("name_match") == "CONNECTIVITY").sum()),
        "name_match_none": int((frame.get("name_match") == "NONE").sum()),
        "mean_terms_per_candidate": float(
            frame["search_terms"].apply(len).mean() if len(frame) else 0.0
        ),
    }
