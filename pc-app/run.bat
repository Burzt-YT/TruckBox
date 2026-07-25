@echo off
setlocal

cd /d "%~dp0"

where python >nul 2>nul
if errorlevel 1 (
    echo Python was not found on this system.
    echo.
    echo Please install Python 3.10 or newer from https://www.python.org/downloads/
    echo During install, make sure to check "Add python.exe to PATH".
    echo.
    pause
    exit /b 1
)

python run.py
pause
