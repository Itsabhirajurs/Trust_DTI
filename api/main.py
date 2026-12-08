r"""FastAPI entrypoint for the local TrustDTI dashboard.

Provenance: D-031. This API surface is AI-assisted dashboard code; the
human-authored scientific modules it imports retain their D-024 headers.

Run from the repo root:

    .\.venv\Scripts\python.exe -m uvicorn api.main:app --host 127.0.0.1 --port 8000 --reload
"""

from __future__ import annotations

import logging
import os
import time
import uuid
from datetime import datetime, timezone
from typing import Annotated

from fastapi import APIRouter, Body, FastAPI, Path, Query, Request
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from api import API_VERSION, services, workflow
from api.schemas import (
    ApiErrorBody,
    ApiMeta,
    BaselineMetricsData,
    CandidateListData,
    DiseaseDetailData,
    DiseaseSearchData,
    Envelope,
    ErrorEnvelope,
    EvidenceAnnotationRequest,
    FusionMetricsData,
    FusionScoreCandidateRequest,
    FusionScoreData,
    FusionScoreRequest,
    FusionStatusData,
    HealthData,
    ModelEvidenceData,
    OverviewData,
    RouterPolicyData,
    RouterSimulationData,
)

LOGGER = logging.getLogger("trustdti.api")

DEFAULT_ORIGINS = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:3100",
    "http://127.0.0.1:3100",
]


def _origins() -> list[str]:
    raw = os.getenv("TRUSTDTI_WEB_ORIGINS", "").strip()
    if not raw:
        return DEFAULT_ORIGINS
    return [item.strip() for item in raw.split(",") if item.strip()]


def _request_id(request: Request) -> str | None:
    return getattr(request.state, "request_id", None)


def _meta(request: Request, source: str, release: str | None = None) -> ApiMeta:
    return ApiMeta(
        release=release or services.release_label(),
        generated_at=datetime.now(timezone.utc),
        source=source,
        request_id=_request_id(request),
    )


def _error(request: Request, status: int, body: ApiErrorBody) -> JSONResponse:
    envelope = ErrorEnvelope(error=body, meta=_meta(request, "request error"))
    return JSONResponse(status_code=status, content=envelope.model_dump(mode="json"))


