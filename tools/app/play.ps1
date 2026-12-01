# PLAY GALACTIC COMMAND ON WINDOWS, IN ITS OWN WINDOW (GC 0.99.11): what PLAY.bat and the installed shortcuts run.
# The game is its own app (tools\app\Game.cs): no browser opens, and it is the same engine every time, whichever browsers
# are installed. The first time (and after an update) the app is built here, in a second or two, with the C# compiler that
# comes with Windows: tools\app\bin\GalacticCommand.exe. Nothing is downloaded and no admin is needed.
# Only if that cannot be done does it play the old way (serve.ps1: an Edge window of the game's own).
#   -Browser  the old way in your default browser, if you ask for it      -Port  for the old way only
param([int]$Port = 8765, [switch]$Browser)
$ErrorActionPreference = 'Stop'
$App = $PSScriptRoot; $Exe = Join-Path $App 'bin\GalacticCommand.exe'; $Src = Join-Path $App 'Game.cs'
try {
  if ($Browser) { throw 'the browser was asked for' }
  $old = (-not (Test-Path $Exe)) -or ((Get-Item $Exe).LastWriteTimeUtc -lt (Get-Item $Src).LastWriteTimeUtc)
  if ($old -and -not (Get-Process -Name 'GalacticCommand' -ErrorAction SilentlyContinue)) { & (Join-Path $App 'app.ps1') -Out $Exe }
  if (-not (Test-Path $Exe)) { throw 'the app could not be built' }
  Start-Process -FilePath $Exe
}
catch { & (Join-Path $App 'serve.ps1') -Port $Port -Browser:$Browser }
