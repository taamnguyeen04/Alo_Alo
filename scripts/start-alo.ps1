<#
.SYNOPSIS
  Starts Alo Alo locally in production mode and opens Chill Room in the default browser.

.PARAMETER Rebuild
  Force a fresh `bun run build` before starting the server.

.PARAMETER Port
  Port to run the Next.js server on (default: 3000).
#>
param(
  [switch]$Rebuild,
  [int]$Port = 3000
)

$ErrorActionPreference = 'Stop'

# Resolve project root from script location
$ProjectRoot = Split-Path -Parent $PSScriptRoot
Set-Location $ProjectRoot

# Ensure Bun is on PATH
$BunBin = Join-Path $env:USERPROFILE '.bun\bin'
if ((Test-Path $BunBin) -and ($env:PATH -notlike "*$BunBin*")) {
  $env:PATH = "$BunBin;$env:PATH"
}

if (-not (Get-Command bun -ErrorAction SilentlyContinue)) {
  Write-Host '[Alo Alo] Bun was not found in PATH.' -ForegroundColor Red
  Write-Host 'Install Bun first: powershell -c "irm bun.sh/install.ps1 | iex"' -ForegroundColor Yellow
  exit 1
}

if (-not (Test-Path '.env.local')) {
  Write-Host '[Alo Alo] Missing .env.local — copy env.example.txt to .env.local and add OPENROUTER_API_KEY.' -ForegroundColor Yellow
}

$BuildIdPath = Join-Path $ProjectRoot '.next\BUILD_ID'
if ($Rebuild -or -not (Test-Path $BuildIdPath)) {
  Write-Host '[Alo Alo] Building production bundle...' -ForegroundColor Cyan
  & bun run build
  if ($LASTEXITCODE -ne 0) {
    Write-Host '[Alo Alo] Build failed.' -ForegroundColor Red
    exit $LASTEXITCODE
  }
}

$Url = "http://localhost:$Port/dashboard/chill"
Write-Host "[Alo Alo] Starting server on http://localhost:$Port ..." -ForegroundColor Green

# Open browser after server responds (background job)
Start-Job -ScriptBlock {
  param($TargetUrl, $ServerPort)
  for ($i = 0; $i -lt 30; $i++) {
    try {
      $resp = Invoke-WebRequest -Uri "http://localhost:$ServerPort/api/ai/health" -UseBasicParsing -TimeoutSec 2
      if ($resp.StatusCode -eq 200) {
        Start-Process $TargetUrl
        break
      }
    } catch {
      Start-Sleep -Milliseconds 500
    }
  }
} -ArgumentList $Url, $Port | Out-Null

$env:PORT = "$Port"
& bun run start
