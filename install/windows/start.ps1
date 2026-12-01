#Requires -Version 5.1
<# Démarre Mother Node worker (headless) en arrière-plan utilisateur. Idempotent. #>
[CmdletBinding()] param([switch]$Run)
$ErrorActionPreference = 'Stop'
Import-Module (Join-Path $PSScriptRoot 'MotherNode.psm1') -Force
$p = Get-MotherPaths
$pidFile = Join-Path $p.State 'worker.pid'
if ((Test-Path $pidFile) -and (Get-Process -Id (Get-Content $pidFile) -ErrorAction SilentlyContinue)) {
  Write-Host "Worker déjà en cours (PID $(Get-Content $pidFile))."; exit 0
}
$nodeBin = Join-Path $p.Bin 'mother-node.mjs'
if (-not (Test-Path $nodeBin)) { Write-Host "Binaire absent — lancez d'abord .\install.ps1"; exit 1 }
if ($Run) {
  & node $nodeBin worker --headless
} else {
  $psi = New-Object System.Diagnostics.ProcessStartInfo
  $psi.FileName = 'node'; $psi.Arguments = "`"$nodeBin`" worker --headless"
  $psi.WorkingDirectory = $p.Root; $psi.UseShellExecute = $false; $psi.RedirectStandardOutput = $true; $psi.RedirectStandardError = $true
  $proc = [System.Diagnostics.Process]::Start($psi)
  $proc.Id | Set-Content $pidFile
  Write-Host "Worker démarré (PID $($proc.Id)). Logs: $($p.Logs)"
}
