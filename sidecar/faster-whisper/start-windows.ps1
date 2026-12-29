$ErrorActionPreference = "Stop"
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $here
$python = Join-Path $here ".venv\Scripts\python.exe"
if (-not (Test-Path $python)) {
    Write-Error "Sidecar is not installed. Run install-windows.ps1 first."
}
& $python .\server.py --model small --device cpu --compute-type int8
