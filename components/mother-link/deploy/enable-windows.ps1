# Explicit post-pairing activation. Does not change Ollama or SSH.
param([switch]$Apply)
$ErrorActionPreference='Stop'
$root=Join-Path $env:ProgramFiles 'MotherLink'
$data=Join-Path $env:ProgramData 'MotherLink'
$exe=Join-Path $root 'mother-link.exe'
$desktop=Join-Path $root 'desktop\MotherLink.Desktop.exe'
$linkPath=Join-Path ([Environment]::GetFolderPath('CommonStartup')) 'MotherLink Desktop.lnk'
if (!$Apply){Write-Output 'PLAN: delayed automatic SCM startup, restart on failure, desktop at login. Requires existing running paired service; no Ollama or SSH changes.';return}
if (-not ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)){throw 'Administrator required'}
$s=Get-CimInstance Win32_Service -Filter "Name='MotherLink'"
$expected='"{0}" -service -config "{1}"' -f $exe,(Join-Path $data 'node.json')
if (!$s -or $s.PathName -ne $expected -or $s.StartName -ne 'NT AUTHORITY\LocalService' -or $s.State -ne 'Running'){throw 'Expected running MotherLink service not found'}
if (!(Test-Path $desktop) -or !(Test-Path (Join-Path $data 'node.json'))){throw 'Installation incomplete'}
$shell=New-Object -ComObject WScript.Shell
if (Test-Path $linkPath){$old=$shell.CreateShortcut($linkPath);if($old.TargetPath -ne $desktop){throw 'Startup shortcut belongs to another installation'}}
& sc.exe config MotherLink start= delayed-auto
if($LASTEXITCODE -ne 0){throw 'Startup configuration failed'}
& sc.exe failure MotherLink reset= 86400 actions= restart/10000/restart/30000/restart/60000
if($LASTEXITCODE -ne 0){throw 'Recovery configuration failed'}
& sc.exe failureflag MotherLink 1
if($LASTEXITCODE -ne 0){throw 'Recovery flag failed'}
$link=$shell.CreateShortcut($linkPath)
$link.TargetPath=$desktop
$link.WorkingDirectory=Split-Path $desktop
$link.Save()
Write-Output 'Configured: service delayed automatic, recovery on failure, desktop at login. Reboot and Ollama readiness still need verification.'
