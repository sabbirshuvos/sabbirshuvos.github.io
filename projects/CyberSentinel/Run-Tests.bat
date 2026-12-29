@echo off
setlocal
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
 echo Start CyberSentinel first to create the environment.
 pause
 exit /b 1
)
".venv\Scripts\python.exe" -m pip install --disable-pip-version-check -r requirements-dev.txt
if errorlevel 1 exit /b 1
".venv\Scripts\python.exe" -m unittest discover -v
pause
