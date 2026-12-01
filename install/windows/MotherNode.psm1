#Requires -Version 5.1
# MotherNode.psm1 — module partagé du kit Windows Mother Node (NOSTROMO-INFRA-01).
# Principes : installation utilisateur (%LOCALAPPDATA%), aucune ouverture de port,
# Ollama reste sur 127.0.0.1, secrets protégés par DPAPI (liés au compte Windows),
# connexions UNIQUEMENT sortantes (HTTPS) vers Mother Cloud/Core, idempotent.

$script:MotherRoot = Join-Path $env:LOCALAPPDATA 'MotherNode'
$script:ConfigDir  = Join-Path $script:MotherRoot 'config'
$script:StateDir   = Join-Path $script:MotherRoot 'state'
$script:LogDir     = Join-Path $script:MotherRoot 'logs'
$script:BinDir     = Join-Path $script:MotherRoot 'bin'
$script:BackupDir  = Join-Path $script:MotherRoot 'backup'

function Get-MotherPaths {
  [pscustomobject]@{
    Root = $script:MotherRoot; Config = $script:ConfigDir; State = $script:StateDir
    Logs = $script:LogDir; Bin = $script:BinDir; Backup = $script:BackupDir
  }
}

function Write-MotherLog {
  param([string]$Message, [string]$Level = 'INFO')
  $line = "{0:o} [{1}] {2}" -f (Get-Date), $Level, $Message
  $file = Join-Path $script:LogDir ("mother-node-{0:yyyy-MM-dd}.log" -f (Get-Date))
  Add-Content -Path $file -Value $line -ErrorAction SilentlyContinue
  Write-Host $line
}

function Protect-MotherSecret {
  param([string]$Plain)
  # DPAPI : chiffré pour l'utilisateur courant uniquement, jamais en clair au repos.
  return (ConvertTo-SecureString -String $Plain -AsPlainText -Force | ConvertFrom-SecureString)
}
function Unprotect-MotherSecret {
  param([string]$Protected)
  $s = ConvertTo-SecureString -String $Protected
  $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)
  try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
}

function Get-MotherConfig {
  $f = Join-Path $script:ConfigDir 'config.json'
  if (Test-Path $f) { return (Get-Content $f -Raw | ConvertFrom-Json) }
  return $null
}
function Set-MotherConfig {
  param([hashtable]$Kv)
  $dir = $script:ConfigDir; New-Item -ItemType Directory -Force -Path $dir | Out-Null
  $cfg = Get-MotherConfig
  if (-not $cfg) { $cfg = [pscustomobject]@{} }
  foreach ($k in $Kv.Keys) { $cfg | Add-Member -NotePropertyName $k -NotePropertyValue $Kv[$k] -Force }
  ($cfg | ConvertTo-Json -Depth 6) | Set-Content -Path (Join-Path $dir 'config.json') -Encoding UTF8
}

# ── Détection ────────────────────────────────────────────────────────────────
function Get-GpuInfo {
  # NVIDIA d'abord (Ryzen/RTX), sinon générique. VRAM en Mo.
  try {
    $cards = Get-CimInstance Win32_VideoController | Where-Object { $_.Name -and $_.Name -notmatch 'Basic|Microsoft Basic' }
    $out = @()
    foreach ($c in $cards) {
      $vram = 0
      if ($c.AdapterRAM -and $c.AdapterRAM -gt 0) { $vram = [math]::Round($c.AdapterRAM / 1MB) }
      $out += [pscustomobject]@{ name = $c.Name; vramMiB = $vram; driver = $c.DriverVersion }
    }
    return $out
  } catch { return @() }
}
function Get-OllamaInfo {
  $cmd = Get-Command ollama -ErrorAction SilentlyContinue
  if (-not $cmd) { return [pscustomobject]@{ installed = $false; version = $null; models = @() } }
  $ver = (& ollama --version 2>$null) -join ' '
  $models = @()
  try { $models = (& ollama list 2>$null | Select-Object -Skip 1 | ForEach-Object { ($_ -split '\s+')[0] }) } catch {}
  return [pscustomobject]@{ installed = $true; version = $ver; models = @($models) }
}
function Get-NodeInfo {
  $cmd = Get-Command node -ErrorAction SilentlyContinue
  if (-not $cmd) { return [pscustomobject]@{ installed = $false; version = $null } }
  $ver = (& node --version 2>$null)
  return [pscustomobject]@{ installed = $true; version = $ver }
}

