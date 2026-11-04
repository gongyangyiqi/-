@echo off
rem ---------------------------------------------------------------
rem  office-rewarder - one click installer
rem  Copies 上班奖励器.hta to your Desktop, clears the mark-of-the-web,
rem  prints the SHA256 and launches the app.
rem ---------------------------------------------------------------
setlocal
cd /d "%~dp0"
echo [office-rewarder] installing, please wait...
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\setup.ps1"
set RC=%ERRORLEVEL%
echo.
if "%RC%"=="0" (
  echo [OK] installed and launched. Look for the small dark window.
) else (
  echo [WARN] finished with exit code %RC%. Read setup-log.txt in this folder.
)
echo.
pause
endlocal
