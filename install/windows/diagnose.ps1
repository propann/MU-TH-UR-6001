#Requires -Version 5.1
<# Diagnostic complet : versions, GPU/VRAM, Ollama+modèles, identité, config (secrets masqués), logs récents, test TLS cloud. #>
[CmdletBinding()] param()
$ErrorActionPreference = 'Continue'
Import-Module (Join-Path $PSScriptRoot 'MotherNode.psm1') -Force
$p = Get-MotherPaths
$report = [ordered]@{
  time = (Get-Date).ToString('o'); host = $env:COMPUTERNAME; user = $env:USERNAME
  node = Get-NodeInfo; ollama = Get-OllamaInfo; gpus = Get-GpuInfo
  identity = Get-MotherIdentity
  config = (Get-MotherConfig | Select-Object * -ExcludeProperty enrollmentToken, sessionToken)
  workerRunning = (Test-Path (Join-Path $p.State 'worker.pid')) -and [bool](Get-Process -Id (Get-Content (Join-Path $p.State 'worker.pid')) -ErrorAction SilentlyContinue)
}
try { $report.cloudTlsOk = (Invoke-WebRequest -Uri ((Get-MotherConfig).cloudUrl + '/healthz') -UseBasicParsing -TimeoutSec 8).StatusCode -eq 200 }
catch { $report.cloudTlsOk = $false; $report.cloudError = $_.Exception.Message }
$report | ConvertTo-Json -Depth 5
Write-Host "--- 10 dernières lignes de log ---"
Get-ChildItem (Join-Path $p.Logs '*.log') -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1 | ForEach-Object { Get-Content $_.FullName -Tail 10 }
