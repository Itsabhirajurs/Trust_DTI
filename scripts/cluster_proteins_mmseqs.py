"""Create a protein homology cluster map with MMseqs2.

Input is a FASTA whose headers begin with UniProt accessions (for example
>sp|P49915|GUAA_HUMAN). Output is a TSV with accession and target_cluster.

Example:
  python scripts/cluster_proteins_mmseqs.py \
    --fasta data/interim/human_target_sequences.fasta \
    --output data/processed/protein_sequence_clusters.tsv \
    --min-seq-id 0.30 --coverage 0.80

MMseqs2 must be installed and available on PATH. The chosen identity and
coverage thresholds must be included in the evaluation report.
"""
from __future__ import annotations

import argparse
import shutil
import subprocess
from pathlib import Path

import pandas as pd


def fasta_accessions(path: Path) -> set[str]:
    ids: set[str] = set()
    with path.open(encoding="utf-8") as handle:
        for line in handle:
            if not line.startswith(">"):
                continue
            first = line[1:].strip().split()[0]
            parts = first.split("|")
            accession = parts[1] if len(parts) >= 3 and parts[0] in {"sp", "tr"} else first
            if accession:
                ids.add(accession)
    if not ids:
        raise ValueError(f"No FASTA identifiers found in {path}")
    return ids


def export_sequences_to_fasta(sequence_parquet: Path, fasta_output: Path) -> Path:
    """Export accession/sequence columns from the project's Parquet to FASTA."""
    frame = pd.read_parquet(sequence_parquet, columns=["accession", "sequence"])
    frame = frame.dropna(subset=["accession", "sequence"]).drop_duplicates("accession")
    if frame.empty:
        raise ValueError(f"No non-empty accession/sequence rows in {sequence_parquet}")
    fasta_output.parent.mkdir(parents=True, exist_ok=True)
    with fasta_output.open("w", encoding="utf-8", newline="\n") as handle:
        for row in frame.itertuples(index=False):
            accession = str(row.accession).strip()
            sequence = "".join(str(row.sequence).split()).upper()
            if not accession or not sequence:
                continue
            handle.write(f">{accession}\n")
            for start in range(0, len(sequence), 80):
                handle.write(sequence[start : start + 80] + "\n")
    return fasta_output


def build_cluster_map(
    fasta: Path,
    output: Path,
    min_seq_id: float = 0.30,
    coverage: float = 0.80,
) -> pd.DataFrame:
    if not shutil.which("mmseqs"):
        raise RuntimeError("MMseqs2 executable 'mmseqs' was not found on PATH.")
    if not 0 < min_seq_id <= 1:
        raise ValueError("min_seq_id must be in (0, 1].")
    if not 0 < coverage <= 1:
        raise ValueError("coverage must be in (0, 1].")

    expected = fasta_accessions(fasta)
    output.parent.mkdir(parents=True, exist_ok=True)
    prefix = output.with_suffix("")
    tmp = output.parent / (output.stem + "_mmseqs_tmp")
    command = [
        "mmseqs", "easy-cluster", str(fasta), str(prefix), str(tmp),
        "--min-seq-id", str(min_seq_id), "-c", str(coverage), "--cov-mode", "0",
    ]
    subprocess.run(command, check=True)
    cluster_file = Path(str(prefix) + "_cluster.tsv")
    if not cluster_file.exists():
        raise FileNotFoundError(f"MMseqs2 did not produce {cluster_file}")

    raw = pd.read_csv(cluster_file, sep="\t", header=None, names=["representative", "member"])

    def extract(value: str) -> str:
        first = str(value).split()[0]
        parts = first.split("|")
        return parts[1] if len(parts) >= 3 and parts[0] in {"sp", "tr"} else first

    raw["accession"] = raw["member"].map(extract)
    raw["representative_accession"] = raw["representative"].map(extract)
    raw["target_cluster"] = "MMSEQS_" + raw["representative_accession"].astype(str)
    result = raw[["accession", "target_cluster"]].drop_duplicates("accession")
    missing = sorted(expected - set(result["accession"]))
    unexpected = sorted(set(result["accession"]) - expected)
    if missing or unexpected:
        raise RuntimeError(
            f"FASTA/cluster mapping mismatch: missing={len(missing)} {missing[:8]}, "
            f"unexpected={len(unexpected)} {unexpected[:8]}"
        )
    result.to_csv(output, sep="\t", index=False)
    return result


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--fasta", type=Path)
    parser.add_argument("--sequence-parquet", type=Path, help="Parquet with accession and sequence columns")
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--min-seq-id", type=float, default=0.30)
    parser.add_argument("--coverage", type=float, default=0.80)
    args = parser.parse_args()
    if bool(args.fasta) == bool(args.sequence_parquet):
        parser.error("provide exactly one of --fasta or --sequence-parquet")
    fasta = args.fasta
    if args.sequence_parquet:
        fasta = args.output.with_suffix(".input.fasta")
        export_sequences_to_fasta(args.sequence_parquet, fasta)
    result = build_cluster_map(fasta, args.output, args.min_seq_id, args.coverage)
    print(f"Wrote {len(result):,} protein cluster assignments to {args.output}")
    print(f"Unique sequence clusters: {result['target_cluster'].nunique():,}")


if __name__ == "__main__":
    main()