def create_app() -> FastAPI:
    application = FastAPI(
        title="TrustDTI local API",
        version=API_VERSION,
        description=(
            "Local TrustDTI research API. It serves curated local artifacts, runs "
            "the preserved Week 12 Fusion V1 scorer, performs disease-aware Europe PMC "
            "retrieval, and stores human evidence annotations locally. It does not "
            "read sealed cases or blinded annotation sheets."
        ),
        docs_url="/docs",
        redoc_url="/redoc",
    )
    application.add_middleware(
        CORSMiddleware,
        allow_origins=_origins(),
        allow_credentials=False,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["*"],
    )

    @application.middleware("http")
    async def request_context(request: Request, call_next):
        request.state.request_id = request.headers.get("X-Request-ID") or uuid.uuid4().hex
        started = time.perf_counter()
        response = await call_next(request)
        response.headers["X-Request-ID"] = request.state.request_id
        response.headers["X-Process-Time-Ms"] = f"{1000 * (time.perf_counter() - started):.1f}"
        return response

    @application.exception_handler(StarletteHTTPException)
    async def http_error(request: Request, exc: StarletteHTTPException):
        detail = exc.detail
        if isinstance(detail, dict) and "code" in detail:
            body = ApiErrorBody(
                code=str(detail.get("code")),
                message=str(detail.get("message") or "Request failed."),
                details=detail.get("details"),
            )
        else:
            body = ApiErrorBody(code="http_error", message=str(detail))
        return _error(request, exc.status_code, body)

    @application.exception_handler(RequestValidationError)
    async def validation_error(request: Request, exc: RequestValidationError):
        body = ApiErrorBody(
            code="validation_error",
            message="Request validation failed.",
            details={"errors": jsonable_encoder(exc.errors())},
        )
        return _error(request, 422, body)

    @application.exception_handler(Exception)
    async def unexpected_error(request: Request, exc: Exception):
        LOGGER.exception("Unhandled API error", exc_info=exc)
        return _error(
            request,
            500,
            ApiErrorBody(
                code="internal_error",
                message="The local API could not complete this request.",
            ),
        )

    router = APIRouter(prefix="/api")

    @router.get("/health", response_model=Envelope[HealthData], tags=["system"])
    def health(request: Request):
        data = services.health()
        return Envelope(
            data=data,
            meta=_meta(request, "artifact presence and row counts", data.release),
        )

    @router.get("/overview", response_model=Envelope[OverviewData], tags=["overview"])
    def overview(request: Request):
        data = services.overview()
        return Envelope(
            data=data,
            meta=_meta(request, "reports/week12/WEEK12_EXECUTION_EVIDENCE.json"),
        )

    @router.get(
        "/diseases",
        response_model=Envelope[DiseaseSearchData],
        tags=["diseases"],
    )
    def list_diseases(
        request: Request,
        q: Annotated[str, Query(max_length=200)] = "",
        limit: Annotated[int, Query(ge=1, le=100)] = 20,
    ):
        data = services.search_diseases(q, limit)
        return Envelope(
            data=data,
            meta=_meta(request, "data/processed/network2_overall_direct.parquet"),
        )

    @router.get(
        "/diseases/{disease_id}",
        response_model=Envelope[DiseaseDetailData],
        tags=["diseases"],
    )
    def disease_detail(
        request: Request,
        disease_id: Annotated[str, Path(min_length=1, max_length=64)],
        proteins: Annotated[int, Query(ge=1, le=24)] = 6,
        compounds: Annotated[int, Query(ge=1, le=12)] = 3,
        association_limit: Annotated[int, Query(ge=1, le=500)] = 100,
    ):
        data = services.disease_detail(
            disease_id,
            proteins=proteins,
            compounds=compounds,
            association_limit=association_limit,
        )
        return Envelope(
            data=data,
            meta=_meta(
                request,
                "Open Targets overall-direct associations + Network 1 measured edges",
            ),
        )

    @router.get(
        "/candidates",
        response_model=Envelope[CandidateListData],
        tags=["candidates"],
    )
    def list_candidates(
        request: Request,
        state: Annotated[list[str] | None, Query()] = None,
        tier: Annotated[list[str] | None, Query()] = None,
    ):
        data = services.candidate_list(state, tier)
        return Envelope(
            data=data,
            meta=_meta(request, "data/processed/week10_candidates.csv"),
        )

    @router.get(
        "/diseases/{disease_id}/candidates",
        response_model=Envelope[dict],
        tags=["disease-candidates"],
    )
    def disease_candidates(
        request: Request,
        disease_id: Annotated[str, Path(min_length=1, max_length=64)],
        limit: Annotated[int, Query(ge=1, le=200)] = 100,
        offset: Annotated[int, Query(ge=0)] = 0,
    ):
        data = workflow.list_disease_candidates(disease_id, limit=limit, offset=offset)
        return Envelope(
            data=data,
            meta=_meta(request, "random-split held-out pair predictions + Open Targets disease associations"),
        )

    @router.post(
        "/diseases/{disease_id}/candidates/{candidate_id}/score",
        response_model=Envelope[dict],
        tags=["disease-candidates"],
    )
    def score_disease_candidate(
        request: Request,
        disease_id: Annotated[str, Path(min_length=1, max_length=64)],
        candidate_id: Annotated[str, Path(min_length=1, max_length=64)],
        variant: Annotated[str, Query(max_length=32)] = "full",
    ):
        data = workflow.score_disease_candidate(
            disease_id,
            candidate_id,
            split="random",
            variant=variant,
        )
        return Envelope(
            data=data,
            meta=_meta(request, f"{variant} Fusion checkpoint + local SMILES/UniProt sequence"),
        )

    @router.post(
        "/diseases/{disease_id}/candidates/{candidate_id}/evidence",
        response_model=Envelope[dict],
        tags=["evidence-retrieval"],
    )
    def retrieve_disease_candidate_evidence(
        request: Request,
        disease_id: Annotated[str, Path(min_length=1, max_length=64)],
        candidate_id: Annotated[str, Path(min_length=1, max_length=64)],
        budget: Annotated[int, Query(ge=0, le=5)] = 5,
        override_stop: Annotated[bool, Query()] = False,
        variant: Annotated[str, Query(max_length=32)] = "full",
    ):
        data = workflow.run_disease_candidate_retrieval(
            disease_id,
            candidate_id,
            budget=budget,
            override_stop=override_stop,
            variant=variant,
        )
        return Envelope(
            data=data,
            meta=_meta(request, f"live Europe PMC REST search + {variant} Fusion checkpoint + deterministic combined router"),
        )

    @router.get(
        "/evidence-runs/{run_id}",
        response_model=Envelope[dict],
        tags=["evidence-retrieval"],
    )
    def evidence_run(request: Request, run_id: Annotated[str, Path(min_length=32, max_length=32)]):
        data = workflow.get_evidence_run(run_id)
        return Envelope(data=data, meta=_meta(request, "local saved Europe PMC evidence run"))

    @router.post(
        "/evidence-runs/{run_id}/annotations",
        response_model=Envelope[dict],
        tags=["evidence-review"],
    )
    def annotate_evidence(
        request: Request,
        run_id: Annotated[str, Path(min_length=32, max_length=32)],
        payload: Annotated[EvidenceAnnotationRequest, Body()],
    ):
        data = workflow.annotate_evidence_record(
            run_id,
            payload.record_id,
            payload.direction_label,
            payload.reviewer_note,
        )
        return Envelope(data=data, meta=_meta(request, "human evidence annotation stored in local research workspace"))

    @router.get("/router/policy", response_model=Envelope[RouterPolicyData], tags=["router"])
    def router_policy(request: Request):
        data = services.router_policy()
        return Envelope(data=data, meta=_meta(request, "src/network/router.py"))

    @router.get("/router/simulate", response_model=Envelope[RouterSimulationData], tags=["router"])
    def router_simulate(
        request: Request,
        conformal_set: Annotated[str, Query(max_length=32)] = "INACTIVE|ACTIVE",
        anchor_tier: Annotated[str, Query(max_length=16)] = "STRONG",
        budget: Annotated[int, Query(ge=0, le=20)] = 5,
    ):
        data = services.router_simulate(conformal_set, anchor_tier, budget)
        return Envelope(data=data, meta=_meta(request, "src/network/router.py"))

    @router.get("/models/evidence", response_model=Envelope[ModelEvidenceData], tags=["models"])
    def model_evidence(request: Request):
        data = services.model_evidence()
        return Envelope(data=data, meta=_meta(request, "reports/week12/WEEK12_EXECUTION_EVIDENCE.json + reports/model_baseline"))

    @router.get("/models/baseline/{split}", response_model=Envelope[BaselineMetricsData], tags=["models"])
    def baseline_metrics(request: Request, split: Annotated[str, Path(min_length=1, max_length=32)]):
        data = services.baseline_metrics(split)
        return Envelope(data=data, meta=_meta(request, f"reports/model_baseline baseline metrics ({split})"))

    @router.get("/fusion/status", response_model=Envelope[FusionStatusData], tags=["fusion"])
    def fusion_status(
        request: Request,
        variant: Annotated[str, Query(max_length=32)] = "reproduction",
    ):
        data = services.fusion_status(variant=variant)
        source = (
            "models/fusion_v1_full manifest, four split heads, scalers and calibration"
            if data.get("variant") == "full"
            else "models/fusion_v1/artifact_manifest.json"
        )
        return Envelope(data=data, meta=_meta(request, source))

    @router.get("/fusion/metrics/{split}", response_model=Envelope[FusionMetricsData], tags=["fusion"])
    def fusion_metrics(
        request: Request,
        split: Annotated[str, Path(min_length=1, max_length=32)],
        variant: Annotated[str, Query(max_length=32)] = "reproduction",
    ):
        data = services.fusion_metrics(split, variant=variant)
        folder = "fusion_v1_full" if str(variant).strip().lower() == "full" else "fusion_v1_reproduction"
        return Envelope(data=data, meta=_meta(request, f"models/{'fusion_v1_full' if str(variant).strip().lower() == 'full' else 'fusion_v1'}/split metrics and calibration ({split})"))

    @router.post("/fusion/score", response_model=Envelope[FusionScoreData], tags=["fusion"])
    def fusion_score(request: Request, payload: Annotated[FusionScoreRequest, Body()]):
        data = services.fusion_score(
            payload.split, payload.smiles, payload.sequence, variant=payload.variant
        )
        folder = "fusion_v1_full" if payload.variant == "full" else "fusion_v1_reproduction"
        return Envelope(data=data, meta=_meta(request, f"local {payload.variant} Fusion scorer"))

    @router.post("/fusion/score-candidate", response_model=Envelope[FusionScoreData], tags=["fusion"])
    def fusion_score_candidate(request: Request, payload: Annotated[FusionScoreCandidateRequest, Body()]):
        data = services.fusion_score_candidate(
            payload.split, payload.candidate_id, variant=payload.variant
        )
        folder = "fusion_v1_full" if payload.variant == "full" else "fusion_v1_reproduction"
        return Envelope(data=data, meta=_meta(request, f"local {payload.variant} Fusion scorer + Week 10 candidate inputs"))

    application.include_router(router)

    @application.get("/", include_in_schema=False)
    def root():
        return {
            "service": "trustdti-api",
            "version": API_VERSION,
            "docs": "/docs",
            "health": "/api/health",
        }

    return application


app = create_app()
