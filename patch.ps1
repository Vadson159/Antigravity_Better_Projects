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
    if (Get-Process -Name 'Antigravity' -ErrorAction SilentlyContinue) {
        throw "Antigravity did not stop in time. Close it manually and run patch.ps1 again."
    }
    Start-Sleep -Milliseconds 500
    return $true
}

if (-not $AsarPath -or -not (Test-Path -LiteralPath $AsarPath -PathType Leaf)) {
    throw "app.asar not found: $AsarPath"
}

if ($PSBoundParameters.ContainsKey('AsarPath') -and -not $PSBoundParameters.ContainsKey('ExePath')) {
    $resolvedAsar = (Resolve-Path -LiteralPath $AsarPath).Path
    $asarDir = Split-Path -Parent $resolvedAsar
    $parentDir = if ($asarDir) { Split-Path -Parent $asarDir } else { '' }
    $derivedExe = if ($parentDir) { Join-Path $parentDir 'Antigravity.exe' } else { '' }
    $ExePath = if ($derivedExe -and (Test-Path -LiteralPath $derivedExe -PathType Leaf)) { $derivedExe } else { '' }
}

$wasRunning = Stop-AntigravityIfRunning

Write-Host "Installing Antigravity Better Projects..." -ForegroundColor Cyan
& python $PatcherPy --action patch --asar $AsarPath --mod-dir $ModDir
if ($LASTEXITCODE -ne 0) {
    throw "Patcher exited with code $LASTEXITCODE"
}

Write-Host "Done! Antigravity Better Projects has been installed." -ForegroundColor Green

if ((-not $NoRelaunch) -and $ExePath -and (Test-Path -LiteralPath $ExePath -PathType Leaf)) {
    Write-Host "Launching Antigravity..." -ForegroundColor Cyan
    Start-Process -FilePath $ExePath
}
