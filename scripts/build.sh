#!/usr/bin/env bash
# OpenDoodle production build.
# Usage: scripts/build.sh [--help]
set -euo pipefail
if [[ "${1:-}" == "-h" || "${1:-}" == "--help" ]]; then
  echo "Builds the OpenDoodle web app into dist/ (typecheck + Vite production build + service worker)."
  echo "Exit codes: 0 success, non-zero build failure."
  exit 0
fi
cd "$(dirname "$0")/.."
npm run build
