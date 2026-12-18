# Clone reference repositories into ./references (gitignored, read-only learning material).
# Usage (PowerShell, from repo root):
#   powershell -ExecutionPolicy Bypass -File scripts\setup-references.ps1
# Re-running is safe: existing folders are skipped. Use -Update to git pull existing ones.

param([switch]$Update)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$refs = Join-Path $root 'references'
New-Item -ItemType Directory -Force -Path $refs | Out-Null

$repos = @(
  @{ dir = 'talk';                     url = 'https://github.com/dustland/talk.git';                       note = 'MIT - IELTS 3-part flow, band scoring UI' },
  @{ dir = 'liftoff';                  url = 'https://github.com/Tameyer41/liftoff.git';                   note = 'MIT - mock interview flow' },
  @{ dir = 'ai_mock_interviews';       url = 'https://github.com/adrianhajdin/ai_mock_interviews.git';     note = 'Interview UI layout (reference only)' },
  @{ dir = 'vad';                      url = 'https://github.com/ricky0123/vad.git';                       note = 'Browser VAD examples' },
  @{ dir = 'elevenlabs-ui';            url = 'https://github.com/elevenlabs/ui.git';                       note = 'MIT - orb / waveform source' },
  @{ dir = 'voice-ui-kit';             url = 'https://github.com/pipecat-ai/voice-ui-kit.git';             note = 'BSD-2 - widget/console layout' },
  @{ dir = 'agent-starter-react';      url = 'https://github.com/livekit-examples/agent-starter-react.git'; note = 'Voice room layout reference' },
  @{ dir = 'openai-realtime-agents';   url = 'https://github.com/openai/openai-realtime-agents.git';       note = 'Future realtime reference' },
  @{ dir = 'examinai';                 url = 'https://github.com/lengvietcuong/examinai.git';              note = 'NO LICENSE - read only, do not copy code' },
  @{ dir = 'IELTS-Speaking-Simulator'; url = 'https://github.com/hubeiqiao/IELTS-Speaking-Simulator.git';  note = 'License unclear - read only' }
)

foreach ($r in $repos) {
  $dest = Join-Path $refs $r.dir
  if (Test-Path $dest) {
    if ($Update) {
      Write-Host "[update] $($r.dir)"
      git -C $dest pull --ff-only
    } else {
      Write-Host "[skip]   $($r.dir) (already exists)"
    }
    continue
  }
  Write-Host "[clone]  $($r.dir)  <- $($r.url)  ($($r.note))"
  git clone --depth 1 $r.url $dest
  if ($LASTEXITCODE -ne 0) { Write-Warning "Failed to clone $($r.url)" }
}

$index = Join-Path $refs 'INDEX.md'
$lines = @('# references/ (gitignored)', '', 'Read-only learning material. See ALO_ALO_PLAN.md, appendix D.', '')
foreach ($r in $repos) { $lines += "- $($r.dir): $($r.url) - $($r.note)" }
Set-Content -Path $index -Value $lines -Encoding UTF8
Write-Host "Done. See references\INDEX.md"
