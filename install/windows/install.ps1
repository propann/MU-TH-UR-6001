#Requires -Version 5.1
<#
.SYNOPSIS
  Installation utilisateur de Mother Node sur Windows (Ryzen/RTX), profil worker headless.
.DESCRIPTION
  - Aucune élévation requise pour l'installation (%LOCALAPPDATA%).
  - NE désactive PAS Defender, NE modifie PAS le pare-feu, N'ouvre AUCUN port.
  - Ollama reste lié à 127.0.0.1. Secrets en DPAPI. Connexions sortantes HTTPS uniquement.
  - Idempotent : relancer ne casse rien.
.PARAMETER CloudUrl
  URL de Mother Cloud (ex. https://mu-th-ur-6001.duckdns.org) ou du core LAN autorisé.
.PARAMETER EnrollmentToken
  Token d'invitation (usage unique) fourni par l'opérateur — saisi localement, jamais stocké en clair.
.PARAMETER Profile
  'worker' (défaut, headless) ou 'workstation' (Desktop facultatif).
.EXAMPLE
  .\install.ps1 -CloudUrl "https://mu-th-ur-6001.duckdns.org" -EnrollmentToken "…" -Profile worker
#>
[CmdletBinding()]
param(
  [Parameter(Mandatory)] [string]$CloudUrl,
  [string]$EnrollmentToken,
  [ValidateSet('worker','workstation')] [string]$Profile = 'worker',
  [string]$ReleaseUrl,      # artefact zip + manifest (SHA256) — si absent, reste sur le binaire local
  [switch]$NoAutoStart,
  [switch]$AllowInstallNode
)
$ErrorActionPreference = 'Stop'
Import-Module (Join-Path $PSScriptRoot 'MotherNode.psm1') -Force
$p = Get-MotherPaths
foreach ($d in $p.Root,$p.Config,$p.State,$p.Logs,$p.Bin,$p.Backup) { New-Item -ItemType Directory -Force -Path $d | Out-Null }
Write-MotherLog "install.ps1 démarré (profil=$Profile, cloud=$CloudUrl)"

# 1. Prérequis : détection (pas d'installation automatique sans autorisation explicite)
$node = Get-NodeInfo; $ollama = Get-OllamaInfo; $gpus = Get-GpuInfo
Write-MotherLog ("Node: {0} {1} | Ollama: {2} | GPU: {3}" -f $node.installed, $node.version, $ollama.installed, (($gpus | ForEach-Object { "$($_.name) $($_.vramMiB)Mo" }) -join ', '))
if (-not $node.installed) {
  Write-MotherLog "Node.js absent — installation manuelle requise (nodejs.org LTS) OU -AllowInstallNode pour winget." 'WARN'
  if ($AllowInstallNode) { winget install --id OpenJS.NodeJS.LTS -e --accept-source-agreements --accept-package-agreements }
  else { throw "Node.js requis. Relancez avec -AllowInstallNode ou installez-le manuellement." }
}

# 2. Artefact release (si fourni) : téléchargement + vérification SHA256 du manifest
if ($ReleaseUrl) {
  $manifestUrl = $ReleaseUrl -replace '\.zip$', '.manifest.json'
  $manifest = Invoke-RestMethod $manifestUrl
  $zipPath = Join-Path $p.Bin 'mother-node.zip'
  Invoke-WebRequest -Uri $ReleaseUrl -OutFile $zipPath -UseBasicParsing
  $sha = (Get-FileHash $zipPath -Algorithm SHA256).Hash.ToLower()
  if ($sha -ne $manifest.sha256.ToLower()) { throw "SHA256 du release invalide ($sha) — abandon." }
  Write-MotherLog "Release vérifié SHA256=$($sha.Substring(0,12))…"
  Expand-Archive $zipPath -DestinationPath $p.Bin -Force
}

# 3. Identité unique + enrôlement explicite (jamais de clé privée en clair)
$id = Get-MotherIdentity
if (-not $id) { $id = New-MotherIdentity }
Set-MotherConfig @{ cloudUrl = $CloudUrl; profile = $Profile; identityId = $id.id; fingerprint = $id.fingerprint }
if ($EnrollmentToken) {
  Set-MotherConfig @{ enrollmentToken = (Protect-MotherSecret $EnrollmentToken) }
  try {
    $pair = Invoke-MotherCloud -Path '/api/connect/pair' -Method 'POST' -Body @{ invitation = (Unprotect-MotherSecret (Get-MotherConfig).enrollmentToken); cert = $id.certPem; agentVersion = 'mother-node-windows 1.0'; capabilities = (Get-MotherCapabilities).capabilities }
    Write-MotherLog ("Enrôlement: pair ok, machineId={0} — approbation opérateur requise ensuite." -f $pair.machineId)
  } catch { Write-MotherLog "Enrôlement a échoué: $($_.Exception.Message) — réessayez avec un token frais." 'WARN' }
}

# 4. Capacités réelles déclarées
$caps = Get-MotherCapabilities
Set-MotherConfig @{ capabilities = $caps.capabilities; models = $caps.models; gpus = $caps.gpus }

# 5. Démarrage automatique (tâche planifiée utilisateur, sans admin si possible)
if (-not $NoAutoStart) {
  $action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument ("-NoProfile -ExecutionPolicy Bypass -File `"{0}`" -Run" -f (Join-Path $PSScriptRoot 'start.ps1'))
  $trigger = New-ScheduledTaskTrigger -AtLogOn
  $settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1)
  try {
    Register-ScheduledTask -TaskName 'MotherNode' -Action $action -Trigger $trigger -Settings $settings -Description 'Mother Node worker (sortant uniquement)' -Force | Out-Null
    Write-MotherLog "Tâche planifiée 'MotherNode' (logon) enregistrée."
  } catch {
    Write-MotherLog "Tâche planifiée non créée (droits insuffisants ?): $($_.Exception.Message). Démarrage manuel: .\start.ps1" 'WARN'
  }
}
Write-MotherLog "Installation terminée. Prochaine étape: approbation opérateur puis .\status.ps1"
