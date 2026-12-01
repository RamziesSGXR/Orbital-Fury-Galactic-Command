@echo off
rem Play Galactic Command in its own window (no browser opens; Esc for the menu, F11 full screen). See tools\app\play.ps1
start "Galactic Command" /min powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "%~dp0tools\app\play.ps1" %*
