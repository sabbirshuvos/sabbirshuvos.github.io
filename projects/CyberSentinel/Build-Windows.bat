@echo off
setlocal
cd /d "%~dp0"
set "APP_PY=.venv\Scripts\python.exe"
if not exist "%APP_PY%" (
 echo Run Start-CyberSentinel.bat first, then quit the monitor.
 pause
 exit /b 1
)
echo This optional step builds a local, unsigned Windows folder. It may take several minutes.
"%APP_PY%" -m pip install --disable-pip-version-check "pyinstaller>=6.13,<7"
if errorlevel 1 goto error
"%APP_PY%" -m PyInstaller --noconfirm --clean --onedir --name CyberSentinel --icon "static\app.ico" --add-data "static;static" --add-data "licenses;licenses" --add-data "START-HERE-BN.html;." --collect-submodules uvicorn --hidden-import pystray._win32 --hidden-import watchdog.observers.read_directory_changes run.py
if errorlevel 1 goto error
echo Ready. Keep the whole dist\CyberSentinel folder together.
echo Launch dist\CyberSentinel\CyberSentinel.exe
pause
exit /b 0
:error
echo Build failed. The Python launcher remains available.
pause
exit /b 1
