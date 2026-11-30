param(
    [switch]$ForceClose,
    [switch]$NoRelaunch,
    [string]$AsarPath = "$env:LOCALAPPDATA\Programs\Antigravity\resources\app.asar",
    [string]$ExePath = "$env:LOCALAPPDATA\Programs\Antigravity\Antigravity.exe"
)

$ErrorActionPreference = 'Stop'
$ModDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$PatcherPy = Join-Path $ModDir 'asar_patch.py'

$procs = Get-Process -Name 'Antigravity' -ErrorAction SilentlyContinue
$wasRunning = $false
if ($procs) {
    if (-not $ForceClose) {
        $ans = Read-Host "Antigravity is currently running. Close it and uninstall the mod? [Y/n]"
        if ($ans -match '^[nN]') {
            Write-Host "Cancelled." -ForegroundColor Yellow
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
    $wasRunning = $true
}

Write-Host "Uninstalling Antigravity Better Projects..." -ForegroundColor Cyan
& python $PatcherPy --action unpatch --asar $AsarPath
if ($LASTEXITCODE -ne 0) {
    throw "Unpatcher exited with code $LASTEXITCODE"
}

Write-Host "Done! Original app.asar restored." -ForegroundColor Green

if ((-not $NoRelaunch) -and $wasRunning -and (Test-Path $ExePath)) {
    Write-Host "Launching Antigravity..." -ForegroundColor Cyan
    Start-Process -FilePath $ExePath
}
