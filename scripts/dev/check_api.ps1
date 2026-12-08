param(
    [string]$BaseUrl = "http://127.0.0.1:8000",
    [switch]$ScoreFirstCandidate
)

$ErrorActionPreference = "Stop"
$BaseUrl = $BaseUrl.TrimEnd("/")

function Invoke-ApiCheck {
    param([string]$Label, [string]$Path)
    try {
        $result = Invoke-RestMethod -Method Get -Uri "$BaseUrl$Path" -TimeoutSec 120
        Write-Host "[PASS] $Label" -ForegroundColor Green
        return $result.data
    }
    catch {
        Write-Host "[FAIL] $Label : $($_.Exception.Message)" -ForegroundColor Red
        throw
    }
}

Write-Host "TrustDTI API integration checks" -ForegroundColor Cyan
Write-Host "API: $BaseUrl`n"

$health = Invoke-ApiCheck "Health / artifact discovery" "/api/health"
Write-Host "  API status: $($health.status)"

$overview = Invoke-ApiCheck "Overview / Week 12 evidence" "/api/overview"
Write-Host "  Reporting period: $($overview.reporting_week) $($overview.reporting_date)"

$diseaseSearch = Invoke-ApiCheck "Disease Explorer / search" "/api/diseases?q=bilateral%20breast%20cancer&limit=5"
Write-Host "  Matches: $($diseaseSearch.total)"
if ($diseaseSearch.items.Count -gt 0) {
    $diseaseId = [uri]::EscapeDataString([string]$diseaseSearch.items[0].disease_id)
    $diseaseDetail = Invoke-ApiCheck "Disease Explorer / detail + Network 1 overlay" "/api/diseases/$diseaseId?proteins=2&compounds=2"
    Write-Host "  Selected disease: $($diseaseDetail.disease.name)"
}
else {
    Write-Warning "No matching disease was returned; the disease detail endpoint was not tested."
}

$candidates = Invoke-ApiCheck "Candidate Triage / candidate list" "/api/candidates"
Write-Host "  Candidates: $($candidates.total)"

$policy = Invoke-ApiCheck "Evidence Router / policy matrix" "/api/router/policy"
$simulation = Invoke-ApiCheck "Evidence Router / simulation" "/api/router/simulate?conformal_set=UNCERTAIN&anchor_tier=STRONG&budget=5"
Write-Host "  Example policy: $($simulation.policy)"

$modelEvidence = Invoke-ApiCheck "Model Evidence / Week 12 summary" "/api/models/evidence"
$baseline = Invoke-ApiCheck "Model Evidence / target-cold baseline" "/api/models/baseline/targetcold"
$fusionStatus = Invoke-ApiCheck "Fusion V1 / checkpoint status" "/api/fusion/status"
$fusionMetrics = Invoke-ApiCheck "Fusion V1 / target-cold metrics" "/api/fusion/metrics/targetcold"
Write-Host "  Fusion checkpoint available: $($fusionStatus.available)"

if ($ScoreFirstCandidate) {
    $firstCandidate = $candidates.items | Select-Object -First 1
    if (-not $firstCandidate) {
        throw "No candidate is available to score. Check data/processed/week10_candidates.csv."
    }
    $body = @{
        split = "targetcold"
        variant = "reproduction"
        candidate_id = [string]$firstCandidate.candidate_id
    } | ConvertTo-Json

    try {
        $score = Invoke-RestMethod -Method Post `
            -Uri "$BaseUrl/api/fusion/score-candidate" `
            -ContentType "application/json" `
            -Body $body `
            -TimeoutSec 600
        Write-Host "[PASS] Live Fusion V1 candidate prediction" -ForegroundColor Green
        Write-Host "  Candidate: $($firstCandidate.candidate_id)"
        Write-Host "  P(ACTIVE): $($score.data.p_active)"
        Write-Host "  Predicted label: $($score.data.predicted_label)"
        Write-Host "  Conformal set: $($score.data.conformal_set_text)"
        Write-Host "  Encoder device: $($score.data.device)"
    }
    catch {
        Write-Host "[FAIL] Live Fusion V1 candidate prediction: $($_.Exception.Message)" -ForegroundColor Red
        throw
    }
}
else {
    Write-Host "`nLive model inference was not run. Use -ScoreFirstCandidate for an actual SMILES + sequence prediction (first run may download the pinned encoders)." -ForegroundColor Yellow
}

Write-Host "`nAPI checks completed." -ForegroundColor Cyan
