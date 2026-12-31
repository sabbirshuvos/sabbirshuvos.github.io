@echo off
setlocal
cd /d "%~dp0"
title AutoCare Launcher
where java >nul 2>&1
if errorlevel 1 (
 echo AutoCare needs Java 21 or newer. Install a Java JDK, then reopen this file.
 pause
 exit /b 1
)
if not exist AutoCare.jar (
 echo AutoCare.jar is missing. Extract the entire ZIP first.
 echo To rebuild from source run mvn package and copy target\AutoCare.jar here.
 pause
 exit /b 1
)
echo Starting AutoCare on this PC. Keep the server window open.
start "AutoCare server - Ctrl+C to stop" cmd.exe /d /k java -jar AutoCare.jar --spring.profiles.active=demo --server.port=8181 --server.address=127.0.0.1
for /l %%i in (1,1,90) do (
 curl.exe -fs --max-time 2 http://127.0.0.1:8181/api/health >nul 2>&1 && goto ready
 timeout /t 1 /nobreak >nul
)
echo Check the server window for errors. Java 21 or newer is needed.
echo If ready, open http://127.0.0.1:8181/
pause
exit /b 1
:ready
start "" http://127.0.0.1:8181/
endlocal
