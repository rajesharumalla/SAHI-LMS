@echo off
rem Starts SAHI LMS on this computer and opens it in your browser. Close this window to stop it.
cd /d "%~dp0"
where npm >nul 2>nul || (echo Install Node.js 22 or later from https://nodejs.org and try again. & pause & exit /b 1)
if not exist node_modules call npm ci
call npm run dev -- --open
pause
