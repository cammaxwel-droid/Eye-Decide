@echo off
setlocal
title NPM Optimizer - Python, Node.js and NPX
if not exist "%~dp0NpmToolkit.ps1" (
    echo NpmToolkit.ps1 is missing. Keep this launcher beside the toolkit files.
    pause
    exit /b 1
)
if not exist "%~dp0ToolkitActions.ps1" (
    echo ToolkitActions.ps1 is missing. Keep this launcher beside the toolkit files.
    pause
    exit /b 1
)
if not exist "%~dp0Optimizer.ps1" (
    echo Optimizer.ps1 is missing. Keep this launcher beside the toolkit files.
    pause
    exit /b 1
)
if not exist "%~dp0Toolbox.ps1" (
    echo Toolbox.ps1 is missing. Keep the entire outputs folder together.
    pause
    exit /b 1
)
if not exist "%~dp0WorkspaceUI.ps1" (
    echo WorkspaceUI.ps1 is missing. Keep the entire outputs folder together.
    pause
    exit /b 1
)
powershell.exe -STA -NoProfile -ExecutionPolicy Bypass -File "%~dp0NpmToolkit.ps1"
if errorlevel 1 (
    echo The toolkit could not finish normally. Review the message above.
    pause
    exit /b 1
)
exit /b 0
