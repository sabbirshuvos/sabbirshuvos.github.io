@echo off
setlocal
title CyberSentinel - Local Monitor
cd /d "%~dp0"
echo.
echo  CyberSentinel  ^|  Endpoint security  ^|  Md. Sabbir Shuvo
echo  ---------------------------------------------------------
echo  Keep this window open. Press Ctrl+C to stop.
echo.
set "APP_PY=.venv\Scripts\python.exe"
if exist "%APP_PY%" goto verify
echo Preparing a private Python environment...
py -3.12 -m venv .venv 2>nul
if not errorlevel 1 goto install
python -c "import sys; assert (3,11) <= sys.version_info[:2] <= (3,13)" 2>nul
if errorlevel 1 goto needpython
python -m venv .venv
if errorlevel 1 goto failed
:install
echo Installing free packages. Internet is needed on first setup.
"%APP_PY%" -m pip install --disable-pip-version-check --prefer-binary -r requirements.txt
if errorlevel 1 goto failed
copy /Y requirements.txt .venv\installed.txt >nul
goto launch
:verify
if not exist ".venv\installed.txt" goto install
fc /b requirements.txt .venv\installed.txt >nul
if errorlevel 1 goto install
"%APP_PY%" -c "import fastapi,uvicorn,psutil,reportlab,sklearn,watchdog,pystray,PIL" 2>nul
if errorlevel 1 goto install
:launch
"%APP_PY%" run.py
if errorlevel 1 goto failed
exit /b 0
:needpython
echo Python 3.12 x64 is recommended. Install it from python.org, then reopen this file.
goto help
:failed
echo Setup or launch did not finish. Check the message above.
:help
echo Open START-HERE-BN.html for help. Do not share the private dashboard URL.
pause
exit /b 1
