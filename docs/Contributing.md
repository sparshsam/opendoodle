# Contributing (Developer Guide)

The canonical contribution guide lives at the repository root in
[CONTRIBUTING.md](../CONTRIBUTING.md). It covers setup, testing, coding conventions, adding an
instrument, adding a coloring sheet, and branching/commit expectations.

Quick orientation for contributors:

1. Read [Architecture.md](Architecture.md), [Design.md](Design.md) and [Instruments.md](Instruments.md).
2. Run `npm run check` and `scripts/ci.sh --e2e` before opening a pull request.
3. Keep engine code in `src/engine/` pure (no DOM/React), copy in US English, and UI aligned with
   the Studio Desk design system (Cinnabar accent, pill buttons, no cards/gradients).
4. Never add telemetry, accounts, remote third-party requests or proprietary formats.
