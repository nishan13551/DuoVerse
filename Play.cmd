@echo off
cd /d "%~dp0"
where.exe node >nul 2>&1
if errorlevel 1 (
 echo Install Node.js 22 or newer from nodejs.org and try again.
 pause
 exit /b 1
)
if not exist node_modules\@colyseus\schema\package.json (
 call npm ci --omit=dev
 if errorlevel 1 (
  pause
  exit /b 1
 )
)
set DUO_OPEN=1
call npm start
pause
