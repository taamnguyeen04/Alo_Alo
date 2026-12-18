<#
.SYNOPSIS
  Starts the Alo Alo local Next.js server (if not already running) and launches the Tauri v2
  always-on-top desktop mini window (tray icon + Ctrl+Alt+Space global shortcut).

.PARAMETER Build
  Force a fresh release build of both the Next.js app and the Tauri v2 desktop executable.

.PARAMETER Port
  Local port for the Next.js server (default: 3000).
#>
param(
  [switch]$Build,
  [int]$Port = 3000
)

$ErrorActionPreference = 'Stop'

$ProjectRoot = Split-Path -Parent $PSScriptRoot
Set-Location $ProjectRoot

$BunBin = Join-Path $env:USERPROFILE '.bun\bin'
if ((Test-Path $BunBin) -and ($env:PATH -notlike "*$BunBin*")) {
  $env:PATH = "$BunBin;$env:PATH"
}
$CargoBin = Join-Path $env:USERPROFILE '.cargo\bin'
if ((Test-Path $CargoBin) -and ($env:PATH -notlike "*$CargoBin*")) {
  $env:PATH = "$CargoBin;$env:PATH"
}

if (-not (Get-Command bun -ErrorAction SilentlyContinue)) {
  Write-Host '[Alo Alo Desktop] Bun not found in PATH.' -ForegroundColor Red
  exit 1
}

# 1. Build Next.js bundle if needed
$BuildIdPath = Join-Path $ProjectRoot '.next\BUILD_ID'
if ($Build -or -not (Test-Path $BuildIdPath)) {
  Write-Host '[Alo Alo Desktop] Building Next.js production bundle...' -ForegroundColor Cyan
  & bun run build
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

# 2. Ensure Next.js server is listening on $Port
$ServerReady = $false
try {
  $resp = Invoke-WebRequest -Uri "http://localhost:$Port/api/ai/health" -UseBasicParsing -TimeoutSec 2
  if ($resp.StatusCode -eq 200) { $ServerReady = $true }
} catch {
  $ServerReady = $false
}

if (-not $ServerReady) {
  Write-Host "[Alo Alo Desktop] Starting local server in background on http://localhost:$Port ..." -ForegroundColor Green
  $env:PORT = "$Port"
  Start-Process -FilePath 'bun' -ArgumentList 'run', 'start' -WorkingDirectory $ProjectRoot -WindowStyle Hidden | Out-Null

  for ($i = 0; $i -lt 30; $i++) {
    try {
      $resp = Invoke-WebRequest -Uri "http://localhost:$Port/api/ai/health" -UseBasicParsing -TimeoutSec 2
      if ($resp.StatusCode -eq 200) {
        $ServerReady = $true
        break
      }
    } catch {
      Start-Sleep -Milliseconds 500
    }
  }
}

# 3. Build Tauri desktop binary if missing or -Build passed
$TauriDir = Join-Path $ProjectRoot 'desktop\src-tauri'
$ReleaseExe = Join-Path $TauriDir 'target\release\alo-alo-desktop.exe'
$DebugExe = Join-Path $TauriDir 'target\debug\alo-alo-desktop.exe'

if ($Build -or (-not (Test-Path $ReleaseExe) -and -not (Test-Path $DebugExe))) {
  if (-not (Get-Command cargo -ErrorAction SilentlyContinue)) {
    Write-Host '[Alo Alo Desktop] Rust/Cargo not found. Install from https://rustup.rs first.' -ForegroundColor Red
    exit 1
  }
  $RunningDesktop = Get-Process -Name 'alo-alo-desktop' -ErrorAction SilentlyContinue
  if ($RunningDesktop) {
    Write-Host '[Alo Alo Desktop] Stopping previous desktop instance before rebuild...' -ForegroundColor Yellow
    $RunningDesktop | Stop-Process -Force
    Start-Sleep -Milliseconds 400
  }
  Write-Host '[Alo Alo Desktop] Compiling Tauri v2 release binary...' -ForegroundColor Cyan
  Push-Location $TauriDir
  try {
    & cargo build --release
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
  } finally {
    Pop-Location
  }
}

$ExeToRun = if (Test-Path $ReleaseExe) { $ReleaseExe } else { $DebugExe }
Write-Host "[Alo Alo Desktop] Launching $ExeToRun (Global shortcut: Ctrl+Alt+Space)..." -ForegroundColor Green
Start-Process -FilePath $ExeToRun
