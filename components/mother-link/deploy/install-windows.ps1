# Run explicitly from an elevated PowerShell. No Ollama or SSH changes.
param([switch]$Apply)
$ErrorActionPreference = 'Stop'
$root = Join-Path $env:ProgramFiles 'MotherLink'
$data = Join-Path $env:ProgramData 'MotherLink'
$service = 'MotherLink'
$startup = Join-Path ([Environment]::GetFolderPath('CommonStartup')) 'MotherLink Desktop.lnk'
if (-not $Apply) { Write-Output "PLAN: install $root, prepare $data, register disabled service and desktop login shortcut. No start, no firewall changes."; return }
if (-not ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) { throw 'Administrator required' }
if ((Test-Path $root) -or (Test-Path $data) -or (Test-Path $startup) -or (Get-Service $service -ErrorAction SilentlyContinue)) { throw 'Existing installation: do not overwrite' }
if (!(Test-Path (Join-Path $PSScriptRoot 'mother-link.exe')) -or !(Test-Path (Join-Path $PSScriptRoot 'desktop\MotherLink.Desktop.exe'))) { throw 'Build files missing' }
New-Item -ItemType Directory -Path $root,$data | Out-Null
# Data is private to administrators and the dedicated low-privilege service account.
& icacls.exe $data /inheritance:r /grant:r '*S-1-5-32-544:(OI)(CI)F' '*S-1-5-18:(OI)(CI)F' '*S-1-5-19:(OI)(CI)RX'
if ($LASTEXITCODE -ne 0) { throw 'ACL setup failed; do not activate service' }
Copy-Item (Join-Path $PSScriptRoot 'mother-link.exe') $root
Copy-Item (Join-Path $PSScriptRoot 'desktop') $root -Recurse
$binary = '"{0}" -service -config "{1}"' -f (Join-Path $root 'mother-link.exe'),(Join-Path $data 'node.json')
$created = Invoke-CimMethod -ClassName Win32_Service -MethodName Create -Arguments @{
    Name = $service
    DisplayName = 'Mother Link'
    PathName = $binary
    ServiceType = [uint32]16
    ErrorControl = [uint32]1
    StartMode = 'Disabled'
    DesktopInteract = $false
    StartName = 'NT AUTHORITY\LocalService'
}
if ($created.ReturnValue -ne 0) { throw "Service registration failed: $($created.ReturnValue)" }
$shell = New-Object -ComObject WScript.Shell
$link = $shell.CreateShortcut($startup)
$link.TargetPath = Join-Path $root 'desktop\MotherLink.Desktop.exe'
$link.WorkingDirectory = Join-Path $root 'desktop'
$link.Save()
Write-Output 'Installed but service disabled. Configure node.json, certificates and account access before activation.'
