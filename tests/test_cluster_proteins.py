import pandas as pd

from scripts.cluster_proteins_mmseqs import export_sequences_to_fasta, fasta_accessions


def test_export_parquet_sequences_to_fasta(tmp_path, monkeypatch):
    source = tmp_path / "proteins.parquet"
    target = tmp_path / "proteins.fasta"
    frame = pd.DataFrame(
        {
            "accession": ["P49915", "Q96P20", "P49915"],
            "sequence": ["MAAA BBB", "MCCC", "DUPLICATE"],
        }
    )
    monkeypatch.setattr(pd, "read_parquet", lambda *args, **kwargs: frame)
    export_sequences_to_fasta(source, target)
    assert fasta_accessions(target) == {"P49915", "Q96P20"}
    text = target.read_text(encoding="utf-8")
    assert ">P49915" in text
    assert "MAAABBB" in text


def test_parse_uniprot_pipe_style_fasta_headers(tmp_path):
    fasta = tmp_path / "targets.fasta"
    fasta.write_text(">sp|P49915|GUAA_HUMAN Homo sapiens\nMAAA\n>tr|Q96P20|NLRP3_HUMAN\nMCCC\n", encoding="utf-8")
    assert fasta_accessions(fasta) == {"P49915", "Q96P20"}
