param(
    [switch]$ForceClose,
    [switch]$NoRelaunch,
    [string]$AsarPath = "$env:LOCALAPPDATA\Programs\Antigravity\resources\app.asar",
    [string]$ExePath = "$env:LOCALAPPDATA\Programs\Antigravity\Antigravity.exe"
)

$ErrorActionPreference = 'Stop'
$ModDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$PatcherPy = Join-Path $ModDir 'asar_patch.py'

function Stop-AntigravityIfRunning {
    $procs = Get-Process -Name 'Antigravity' -ErrorAction SilentlyContinue
    if (-not $procs) { return $false }

    if (-not $ForceClose) {
        $ans = Read-Host "Antigravity is currently running. Close it, apply the mod, and relaunch? [Y/n]"
        if ($ans -match '^[nN]') {
            Write-Host "Cancelled. Close Antigravity manually and run patch.ps1 again." -ForegroundColor Yellow
            exit 0
        }
    }

    Write-Host "Closing Antigravity..." -ForegroundColor Cyan
    $procs | Stop-Process -Force -ErrorAction SilentlyContinue

    for ($i = 0; $i -lt 30; $i++) {
        if (-not (Get-Process -Name 'Antigravity' -ErrorAction SilentlyContinue)) { break }
        Start-Sleep -Milliseconds 300
    }
    Start-Sleep -Milliseconds 500
    return $true
}

if (-not (Test-Path $AsarPath)) {
    throw "app.asar not found: $AsarPath"
}

$wasRunning = Stop-AntigravityIfRunning

Write-Host "Installing Antigravity Better Projects..." -ForegroundColor Cyan
& python $PatcherPy --action patch --asar $AsarPath --mod-dir $ModDir
if ($LASTEXITCODE -ne 0) {
    throw "Patcher exited with code $LASTEXITCODE"
}

Write-Host "Done! Antigravity Better Projects has been installed." -ForegroundColor Green

if ((-not $NoRelaunch) -and ($wasRunning -or (Test-Path $ExePath))) {
    Write-Host "Launching Antigravity..." -ForegroundColor Cyan
    Start-Process -FilePath $ExePath
}
