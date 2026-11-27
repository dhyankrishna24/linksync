@echo off
setlocal
cd /d "%~dp0"
title LinkSync Desktop Launcher
echo ===================================================
echo             LinkSync - Phone Link Pro
echo ===================================================

where python >nul 2>&1
if %ERRORLEVEL% neq 0 (
    echo [ERROR] Python is not installed or not found in PATH.
    echo Please install Python 3.10+ from https://python.org or the Microsoft Store.
    pause
    exit /b 1
)

echo Checking dependencies...
python -c "import webview" >nul 2>&1
if %ERRORLEVEL% neq 0 (
    echo Installing required packages (pywebview)...
    pip install -r desktop/requirements.txt
)

echo Starting LinkSync Desktop...
set PYTHONPATH=%~dp0;%~dp0desktop;%PYTHONPATH%
python main.py
