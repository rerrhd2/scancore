@echo off
setlocal
title ScanCore - Redesign
cd /d "%~dp0" || exit /b 1

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js was not found. Install Node.js and try again.
  pause
  exit /b 1
)

echo Starting ScanCore Redesign...
echo Open the address printed below in your browser.
echo Keep this window open. Press Ctrl+C to stop the server.
echo.

node server/index.js
set "exitCode=%errorlevel%"
if not "%exitCode%"=="0" (
  echo.
  echo [ERROR] ScanCore stopped. See the message above.
  pause
)
exit /b %exitCode%
