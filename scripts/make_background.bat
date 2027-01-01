@echo off
cd /d "%~dp0.." || exit /b 1
if exist "%LOCALAPPDATA%\ScanCore\Python\python.exe" (
  "%LOCALAPPDATA%\ScanCore\Python\python.exe" scripts/make_background.py
) else (
  python scripts/make_background.py
)
if errorlevel 1 (
  pause
  exit /b 1
)
node scripts/build.js
pause
