#Requires -Version 5.1
<# État RÉEL : processus, identité, capacités, connexion cloud (heartbeat), dernière erreur. Aucun indicateur fictif. #>
[CmdletBinding()] param()
$ErrorActionPreference = 'Continue'
Import-Module (Join-Path $PSScriptRoot 'MotherNode.psm1') -Force
$p = Get-MotherPaths
$cfg = Get-MotherConfig; $id = Get-MotherIdentity
$pidFile = Join-Path $p.State 'worker.pid'
$running = (Test-Path $pidFile) -and (Get-Process -Id (Get-Content $pidFile) -ErrorAction SilentlyContinue)
[pscustomobject]@{
  installed = Test-Path (Join-Path $p.Bin 'mother-node.mjs')
  workerRunning = [bool]$running
  pid = if ($running) { Get-Content $pidFile } else { $null }
  identityId = $id.id; fingerprint = $id.fingerprint
  profile = $cfg.profile; cloudUrl = $cfg.cloudUrl
  capabilities = $cfg.capabilities; models = $cfg.models
  gpus = (Get-GpuInfo) | ForEach-Object { "$($_.name) $($_.vramMiB)Mo" }
  ollama = (Get-OllamaInfo).installed
  lastLog = (Get-ChildItem $p.Logs -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1).Name
}
try {
  $t = Invoke-MotherCloud -Path '/api/telemetry/status' -TimeoutSec 10
  Write-Host "Télémétrie cloud accessible: $($t.statuses.Count) statuts reçus."
} catch { Write-Host "Cloud injoignable: $($_.Exception.Message)" }
