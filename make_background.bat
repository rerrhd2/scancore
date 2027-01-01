@echo off
cd /d "%~dp0"
if exist "%LOCALAPPDATA%\ScanCore\Python\python.exe" (
  "%LOCALAPPDATA%\ScanCore\Python\python.exe" make_background.py
) else (
  python make_background.py
)
if errorlevel 1 (
  pause
  exit /b 1
)
node build.js
pause
