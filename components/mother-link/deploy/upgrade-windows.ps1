# Upgrade existing RC1 without replacing node configuration or identities.
param([switch]$Apply)
$ErrorActionPreference='Stop'
$root=Join-Path $env:ProgramFiles 'MotherLink'
$data=Join-Path $env:ProgramData 'MotherLink'
$exe=Join-Path $root 'mother-link.exe'
$desktop=Join-Path $root 'desktop'
if (!$Apply){Write-Output 'PLAN: verify existing service, stop MotherLink and close Desktop beforehand, backup binaries, replace binaries, restore running state. No configuration, identity, Ollama or SSH changes.';return}
if (-not ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)){throw 'Administrator required'}
$s=Get-CimInstance Win32_Service -Filter "Name='MotherLink'"
$expected='"{0}" -service -config "{1}"' -f $exe,(Join-Path $data 'node.json')
if (!$s -or $s.PathName -ne $expected -or $s.StartName -ne 'NT AUTHORITY\LocalService'){throw 'Existing service not recognized'}
if (!(Test-Path $exe) -or !(Test-Path $desktop) -or !(Test-Path (Join-Path $data 'node.json'))){throw 'Existing installation incomplete'}
if (Get-Process MotherLink.Desktop -ErrorAction SilentlyContinue){throw 'Quit Mother Link Desktop from the tray first'}
$sourceExe=Join-Path $PSScriptRoot 'mother-link.exe'
$sourceDesktop=Join-Path $PSScriptRoot 'desktop'
if (!(Test-Path $sourceExe) -or !(Test-Path (Join-Path $sourceDesktop 'MotherLink.Desktop.exe'))){throw 'New build incomplete'}
if ((Resolve-Path $sourceExe).Path -eq (Resolve-Path $exe).Path){throw 'Run from extracted release directory'}
$backup=Join-Path $root ('backup-'+[Guid]::NewGuid().ToString('N'))
$stage=Join-Path $root ('stage-'+[Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $backup,$stage | Out-Null
Copy-Item $exe $backup
Copy-Item $desktop $backup -Recurse
Copy-Item $sourceExe $stage
Copy-Item $sourceDesktop $stage -Recurse
$running=$s.State -eq 'Running'
if ($s.State -ne 'Stopped' -and !$running){throw 'Service transition in progress'}
try {
 if ($running){Stop-Service MotherLink -ErrorAction Stop}
 (Get-Service MotherLink).WaitForStatus('Stopped',[TimeSpan]::FromSeconds(20))
 Copy-Item (Join-Path $stage 'mother-link.exe') $exe -Force
 Copy-Item (Join-Path $stage 'desktop\*') $desktop -Recurse -Force
 if ($running){Start-Service MotherLink; (Get-Service MotherLink).WaitForStatus('Running',[TimeSpan]::FromSeconds(20))}
} catch {
 $original=$_
 try {
  if ((Get-Service MotherLink).Status -ne 'Stopped'){Stop-Service MotherLink; (Get-Service MotherLink).WaitForStatus('Stopped',[TimeSpan]::FromSeconds(20))}
  Copy-Item (Join-Path $backup 'mother-link.exe') $exe -Force
  Copy-Item (Join-Path $backup 'desktop\*') $desktop -Force -Recurse
  if ($running){Start-Service MotherLink}
 } catch {throw "Upgrade and rollback failed. Backup: $backup ; $_"}
 throw "Upgrade failed; previous binaries restored from $backup ; $original"
}
Write-Output "Upgrade applied. Backup retained at $backup. Verify TLS and telemetry before enabling startup."
