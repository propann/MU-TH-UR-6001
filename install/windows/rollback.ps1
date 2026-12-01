#Requires -Version 5.1
<# Rollback vers la version sauvegardée (backup). #>
[CmdletBinding()] param()
$ErrorActionPreference = 'Stop'
Import-Module (Join-Path $PSScriptRoot 'MotherNode.psm1') -Force
$p = Get-MotherPaths
& (Join-Path $PSScriptRoot 'stop.ps1')
if (-not (Test-Path $p.Backup)) { Write-Host "Aucune sauvegarde disponible."; exit 1 }
Remove-Item $p.Bin -Recurse -Force
Copy-Item $p.Backup $p.Bin -Recurse -Force
Write-MotherLog "Rollback effectué depuis backup."
& (Join-Path $PSScriptRoot 'start.ps1')
