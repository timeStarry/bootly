@echo off
setlocal
set "SCRIPT_DIR=%~dp0"
where python >nul 2>nul
if %ERRORLEVEL%==0 (
  python "%SCRIPT_DIR%..\cli\bootly.py" %*
  exit /b %ERRORLEVEL%
)
where py >nul 2>nul
if %ERRORLEVEL%==0 (
  py -3 "%SCRIPT_DIR%..\cli\bootly.py" %*
  exit /b %ERRORLEVEL%
)
echo error: Python 3.9+ not found in PATH. 1>&2
exit /b 1
