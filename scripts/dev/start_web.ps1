$ErrorActionPreference = "Stop"
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
Set-Location (Join-Path $repoRoot "frontend")
Write-Host "Starting TrustDTI frontend at http://localhost:3000" -ForegroundColor Green
npm.cmd run dev
