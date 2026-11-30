param(
    [string]$AsarPath = "$env:LOCALAPPDATA\Programs\Antigravity\resources\app.asar",
    [string]$ExePath = "$env:LOCALAPPDATA\Programs\Antigravity\Antigravity.exe"
)

$ErrorActionPreference = 'Stop'
$ModDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$PatcherPy = Join-Path $ModDir 'asar_patch.py'

# If Antigravity is not running and was updated (app.asar overwritten), re-patch before launch
$running = Get-Process -Name 'Antigravity' -ErrorAction SilentlyContinue
if (-not $running -and (Test-Path $AsarPath)) {
    & python $PatcherPy --action status --asar $AsarPath | Out-Null
    if ($LASTEXITCODE -eq 2) {
        Write-Host "Antigravity update detected - reinstalling Antigravity Better Projects..." -ForegroundColor Cyan
        & python $PatcherPy --action patch --asar $AsarPath --mod-dir $ModDir
    }
}

Start-Process -FilePath $ExePath
