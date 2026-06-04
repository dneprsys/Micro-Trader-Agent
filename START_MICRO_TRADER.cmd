@echo off
setlocal
title Micro-Trader Agent
cd /d "%~dp0"

echo.
echo ============================================
echo   Micro-Trader Agent - Local Windows Start
echo ============================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed or not available in PATH.
  echo Install Node.js 18+ from https://nodejs.org/ and run this file again.
  echo.
  pause
  exit /b 1
)

if not exist ".env" (
  if exist ".env.example" (
    echo Creating .env from .env.example...
    copy ".env.example" ".env" >nul
  )
)

if not exist "node_modules\" (
  echo Installing npm dependencies...
  call npm install
  if errorlevel 1 (
    echo npm install failed.
    pause
    exit /b 1
  )
)

echo Building local web dashboard...
call npm run build:web
if errorlevel 1 (
  echo Frontend build failed.
  pause
  exit /b 1
)

echo Opening http://127.0.0.1:4173 ...
start "" powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -Command "Start-Sleep -Seconds 2; Start-Process 'http://127.0.0.1:4173'"

echo.
echo Local API and dashboard are starting.
echo Keep this window open while using the agent.
echo Press Ctrl+C to stop.
echo.
node src/server/api.js

echo.
echo Micro-Trader Agent stopped.
pause
