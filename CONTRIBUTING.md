# Contributing to OpenDoodle

Thank you for helping make OpenDoodle better. OpenDoodle is free, open-source software under the
GNU General Public License v3.0 only (GPL-3.0-only) and follows the
[Kovina Code of Conduct](CODE_OF_CONDUCT.md).

## Ways to contribute

- Report bugs and suggest supplies or papers using the GitHub issue templates.
- Improve the stationery engine — new material behaviours, better texture, faster rendering.
- Add or refine a coloring sheet (original artwork only, in `src/engine/content/sheet-art.ts`).
- Improve accessibility, translations, documentation and tests.

## Getting set up

```bash
git clone https://github.com/sparshsam/opendoodle.git
cd opendoodle
npm install
npm run dev          # http://localhost:5173
npm run check        # lint + typecheck + unit/component tests + production build
npm run test:e2e     # Playwright (Chromium) against the production build
```

Requirements: Node.js 22 or newer (Node 26 LTS recommended), npm, and (for E2E) Playwright Chromium
(`npx playwright install chromium`).

## Guidelines

1. **Read the design and architecture docs first** — `docs/Architecture.md`, `docs/Design.md`,
   `docs/Instruments.md` and the Kovina standards under
   [kovina/standards](https://github.com/sparshsam/kovina/tree/main/standards).
2. **Keep the engine platform-independent.** Nothing under `src/engine/` may import React, touch
   the DOM or assume a browser. Display work lives in `src/ui/`.
3. **Zero new runtime dependencies without a strong reason.** React, React DOM and the
   self-hosted fonts are the only runtime dependencies. Tooling dependencies live in
   `devDependencies`.
4. **Tests are part of shipping.** Add unit tests for engine changes and component/E2E tests for
   user-facing flows. `npm run check` must pass before a pull request.
5. **Keep copy English (US), calm and plain** — the app uses "color/coloring", not "colour".
6. **Respect the design system** — Cinnabar `#CC4B2A` is the only accent, dark mode is the
   default, buttons are pills, no cards or gradients, no new visual patterns without discussion.
7. **No telemetry, accounts or third-party requests.** Ever.

## Branching & commits

- Branch names: `feat/short-description`, `fix/short-description`, `docs/…`, `chore/…`.
- Write clear, imperative commit messages (e.g. `feat(instruments): add oil paint pickup blending`).
- Open a pull request that fills in the template; describe *what* and *why* and attach
  screenshots for UI changes.

## Adding an instrument

See [docs/Instruments.md](docs/Instruments.md). Add a definition to
`src/engine/instruments/catalogue.ts` (or register one at runtime with
`registerInstrument`), reuse an existing family or add a new one, and add a behaviour test in
`tests/unit/instruments.test.ts` proving it is meaningfully distinct.

## Adding a coloring sheet

Add an original SVG string to `src/engine/content/sheet-art.ts` using the 1200×1500 line-art
style, make sure its regions are closed shapes for bucket fill, and add it to `COLORING_SHEETS`
with an existing palette id. Only submit artwork you created yourself.

## Code of conduct

Participation is governed by [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).
