[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [ValidateScript({ Test-Path -LiteralPath $_ -PathType Leaf })]
    [string]$PackageZip
)

$ErrorActionPreference = "Stop"

$codeRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
$artifactRoot = $null

if ($env:TRUSTDTI_ARTIFACT_ROOT) {
    $artifactRoot = (Resolve-Path -LiteralPath $env:TRUSTDTI_ARTIFACT_ROOT).Path
}
elseif (Test-Path -LiteralPath (Join-Path $codeRoot "data\processed\network1_v1.parquet")) {
    $artifactRoot = $codeRoot
}
else {
    $parentRoot = Split-Path -Parent $codeRoot
    if (Test-Path -LiteralPath (Join-Path $parentRoot "data\processed\network1_v1.parquet")) {
        $artifactRoot = (Resolve-Path -LiteralPath $parentRoot).Path
    }
    else {
        # The API may use a configured external artifact root. When the data
        # file is unavailable to this script, preserve the explicit layout
        # convention used by start_api.ps1 (the code checkout's parent).
        $artifactRoot = $parentRoot
    }
}

$zipPath = (Resolve-Path -LiteralPath $PackageZip).Path
$tempRoot = Join-Path ([System.IO.Path]::GetTempPath()) ("trustdti-fusion-v1-full-" + [guid]::NewGuid().ToString("N"))
$stageRoot = $null
$backupPath = $null
$destination = Join-Path $artifactRoot "models\fusion_v1_full"
$modelsRoot = Split-Path -Parent $destination
$installed = $false

