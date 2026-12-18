#!/usr/bin/env bash
# Clone reference repositories into ./references (gitignored). Same list as setup-references.ps1.
# Usage: bash scripts/setup-references.sh [--update]
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
REFS="$ROOT/references"
mkdir -p "$REFS"
UPDATE="${1:-}"

repos=(
  "talk|https://github.com/dustland/talk.git"
  "liftoff|https://github.com/Tameyer41/liftoff.git"
  "ai_mock_interviews|https://github.com/adrianhajdin/ai_mock_interviews.git"
  "vad|https://github.com/ricky0123/vad.git"
  "elevenlabs-ui|https://github.com/elevenlabs/ui.git"
  "voice-ui-kit|https://github.com/pipecat-ai/voice-ui-kit.git"
  "agent-starter-react|https://github.com/livekit-examples/agent-starter-react.git"
  "openai-realtime-agents|https://github.com/openai/openai-realtime-agents.git"
  "examinai|https://github.com/lengvietcuong/examinai.git"
  "IELTS-Speaking-Simulator|https://github.com/hubeiqiao/IELTS-Speaking-Simulator.git"
)

for entry in "${repos[@]}"; do
  dir="${entry%%|*}"; url="${entry#*|}"; dest="$REFS/$dir"
  if [ -d "$dest" ]; then
    if [ "$UPDATE" = "--update" ]; then echo "[update] $dir"; git -C "$dest" pull --ff-only; else echo "[skip]   $dir"; fi
    continue
  fi
  echo "[clone]  $dir <- $url"
  git clone --depth 1 "$url" "$dest" || echo "WARN: failed to clone $url"
done
echo "Done."
