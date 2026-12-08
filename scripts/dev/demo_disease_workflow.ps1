[CmdletBinding()]
param(
    [string]$ApiBaseUrl = "http://127.0.0.1:8000",
    [string]$DiseaseId = "EFO_0022984",
    [ValidateRange(1, 200)]
    [int]$CandidateLimit = 20,
    [ValidateRange(0, 5)]
    [int]$DocumentBudget = 5,
    [switch]$OverrideStop
)

$ErrorActionPreference = "Stop"
$ApiBaseUrl = $ApiBaseUrl.TrimEnd("/")
$disease = [uri]::EscapeDataString($DiseaseId)

Write-Host ""
Write-Host "TrustDTI disease -> Fusion V1 -> Europe PMC demo" -ForegroundColor Cyan
Write-Host "API: $ApiBaseUrl"
Write-Host "Disease ID: $DiseaseId"
Write-Host ""

# Confirm the API is reachable before starting an actual scoring/retrieval run.
$health = Invoke-RestMethod -Method Get -Uri "$ApiBaseUrl/api/health" -TimeoutSec 30
if ($health.data.status -ne "ok") {
    throw "TrustDTI API is not healthy. Check the FastAPI terminal."
}
Write-Host "[PASS] API health" -ForegroundColor Green

# Load scoreable compound-human protein pairs for the selected disease.
$candidateResponse = Invoke-RestMethod -Method Get -Uri "$ApiBaseUrl/api/diseases/$disease/candidates?limit=$CandidateLimit&offset=0" -TimeoutSec 180
$pool = $candidateResponse.data

Write-Host ""
Write-Host "Disease: $($pool.disease.name)"
Write-Host "Eligible scoreable pairs: $($pool.total_pairs)"
Write-Host "Associated proteins: $($pool.total_proteins)"

if (-not $pool.items -or $pool.items.Count -eq 0) {
    Write-Warning "No scoreable pairs were found for this disease in the current random-split candidate source. This does not mean no biological interactions exist."
    exit 2
}

Write-Host ""
Write-Host "Available candidate pairs:" -ForegroundColor Cyan
for ($i = 0; $i -lt $pool.items.Count; $i++) {
    $item = $pool.items[$i]
    $drugName = [string]$item.drug_name
    if ([string]::IsNullOrWhiteSpace($drugName) -or $drugName.Trim().ToLowerInvariant() -in @("nan", "none", "null", "<na>")) {
        $drugName = if ($item.chembl_id) { [string]$item.chembl_id } else { "Compound " + ([string]$item.pik).Substring(0, [Math]::Min(14, ([string]$item.pik).Length)) }
    }
    $compoundKey = if ($item.chembl_id) { [string]$item.chembl_id } else { [string]$item.pik }
    Write-Host ("[{0}] {1} [{2}] -> {3} ({4}) | anchor {5} [{6}]" -f ($i + 1), $drugName, $compoundKey, $item.gene_symbol, $item.uniprot_accession, $item.anchor_score, $item.anchor_tier)
}

$selection = Read-Host "Choose a candidate number (1-$($pool.items.Count))"
$selectedNumber = 0
if (-not [int]::TryParse($selection, [ref]$selectedNumber)) {
    throw "Please enter a numeric candidate number."
}
if ($selectedNumber -lt 1 -or $selectedNumber -gt $pool.items.Count) {
    throw "Candidate number must be between 1 and $($pool.items.Count)."
}

$candidate = $pool.items[$selectedNumber - 1]
$candidateId = [uri]::EscapeDataString([string]$candidate.candidate_id)
Write-Host ""
$selectedDrug = [string]$candidate.drug_name
if ([string]::IsNullOrWhiteSpace($selectedDrug) -or $selectedDrug.Trim().ToLowerInvariant() -in @("nan", "none", "null", "<na>")) {
    $selectedDrug = if ($candidate.chembl_id) { [string]$candidate.chembl_id } else { "Compound " + ([string]$candidate.pik).Substring(0, [Math]::Min(14, ([string]$candidate.pik).Length)) }
}
Write-Host "Selected: $selectedDrug -> $($candidate.gene_symbol)" -ForegroundColor Cyan

# Run actual saved Week 12 Fusion V1 inference for this candidate.
$score = Invoke-RestMethod -Method Post -Uri "$ApiBaseUrl/api/diseases/$disease/candidates/$candidateId/score" -TimeoutSec 600
$result = $score.data

Write-Host ""
Write-Host "[PASS] Live Fusion V1 prediction" -ForegroundColor Green
Write-Host ("Model: {0}" -f $result.model_id)
Write-Host ("Split: {0}" -f $result.split)
Write-Host ("P(ACTIVE): {0:P2}" -f $result.p_active)
Write-Host ("Predicted label: {0}" -f $result.predicted_label)
Write-Host ("Conformal set: {0}" -f $result.conformal_set_text)

# Execute the combined deterministic route and make actual Europe PMC requests.
$overrideQuery = if ($OverrideStop) { "&override_stop=true" } else { "" }
if ($result.conformal_set_text -eq "INACTIVE" -and -not $OverrideStop) {
    Write-Warning "The automatic router policy is STOP for this confident INACTIVE result. Europe PMC will not be queried. Rerun with -OverrideStop to explicitly search counter-evidence and general context."
}
if ($result.conformal_set_text -eq "INACTIVE" -and $OverrideStop) {
    Write-Host "Manual STOP override requested: counter-evidence + general-context search only." -ForegroundColor Yellow
}
$evidence = Invoke-RestMethod -Method Post -Uri "$ApiBaseUrl/api/diseases/$disease/candidates/$candidateId/evidence?budget=$DocumentBudget$overrideQuery" -TimeoutSec 600
$run = $evidence.data

Write-Host ""
Write-Host "[PASS] Europe PMC retrieval workflow completed" -ForegroundColor Green
Write-Host ("Router policy: {0}" -f $run.routing.policy)
Write-Host ("Rationale: {0}" -f $run.routing.rationale)
Write-Host ("Queries executed: {0}" -f $run.budget.queries_run)
Write-Host ("Publications returned: {0}" -f $run.budget.documents_returned)
Write-Host ("Document cap: {0}" -f $run.budget.requested_cap)
Write-Host ("Run ID: {0}" -f $run.run_id)

Write-Host ""
Write-Host "Retrieved publications (all begin UNANNOTATED):" -ForegroundColor Cyan
if ($run.records.Count -eq 0) {
    Write-Warning "Europe PMC returned no matching publications for this candidate. This is not evidence that no literature exists."
}
else {
    foreach ($record in $run.records) {
        Write-Host ("- {0} ({1}) [{2}]" -f $record.title, $record.publication_year, $record.record_id)
        Write-Host ("  {0}" -f $record.source_url)
        Write-Host ("  Status: {0} | Intents: {1}" -f $record.annotation_status, ($record.retrieval_intents -join ", "))
    }
}

$routerUrl = "http://localhost:3000/router?run_id=$($run.run_id)"
Write-Host ""
Write-Host "Open the saved run for publication review and human annotations:" -ForegroundColor Cyan
Write-Host $routerUrl
Write-Host ""
Write-Host "Note: Fusion V1 remains the preserved row-capped Week 12 pilot checkpoint, not a full-dataset model." -ForegroundColor Yellow
