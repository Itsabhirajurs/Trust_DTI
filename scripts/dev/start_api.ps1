\
$ErrorActionPreference = "Stop"
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\.." )).Path

if ($env:TRUSTDTI_ARTIFACT_ROOT) {
    $artifactRoot = (Resolve-Path $env:TRUSTDTI_ARTIFACT_ROOT).Path
    if (-not (Test-Path (Join-Path $artifactRoot "data\processed\network1_v1.parquet"))) {
        throw "TRUSTDTI_ARTIFACT_ROOT does not contain data\processed\network1_v1.parquet: $artifactRoot"
    }
} else {
    $parentRoot = Split-Path -Parent $repoRoot
    $candidates = @(
        $parentRoot,
        (Join-Path $parentRoot "Trust_DTI"),
        $repoRoot
    ) | Select-Object -Unique

    $artifactRoot = $null
    foreach ($candidate in $candidates) {
        if (Test-Path (Join-Path $candidate "data\processed\network1_v1.parquet")) {
            $artifactRoot = (Resolve-Path $candidate).Path
            break
        }
    }
    if (-not $artifactRoot) {
        throw "Could not locate the original Trust_DTI data workspace. Set TRUSTDTI_ARTIFACT_ROOT explicitly."
    }
    $env:TRUSTDTI_ARTIFACT_ROOT = $artifactRoot
}

$python = Join-Path $artifactRoot ".venv\Scripts\python.exe"
if (-not (Test-Path $python)) {
    throw "Python environment not found: $python. Install API dependencies into the original Trust_DTI .venv."
}

Set-Location $repoRoot
Write-Host "TrustDTI code root: $repoRoot" -ForegroundColor Cyan
Write-Host "TrustDTI artifact root: $artifactRoot" -ForegroundColor Cyan
Write-Host "Starting FastAPI at http://127.0.0.1:8000" -ForegroundColor Green
& $python -m uvicorn api.main:app --host 127.0.0.1 --port 8000 --reload
