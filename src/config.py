"""TrustDTI paths with an external local artifact-root option.

The app source may be checked out in a separate folder while the large local
Parquet and model files remain in the original Trust_DTI workspace. Set
TRUSTDTI_ARTIFACT_ROOT to that workspace before starting the API.
"""
from pathlib import Path
import os

ROOT = Path(__file__).resolve().parents[1]
ARTIFACT_ROOT = Path(os.getenv("TRUSTDTI_ARTIFACT_ROOT", str(ROOT))).expanduser().resolve()

DATA = ARTIFACT_ROOT / "data"
RAW = DATA / "raw"
INTERIM = DATA / "interim"
PROCESSED = DATA / "processed"
REPORTS = ARTIFACT_ROOT / "reports"
STAGE0 = REPORTS / "stage0"

CHEMBL_VERSION = "37"
CHEMBL_DB = RAW / f"chembl_{CHEMBL_VERSION}" / f"chembl_{CHEMBL_VERSION}_sqlite" / f"chembl_{CHEMBL_VERSION}.db"
BINDINGDB_RELEASE = "202609"
BINDINGDB_ZIP = RAW / f"BindingDB_All_{BINDINGDB_RELEASE}_tsv.zip"
TARGET_TYPE = "SINGLE PROTEIN"
ORGANISM = "Homo sapiens"