try {
    New-Item -ItemType Directory -Path $tempRoot -Force | Out-Null
    Write-Host "Extracting handover package..." -ForegroundColor Cyan
    Expand-Archive -LiteralPath $zipPath -DestinationPath $tempRoot -Force

    $checksumFiles = @(Get-ChildItem -LiteralPath $tempRoot -Filter "SHA256SUMS" -File -Recurse)
    if ($checksumFiles.Count -ne 1) {
        throw "Expected exactly one SHA256SUMS file in the package; found $($checksumFiles.Count)."
    }

    $packageRoot = Split-Path -Parent $checksumFiles[0].FullName
    $checksumLines = Get-Content -LiteralPath $checksumFiles[0].FullName
    $checked = 0

    Write-Host "Verifying package checksums..." -ForegroundColor Cyan
    foreach ($line in $checksumLines) {
        if ([string]::IsNullOrWhiteSpace($line)) { continue }
        if ($line -notmatch '^([0-9a-fA-F]{64})\s{2,}(.+)$') {
            throw "Invalid SHA256SUMS entry: $line"
        }

        $expected = $Matches[1].ToLowerInvariant()
        $relative = $Matches[2].Trim()
        $filePath = Join-Path $packageRoot ($relative -replace '/', '\')
        if (-not (Test-Path -LiteralPath $filePath -PathType Leaf)) {
            throw "Checksum file is missing: $relative"
        }

        $actual = (Get-FileHash -Algorithm SHA256 -LiteralPath $filePath).Hash.ToLowerInvariant()
        if ($actual -ne $expected) {
            throw "Checksum mismatch for $relative. Expected $expected; got $actual."
        }
        $checked++
    }

    if ($checked -lt 20) {
        throw "Only $checked package files were checksum-verified; refusing import."
    }
    Write-Host "[PASS] $checked package files match SHA-256." -ForegroundColor Green

    $sourceModel = Join-Path $packageRoot "primary\fusion_v1_full"
    $sourceSeedReport = Join-Path $packageRoot "reports\analysis\fusion_seed_variance.json"
    $manifestPath = Join-Path $sourceModel "manifest.json"

    if (-not (Test-Path -LiteralPath $manifestPath -PathType Leaf)) {
        throw "Primary model manifest not found: $manifestPath"
    }
    if (-not (Test-Path -LiteralPath $sourceSeedReport -PathType Leaf)) {
        throw "Full-model seed-variance report not found: $sourceSeedReport"
    }

    $manifest = Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
    if ($manifest.model_id -ne "fusion-v1-full-20261204T184537Z") {
        throw "Unexpected model ID in package: $($manifest.model_id)"
    }
    if ($manifest.artifact_version -ne "fusion-v1-full-1" -or [int]$manifest.input_dim -ne 704) {
        throw "Unexpected artifact version or input dimension in model manifest."
    }
    if ([int]$manifest.hidden_dim -ne 256 -or [double]$manifest.dropout -ne 0.2) {
        throw "Model architecture does not match the expected 704 -> 256 -> 2, dropout 0.2."
    }

    $splits = @("random", "drugcold", "targetcold", "temporal")
    $requiredNames = @("manifest.json", "seed_variance.json")
    foreach ($split in $splits) {
        $requiredNames += @(
            "fusion_head_$split.pt",
            "scaler_$split.joblib",
            "calibration_$split.json",
            "metrics_$split.json"
        )
    }

    foreach ($name in $requiredNames) {
        $source = if ($name -eq "seed_variance.json") { $sourceSeedReport } else { Join-Path $sourceModel $name }
        if (-not (Test-Path -LiteralPath $source -PathType Leaf)) {
            throw "Required V1.1 artifact is missing: $source"
        }
    }

    New-Item -ItemType Directory -Path $modelsRoot -Force | Out-Null
    $stageRoot = Join-Path $modelsRoot (".fusion_v1_full_staging_" + [guid]::NewGuid().ToString("N"))
    New-Item -ItemType Directory -Path $stageRoot -Force | Out-Null

    foreach ($item in Get-ChildItem -LiteralPath $sourceModel -Force) {
        Copy-Item -LiteralPath $item.FullName -Destination $stageRoot -Recurse -Force
    }
    Copy-Item -LiteralPath $sourceSeedReport -Destination (Join-Path $stageRoot "seed_variance.json") -Force

    foreach ($name in $requiredNames) {
        if (-not (Test-Path -LiteralPath (Join-Path $stageRoot $name) -PathType Leaf)) {
            throw "Staged model package is incomplete: $name"
        }
    }

    # Atomic directory swap: retain a backup if a previous model package exists.
    if (Test-Path -LiteralPath $destination) {
        $backupPath = Join-Path $modelsRoot ("fusion_v1_full_backup_" + (Get-Date -Format "yyyyMMdd_HHmmss"))
        Move-Item -LiteralPath $destination -Destination $backupPath
    }

    try {
        Move-Item -LiteralPath $stageRoot -Destination $destination
        $stageRoot = $null
        $installed = $true
    }
    catch {
        if ($backupPath -and (Test-Path -LiteralPath $backupPath) -and -not (Test-Path -LiteralPath $destination)) {
            Move-Item -LiteralPath $backupPath -Destination $destination
        }
        throw
    }

    Write-Host ""
    Write-Host "[PASS] Fusion V1.1 artifact package installed." -ForegroundColor Green
    Write-Host "Artifact root: $artifactRoot"
    Write-Host "Model directory: $destination"
    Write-Host "Model ID: $($manifest.model_id)"
    Write-Host "Primary seed: $($manifest.seed)"
    Write-Host "Splits: random, drugcold, targetcold, temporal"
    Write-Host "SHA-256 checked files: $checked"
    if ($backupPath) {
        Write-Host "Previous model backup: $backupPath" -ForegroundColor Yellow
    }
    Write-Host ""
    Write-Host "Next: restart FastAPI, then check http://127.0.0.1:8000/api/fusion/status?variant=full"
}
finally {
    if ($stageRoot -and (Test-Path -LiteralPath $stageRoot)) {
        Remove-Item -LiteralPath $stageRoot -Recurse -Force
    }
    if (Test-Path -LiteralPath $tempRoot) {
        Remove-Item -LiteralPath $tempRoot -Recurse -Force
    }
}
