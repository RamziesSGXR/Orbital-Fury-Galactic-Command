# GALACTIC COMMAND (LATEST): builds dist\GalacticCommandLatest.exe (tools\app\Game.cs, through tools\app\app.ps1) with the C#
# compiler that comes with Windows, and puts "Galactic Command (latest)" on the desktop.
# Run once: powershell -ExecutionPolicy Bypass -File tools\app\latest\build.ps1
# (The exe plays whatever is in this folder when it is opened, so it never needs building again after a change.)
# (GC 0.99.11) The game opens in its own window, through WebView2 (tools\app\webview2: Microsoft's three files, which go
# beside the exe). No browser window, and nothing to download: the engine itself comes with Windows 11.
$ErrorActionPreference = 'Stop'
$Repo = (Resolve-Path (Join-Path $PSScriptRoot '..\..\..')).Path
$Exe = Join-Path $Repo 'dist\GalacticCommandLatest.exe'
if (Get-Process -Name 'GalacticCommandLatest' -ErrorAction SilentlyContinue) { throw "the game is open: close its window, then build again" }
& (Join-Path $Repo 'tools\app\app.ps1') -Out $Exe
$Desktop = [Environment]::GetFolderPath('Desktop')
$W = New-Object -ComObject WScript.Shell
$S = $W.CreateShortcut((Join-Path $Desktop 'Galactic Command (latest).lnk'))
$S.TargetPath = $Exe; $S.WorkingDirectory = $Repo; $S.IconLocation = "$Exe,0"; $S.Description = 'Galactic Command as it is now in the project folder, after each change, in its own window'
$S.Save()
Write-Host "Built $Exe and put 'Galactic Command (latest)' on the desktop ($Desktop)."
