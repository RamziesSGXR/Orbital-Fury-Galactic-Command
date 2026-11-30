# GALACTIC COMMAND (LATEST): builds dist\GalacticCommandLatest.exe from Latest.cs with the C# compiler that comes with Windows,
# and puts "Galactic Command (latest)" on the desktop. Run once: powershell -ExecutionPolicy Bypass -File tools\app\latest\build.ps1
# (The exe plays whatever is in this folder when it is opened, so it never needs building again after a change.)
$ErrorActionPreference = 'Stop'
$Repo = (Resolve-Path (Join-Path $PSScriptRoot '..\..\..')).Path
$Dist = Join-Path $Repo 'dist'; New-Item -ItemType Directory -Force -Path $Dist | Out-Null
$Exe = Join-Path $Dist 'GalacticCommandLatest.exe'
$Csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path $Csc)) { $Csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework\v4.0.30319\csc.exe' }
& $Csc /nologo /target:winexe /optimize+ "/out:$Exe" "/win32icon:$(Join-Path $Repo 'assets\app\icon.ico')" /reference:System.Management.dll /reference:System.Windows.Forms.dll (Join-Path $PSScriptRoot 'Latest.cs')
if ($LASTEXITCODE -ne 0) { throw "the compiler failed" }
$Desktop = [Environment]::GetFolderPath('Desktop')
$W = New-Object -ComObject WScript.Shell
$S = $W.CreateShortcut((Join-Path $Desktop 'Galactic Command (latest).lnk'))
$S.TargetPath = $Exe; $S.WorkingDirectory = $Repo; $S.IconLocation = "$Exe,0"; $S.Description = 'Galactic Command as it is now in the project folder, after each change'
$S.Save()
Write-Host "Built $Exe and put 'Galactic Command (latest)' on the desktop ($Desktop)."
