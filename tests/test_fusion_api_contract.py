from __future__ import annotations
import pytest
pytest.importorskip("fastapi")
pytest.importorskip("httpx")
from fastapi.testclient import TestClient
from api.main import app
client = TestClient(app)

def test_full_dataset_model_is_explicitly_unavailable():
    response = client.get("/api/fusion/status", params={"variant": "full"})
    assert response.status_code == 200
    body = response.json()["data"]
    assert body["available"] is False
    assert body["variant"] == "full"

def test_health_returns_api_envelope():
    response = client.get("/api/health")
    assert response.status_code == 200
    assert "data" in response.json() and "meta" in response.json()
