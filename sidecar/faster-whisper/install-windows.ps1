# Install the local faster-whisper sidecar for EEDS Presenter on Windows.
# Run from this folder in PowerShell:
#   powershell -ExecutionPolicy Bypass -File .\install-windows.ps1

$ErrorActionPreference = "Stop"
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $here

$python = $null
foreach ($candidate in @("py -3.12", "py -3", "python")) {
    try {
        $version = Invoke-Expression "$candidate --version"
        if ($version) {
            $python = $candidate
            break
        }
    } catch {
        continue
    }
}

if (-not $python) {
    Write-Error "Python 3.12 was not found. Install it from https://www.python.org/downloads/ and re-run this script."
}

Write-Host "Using $python"
Invoke-Expression "$python -m venv .venv"
& .\.venv\Scripts\python.exe -m pip install --upgrade pip
& .\.venv\Scripts\python.exe -m pip install -r requirements.txt
Write-Host "Sidecar installed. Start it with:"
Write-Host "  .\.venv\Scripts\python.exe .\server.py --model small"
