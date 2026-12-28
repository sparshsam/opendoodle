#!/usr/bin/env bash
# OpenDoodle full local CI pipeline: lint → typecheck → tests → build → bundle budget.
# Usage: scripts/ci.sh [--e2e] [--help]
set -euo pipefail
if [[ "${1:-}" == "-h" || "${1:-}" == "--help" ]]; then
  echo "Runs the complete verification pipeline. Pass --e2e to include Playwright (after build)."
  echo "Exit codes: 0 all green, non-zero on the first failing stage."
  exit 0
fi
cd "$(dirname "$0")/.."
scripts/lint.sh
scripts/test.sh
scripts/build.sh
node scripts/check-bundle.mjs
if [[ "${1:-}" == "--e2e" ]]; then
  npm run test:e2e
fi
