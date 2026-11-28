$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')
$destination = Join-Path (Get-Location) 'dist\windows-x64'
if (Test-Path $destination) { throw 'Destination existe deja. Utiliser un dossier de build propre.' }
New-Item -ItemType Directory -Path $destination | Out-Null
go build -trimpath -o (Join-Path $destination 'mother-link.exe') .
if ($LASTEXITCODE -ne 0) { throw 'Build Go failed' }
dotnet publish desktop/MotherLink.Desktop.csproj -c Release -r win-x64 --self-contained true -o (Join-Path $destination 'desktop')
if ($LASTEXITCODE -ne 0) { throw 'Build Desktop failed' }
Copy-Item deploy/install-windows.ps1,deploy/uninstall-windows.ps1,deploy/enable-windows.ps1,deploy/upgrade-windows.ps1,README.md $destination
Get-ChildItem $destination -Recurse -File | Get-FileHash -Algorithm SHA256 | Export-Csv (Join-Path (Split-Path $destination) 'windows-sha256.csv') -NoTypeInformation
