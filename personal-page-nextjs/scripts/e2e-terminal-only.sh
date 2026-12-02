#!/usr/bin/env bash
# Runs the Lanternfall e2e spec against the terminal-only (NEXT_PUBLIC_FSN=0) build.
#
#   scripts/e2e-terminal-only.sh [copy-dir] [port]
#
# Builds the terminal-only site into out/, copies it to copy-dir, rebuilds the normal site so out/
# is left as other runs expect, then serves the copy on `port` and runs tests/e2e/adventure.spec.ts and manual.spec.ts
# against it through PW_BASE_URL (which makes playwright.config skip its own webServer).
# Needs LD_LIBRARY_PATH to include the Playwright system libs on machines that lack them.
set -euo pipefail
cd "$(dirname "$0")/.."

COPY_DIR="${1:-${TMPDIR:-/tmp}/out-terminal}"
PORT="${2:-3101}"

NEXT_PUBLIC_FSN=0 npm run build
rm -rf "$COPY_DIR"
cp -r out "$COPY_DIR"
rm -rf .next/types
npm run build

# setsid gives the server its own process group, so the trap stops npx and the serve child it spawns.
setsid npx --yes serve "$COPY_DIR" -l "$PORT" >/dev/null 2>&1 &
SERVER_PID=$!
trap 'kill -- "-$SERVER_PID" 2>/dev/null || true' EXIT
until curl -sf "http://localhost:$PORT" >/dev/null; do sleep 0.5; done

PW_TERMINAL_ONLY=1 PW_BASE_URL="http://localhost:$PORT" \
  npx playwright test tests/e2e/adventure.spec.ts tests/e2e/manual.spec.ts --reporter=line
