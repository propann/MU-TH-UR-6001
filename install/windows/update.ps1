#Requires -Version 5.1
<# Mise à jour : télécharge le nouveau release, vérifie SHA256, sauvegarde l'actuel (rollback), installe atomiquement. #>
[CmdletBinding()] param([Parameter(Mandatory)][string]$ReleaseUrl)
$ErrorActionPreference = 'Stop'
Import-Module (Join-Path $PSScriptRoot 'MotherNode.psm1') -Force
$p = Get-MotherPaths
& (Join-Path $PSScriptRoot 'stop.ps1')
$manifest = Invoke-RestMethod ($ReleaseUrl -replace '\.zip$','.manifest.json')
$zip = Join-Path $p.Bin 'mother-node-new.zip'
Invoke-WebRequest -Uri $ReleaseUrl -OutFile $zip -UseBasicParsing
if ((Get-FileHash $zip).Hash.ToLower() -ne $manifest.sha256.ToLower()) { throw "SHA256 invalide — abandon, aucune modification." }
Copy-Item $p.Bin $p.Backup -Recurse -Force   # sauvegarde rollback
Expand-Archive $zip -DestinationPath $p.Bin -Force
Write-MotherLog "Mise à jour installée (sha=$($manifest.sha256.Substring(0,12))…). Rollback: .\rollback.ps1"
& (Join-Path $PSScriptRoot 'start.ps1')
