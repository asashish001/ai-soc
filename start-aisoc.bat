@echo off
setlocal EnableExtensions

set "ROOT=%~dp0"
if "%ROOT:~-1%"=="\" set "ROOT=%ROOT:~0,-1%"
cd /d "%ROOT%"

echo ============================================================================
echo   AI-SOC: One-Click Launcher
echo ============================================================================
echo.

if not exist "%ROOT%\.env" (
    if exist "%ROOT%\.env.example" (
        echo [Setup] Creating .env from .env.example...
        copy /Y "%ROOT%\.env.example" "%ROOT%\.env" >nul
    )
)

set "PY_EXE="
if exist "%ROOT%\backend\.venv\Scripts\python.exe" (
    set "PY_EXE=%ROOT%\backend\.venv\Scripts\python.exe"
) else (
    where python >nul 2>&1
    if not errorlevel 1 set "PY_EXE=python"
)

if "%PY_EXE%"=="" (
    echo [ERROR] Python was not found in PATH or backend\.venv.
    echo         Please install Python 3.11+ and try again.
    pause
    exit /b 1
)

where npm >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js / npm was not found in PATH.
    echo         Please install Node.js 20+ and try again.
    pause
    exit /b 1
)

if not exist "%ROOT%\frontend\node_modules" (
    echo [Setup] Installing frontend dependencies...
    pushd "%ROOT%\frontend"
    call npm install
    if errorlevel 1 (
        popd
        echo [ERROR] Failed to install frontend dependencies.
        pause
        exit /b 1
    )
    popd
)

"%PY_EXE%" -c "import uvicorn, fastapi" >nul 2>&1
if errorlevel 1 (
    echo [Setup] Installing backend dependencies...
    "%PY_EXE%" -m pip install -r "%ROOT%\backend\requirements.txt"
    if errorlevel 1 (
        echo [ERROR] Failed to install backend dependencies.
        pause
        exit /b 1
    )
)

powershell -NoProfile -Command "$c = New-Object System.Net.Sockets.TcpClient; try { $ar = $c.BeginConnect('127.0.0.1', 8000, $null, $null); if ($ar.AsyncWaitHandle.WaitOne(200) -and $c.Connected) { exit 1 } } catch {} finally { $c.Close() }; exit 0"
if errorlevel 1 (
    echo [OK] Backend already listening on port 8000.
) else (
    echo [Start] Launching FastAPI Backend on http://localhost:8000 ...
    start "AI-SOC Backend (FastAPI :8000)" /D "%ROOT%" cmd /k set "PYTHONPATH=%ROOT%\backend" ^&^& "%PY_EXE%" -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
)

powershell -NoProfile -Command "$c = New-Object System.Net.Sockets.TcpClient; try { $ar = $c.BeginConnect('127.0.0.1', 5173, $null, $null); if ($ar.AsyncWaitHandle.WaitOne(200) -and $c.Connected) { exit 1 } } catch {} finally { $c.Close() }; exit 0"
if errorlevel 1 (
    echo [OK] Frontend already listening on port 5173.
) else (
    echo [Start] Launching React Workbench on http://localhost:5173 ...
    start "AI-SOC Frontend (Vite :5173)" /D "%ROOT%\frontend" cmd /k npm run dev
)

echo.
echo [Wait] Waiting for services to become ready...
powershell -NoProfile -Command "$deadline = (Get-Date).AddSeconds(30); while ((Get-Date) -lt $deadline) { try { $b = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:8000/api/v1/healthz' -TimeoutSec 2; $f = Invoke-WebRequest -UseBasicParsing -Uri 'http://localhost:5173' -TimeoutSec 2; if ($b.StatusCode -eq 200 -and $f.StatusCode -eq 200) { exit 0 } } catch {}; Start-Sleep -Milliseconds 500 }; exit 1"
if errorlevel 1 (
    echo [WARN] Services are still starting up. Check the Backend/Frontend windows if needed.
) else (
    echo [Ready] AI-SOC is online!
)

echo.
echo   Analyst Dashboard : http://localhost:5173
echo   API Swagger Docs  : http://localhost:8000/docs
echo   Health Endpoint   : http://localhost:8000/api/v1/healthz
echo.
if /I not "%~1"=="--no-browser" start "" "http://localhost:5173"
powershell -NoProfile -Command "Start-Sleep -Seconds 2"
