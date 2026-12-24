$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$bundled = Join-Path $HOME '.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe'
if ((Test-Path $bundled) -and (Test-Path '.deps/fastapi/__init__.py')) {
    $env:PYTHONPATH = "$PSScriptRoot/.deps"
    & $bundled -m uvicorn app:app --host 127.0.0.1 --port 8765
} else {
    if (!(Test-Path '.venv/Scripts/python.exe')) {
        python -m venv .venv
    }
    & .venv/Scripts/python.exe -m pip install -r requirements.txt
    & .venv/Scripts/python.exe -m uvicorn app:app --host 127.0.0.1 --port 8765
}
