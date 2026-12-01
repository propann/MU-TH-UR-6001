#Requires -Version 5.1
<# Arrêt propre du worker. #>
[CmdletBinding()] param()
$ErrorActionPreference = 'SilentlyContinue'
Import-Module (Join-Path $PSScriptRoot 'MotherNode.psm1') -Force
$p = Get-MotherPaths; $pidFile = Join-Path $p.State 'worker.pid'
if (Test-Path $pidFile) {
  $pid = Get-Content $pidFile
  Stop-Process -Id $pid -Force -ErrorAction SilentlyContinue
  Remove-Item $pidFile -Force
  Write-Host "Worker $pid arrêté."
} else { Write-Host "Aucun worker en cours." }
