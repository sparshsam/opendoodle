#!/usr/bin/env bash
# OpenDoodle test runner.
# Usage: scripts/test.sh [--e2e] [--help]
set -euo pipefail
if [[ "${1:-}" == "-h" || "${1:-}" == "--help" ]]; then
  echo "Runs the Vitest unit + component suite. Pass --e2e to also run the Playwright end-to-end suite"
  echo "(requires a prior production build and Playwright Chromium)."
  exit 0
fi
cd "$(dirname "$0")/.."
npm run test
if [[ "${1:-}" == "--e2e" ]]; then
  npm run test:e2e
fi
