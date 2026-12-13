@echo off
rem Double-click to start the Pixel 10 emulator and open the Chillmama customer app.
rem Extra options are passed through, e.g.:  run-emulator.cmd -SkipInstall
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0run-emulator.ps1" %*
echo.
pause