# ── HTTP sortant (jamais d'écoute) ───────────────────────────────────────────
function Invoke-MotherCloud {
  param(
    [Parameter(Mandatory)] [string]$Path,
    [string]$Method = 'GET',
    [hashtable]$Body = $null,
    [int]$TimeoutSec = 30
  )
  $cfg = Get-MotherConfig
  if (-not $cfg.cloudUrl) { throw "cloudUrl non configuré (voir install.ps1 -CloudUrl)." }
  $uri = $cfg.cloudUrl.TrimEnd('/') + $Path
  $headers = @{}
  if ($cfg.enrollmentToken) { $headers['Authorization'] = 'Bearer ' + (Unprotect-MotherSecret $cfg.enrollmentToken) }
  if ($cfg.sessionToken) { $headers['Authorization'] = 'Bearer ' + (Unprotect-MotherSecret $cfg.sessionToken) }
  $params = @{ Uri = $uri; Method = $Method; Headers = $headers; TimeoutSec = $TimeoutSec; UseBasicParsing = $true }
  if ($Body) { $params['Body'] = ($Body | ConvertTo-Json -Depth 6); $params['ContentType'] = 'application/json' }
  # TLS : validation par défaut (jamais -SkipCertificateCheck).
  return Invoke-RestMethod @params
}

# ── Identité machine ─────────────────────────────────────────────────────────
function Get-MotherIdentity {
  $f = Join-Path $script:ConfigDir 'identity.json'
  if (Test-Path $f) { return (Get-Content $f -Raw | ConvertFrom-Json) }
  return $null
}
function New-MotherIdentity {
  # Déléguée au binaire Mother (Ed25519) si disponible ; sinon génération PS (id + empreinte locale).
  $nodeBin = Join-Path $script:BinDir 'mother-node.mjs'
  if ((Test-Path $nodeBin) -and (Get-NodeInfo).installed) {
    $out = & node $nodeBin identity create 2>$null
    if ($LASTEXITCODE -eq 0 -and $out) {
      $dir = $script:ConfigDir; New-Item -ItemType Directory -Force -Path $dir | Out-Null
      $out | Set-Content -Path (Join-Path $dir 'identity.json') -Encoding UTF8
      return (Get-Content (Join-Path $dir 'identity.json') -Raw | ConvertFrom-Json)
    }
  }
  # Fallback : identité locale (empreinte SHA256 de la clé publique DPAPI) — enrôlement à confirmer côté serveur.
  $seed = [Guid]::NewGuid().ToString() + (Get-Date).ToString('o')
  $hash = [Convert]::ToBase64String([Security.Cryptography.SHA256]::Create().ComputeHash([Text.Encoding]::UTF8.GetBytes($seed)))
  $id = [pscustomobject]@{
    id = 'windows-' + $env:COMPUTERNAME.ToLower(); fingerprint = $hash; certPem = $null; createdAt = (Get-Date).ToString('o'); note = 'fallback-powershell'
  }
  $dir = $script:ConfigDir; New-Item -ItemType Directory -Force -Path $dir | Out-Null
  ($id | ConvertTo-Json -Depth 5) | Set-Content -Path (Join-Path $dir 'identity.json') -Encoding UTF8
  Write-MotherLog "Identité fallback créée (binaire Mother absent) — enrôlement manuel requis." 'WARN'
  return $id
}

# ── Capacités déclarées (réelles uniquement) ─────────────────────────────────
function Get-MotherCapabilities {
  $gpu = Get-GpuInfo
  $ollama = Get-OllamaInfo
  $caps = [ordered]@{}
  if ($ollama.installed -and $ollama.models.Count -gt 0) {
    $caps['llm.inference'] = 'operational'
    $caps['embedding.generate'] = 'operational'
  }
  $nv = $gpu | Where-Object { $_.name -match 'NVIDIA|RTX|GTX' -and $_.vramMiB -ge 8000 }
  if ($nv) { $caps['gpu.render'] = 'operational' }
  return [pscustomobject]@{ capabilities = $caps; gpus = $gpu; ollama = $ollama; models = $ollama.models }
}

export-ModuleMember -Function Get-MotherPaths, Write-MotherLog, Protect-MotherSecret, Unprotect-MotherSecret, Get-MotherConfig, Set-MotherConfig, Get-GpuInfo, Get-OllamaInfo, Get-NodeInfo, Invoke-MotherCloud, Get-MotherIdentity, New-MotherIdentity, Get-MotherCapabilities
