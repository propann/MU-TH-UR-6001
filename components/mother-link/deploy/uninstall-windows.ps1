param([switch]$Apply)
$ErrorActionPreference = 'Stop'
$root = Join-Path $env:ProgramFiles 'MotherLink'
$startup = Join-Path ([Environment]::GetFolderPath('CommonStartup')) 'MotherLink Desktop.lnk'
if (-not $Apply) { Write-Output "PLAN: remove MotherLink service and its startup shortcut. Preserve binaries, certificates, models and configuration."; return }
if (-not ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) { throw 'Administrator required' }
$s = Get-CimInstance Win32_Service -Filter "Name='MotherLink'"
if ($s) {
  $expected = '"{0}" -service -config "{1}"' -f (Join-Path $root 'mother-link.exe'),(Join-Path $env:ProgramData 'MotherLink\node.json')
  if ($s.PathName -ne $expected) { throw 'Service ownership not confirmed' }
  Stop-Service MotherLink -ErrorAction Stop
  & sc.exe delete MotherLink
  if ($LASTEXITCODE -ne 0) { throw 'Service removal failed' }
}
if (Test-Path $startup) {
  $shell = New-Object -ComObject WScript.Shell
  if ($shell.CreateShortcut($startup).TargetPath -ne (Join-Path $root 'desktop\MotherLink.Desktop.exe')) { throw 'Shortcut ownership not confirmed' }
  Remove-Item -LiteralPath $startup
}
Write-Output 'Registration removed; files retained for manual review. Ollama and SSH untouched.'
