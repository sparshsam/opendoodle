#!/usr/bin/env bash
# OpenDoodle linter + typecheck.
# Usage: scripts/lint.sh [--help]
set -euo pipefail
if [[ "${1:-}" == "-h" || "${1:-}" == "--help" ]]; then
  echo "Runs ESLint and the TypeScript compiler in check-only mode (no emit)."
  exit 0
fi
cd "$(dirname "$0")/.."
npm run lint
npm run typecheck
