[CmdletBinding()]
param(
    [string]$ApiBaseUrl = "http://127.0.0.1:8000"
)

$ErrorActionPreference = "Stop"
$ApiBaseUrl = $ApiBaseUrl.TrimEnd("/")

Write-Host ""
Write-Host "TrustDTI Fusion V1.1 full-scale artifact check" -ForegroundColor Cyan
Write-Host "API: $ApiBaseUrl"
Write-Host ""

$health = Invoke-RestMethod -Method Get -Uri "$ApiBaseUrl/api/health" -TimeoutSec 30
Write-Host "[PASS] TrustDTI API health: $($health.data.status)" -ForegroundColor Green

$statusResponse = Invoke-RestMethod -Method Get -Uri "$ApiBaseUrl/api/fusion/status?variant=full" -TimeoutSec 60
$status = $statusResponse.data

if (-not $status.available) {
    Write-Host "[FAIL] Fusion V1.1 is not available." -ForegroundColor Red
    if ($status.missing) {
        Write-Host "Missing artifacts:"
        $status.missing | ForEach-Object { Write-Host " - $_" }
    }
    throw "Import the full model package with scripts\dev\import_fusion_v1_full_package.ps1 and restart FastAPI."
}

if ($status.model_id -ne "fusion-v1-full-20261204T184537Z") {
    throw "Unexpected full Fusion model ID: $($status.model_id)"
}

Write-Host "[PASS] Full-scale checkpoint bundle available" -ForegroundColor Green
Write-Host "Model: $($status.model_id)"
Write-Host "Seed: $($status.seed)"
Write-Host "Architecture: $($status.architecture.input_dim) -> $($status.architecture.hidden_dim) -> 2"
Write-Host "Encoders: $($status.encoders.compound) + $($status.encoders.protein)"
Write-Host ""

$splits = @("random", "drugcold", "targetcold", "temporal")
$results = @()

foreach ($split in $splits) {
    $metricsUrl = "$ApiBaseUrl/api/fusion/metrics/$split" + "?variant=full"
    $response = Invoke-RestMethod -Method Get -Uri $metricsUrl -TimeoutSec 60
    $metrics = $response.data.metrics
    $test = $metrics.test_metrics
    $counts = $metrics.training
    $coverage = $metrics.conformal.mondrian.classwise_empirical.empirical_coverage_percent

    $results += [pscustomobject]@{
        Split = $split
        Train = $counts.train_rows
        Calibration = $counts.calibration_rows
        Test = $counts.test_rows
        ROC_AUC = [math]::Round([double]$test.roc_auc, 4)
        AveragePrecision = [math]::Round([double]$test.average_precision, 4)
        Accuracy = [math]::Round([double]$test.accuracy, 4)
        MondrianCoveragePct = [math]::Round([double]$coverage, 2)
    }
}

$results | Format-Table -AutoSize

$temporal = $results | Where-Object Split -eq "temporal"
if ($temporal -and $temporal.MondrianCoveragePct -lt 90) {
    Write-Warning "Temporal Mondrian coverage is $($temporal.MondrianCoveragePct)%, below the nominal 90% target. Do not present temporal sets as calibrated to 90%."
}

Write-Host ""
Write-Host "[PASS] All four full-scale split metric records loaded." -ForegroundColor Green
Write-Host "Next: open /models and /scoring, then run scripts\dev\demo_disease_workflow.ps1 for a live V1.1 disease -> prediction -> Europe PMC demonstration."
