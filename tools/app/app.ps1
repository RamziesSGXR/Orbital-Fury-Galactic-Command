# GALACTIC COMMAND'S OWN APP (GC 0.99.11): builds tools\app\Game.cs into the exe named by -Out, with the C# compiler that
# comes with Windows, and puts Microsoft's three WebView2 files (tools\app\webview2) beside it. Nothing is downloaded.
# The exe's name picks the build: GalacticCommand.exe (the game as installed) or GalacticCommandLatest.exe (see Game.cs).
# Used by play.ps1 (PLAY.bat), install.ps1 (INSTALL.bat) and latest\build.ps1.
param([Parameter(Mandatory = $true)][string]$Out)
$ErrorActionPreference = 'Stop'
$App = $PSScriptRoot; $Repo = (Resolve-Path (Join-Path $App '..\..')).Path; $Wv = Join-Path $App 'webview2'
$Csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path $Csc)) { throw "the 64-bit C# compiler that comes with Windows was not found ($Csc)" }
$Dir = Split-Path -Parent $Out; New-Item -ItemType Directory -Force -Path $Dir | Out-Null
& $Csc /nologo /target:winexe /platform:x64 /optimize+ "/out:$Out" "/win32icon:$(Join-Path $Repo 'assets\app\icon.ico')" `
  /reference:System.Management.dll /reference:System.Windows.Forms.dll /reference:System.Drawing.dll `
  "/reference:$(Join-Path $Wv 'Microsoft.Web.WebView2.Core.dll')" "/reference:$(Join-Path $Wv 'Microsoft.Web.WebView2.WinForms.dll')" `
  (Join-Path $App 'Game.cs')
if ($LASTEXITCODE -ne 0) { throw "the compiler failed" }
foreach ($f in 'Microsoft.Web.WebView2.Core.dll', 'Microsoft.Web.WebView2.WinForms.dll', 'WebView2Loader.dll') { Copy-Item (Join-Path $Wv $f) $Dir -Force }
