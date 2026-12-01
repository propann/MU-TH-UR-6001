#Requires -Version 5.1
<# Désinstallation propre : arrêt worker, tâche planifiée, puis suppression %LOCALAPPDATA%\MotherNode. Les secrets DPAPI disparaissent avec. #>
[CmdletBinding()] param([switch]$KeepData)
$ErrorActionPreference = 'SilentlyContinue'
Import-Module (Join-Path $PSScriptRoot 'MotherNode.psm1') -Force
& (Join-Path $PSScriptRoot 'stop.ps1')
Unregister-ScheduledTask -TaskName 'MotherNode' -Confirm:$false -ErrorAction SilentlyContinue
if (-not $KeepData) { Remove-Item (Get-MotherPaths).Root -Recurse -Force }
Write-Host "Mother Node désinstallé (KeepData=$KeepData)."
