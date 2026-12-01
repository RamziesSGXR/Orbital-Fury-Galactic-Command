# INSTALL GALACTIC COMMAND ON WINDOWS (GC 0.91): copies the game to your user folder (%LOCALAPPDATA%\GalacticCommand\game; no
# admin needed) and puts "Galactic Command" on your desktop and in the Start menu. Run through INSTALL.bat. Run it again over a
# newer download to update (your saves are kept: they live in the game's own profile, not in the game's folder).
# (GC 0.99.11) The game is its own app, in its own window: it is built here (tools\app\app.ps1, a second or two, with the C#
# compiler that comes with Windows) and the shortcuts open it. No browser opens. If it cannot be built, the shortcuts play
# the old way (an Edge window of the game's own).
#   -Remove  takes the game and its shortcuts away again (your saves too)
param([switch]$Remove)
$ErrorActionPreference = 'Stop'
$Src = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$GcHome = Join-Path $env:LOCALAPPDATA 'GalacticCommand'; $Dst = Join-Path $GcHome 'game'
$Links = @((Join-Path ([Environment]::GetFolderPath('Desktop')) 'Galactic Command.lnk'), (Join-Path ([Environment]::GetFolderPath('Programs')) 'Galactic Command.lnk'))
if ($Remove) {
  foreach ($l in $Links) { if (Test-Path $l) { Remove-Item $l -Force } }
  if (Test-Path $GcHome) { Remove-Item $GcHome -Recurse -Force }
  Write-Host 'Galactic Command has been removed.'; exit
}
if (Get-Process -Name 'GalacticCommand' -ErrorAction SilentlyContinue) { Write-Host 'Galactic Command is open: close its window, then run INSTALL again.'; exit }
Write-Host "Installing Galactic Command to $Dst ..."
New-Item -ItemType Directory -Force -Path $Dst | Out-Null
$skip = @('.git', 'test', 'node_modules', 'dist', 'tools\app\bin')
robocopy $Src $Dst /MIR /XD ($skip | ForEach-Object { Join-Path $Src $_ }) /NFL /NDL /NJH /NJS /NP | Out-Null
$Exe = Join-Path $Dst 'tools\app\bin\GalacticCommand.exe'
try { & (Join-Path $Dst 'tools\app\app.ps1') -Out $Exe } catch { Write-Host "The game's own window could not be built ($($_.Exception.Message)); it will open in a Microsoft Edge window instead." }
$Ps = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
$Old = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$Dst\tools\app\serve.ps1`""
$sh = New-Object -ComObject WScript.Shell
foreach ($l in $Links) {
  $s = $sh.CreateShortcut($l)
  if (Test-Path $Exe) { $s.TargetPath = $Exe; $s.Arguments = ''; $s.IconLocation = "$Exe,0"; $s.WindowStyle = 1 }
  else { $s.TargetPath = $Ps; $s.Arguments = $Old; $s.IconLocation = "$Dst\assets\app\icon.ico"; $s.WindowStyle = 7 }
  $s.WorkingDirectory = $Dst; $s.Description = 'Orbital Fury: Galactic Command'
  $s.Save()
}
Write-Host 'Done. Start it from "Galactic Command" on your desktop or in the Start menu.'
$go = Read-Host 'Play now? (Y/n)'
if ($go -ne 'n') { if (Test-Path $Exe) { Start-Process -FilePath $Exe } else { Start-Process -FilePath $Ps -ArgumentList $Old -WindowStyle Hidden } }
