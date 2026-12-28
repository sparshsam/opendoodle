# Project Standards

This project follows the Kovina ecosystem standards at:
https://github.com/sparshsam/kovina/tree/main/standards

Required reading before every session:
- KOVINA_MANIFESTO.md
- BRAND_GUIDELINES.md
- DESIGN_PLAYBOOK.md
- PRODUCT_ARCHITECTURE_PLAYBOOK.md

OpenDoodle 0.1.0 — lifecycle stage: **Stable (0.1.0, publicly usable)**. Archetype A: Web-First
Application. License: AGPL-3.0-or-later. Live: https://doodle.kovina.org (Vercel static).

## What this is

A local-first digital stationery studio PWA: 22 instruments in 6 material families, 12 procedural
papers, 9 palettes, layers, selections/transform, fill/shapes/smudge/rulers/symmetry, sketchbooks,
autosave + recovery, `.doodle` open format, coloring sheets and starter pages. No accounts, no
telemetry, no backend, no runtime dependencies besides React/ReactDOM and self-hosted fonts.

## Commands

```bash
npm run dev            # Vite dev server (localhost:5173)
npm run build          # tsc --noEmit && vite build → dist/ (+ generated dist/sw.js)
npm run preview        # serve dist/ on localhost:4173 with production CSP headers
npm run lint           # ESLint (flat config, typescript-eslint + react-hooks)
npm run typecheck      # tsc --noEmit
npm run test           # Vitest unit (tests/unit) + component (tests/component) — 152 tests
npm run test:e2e       # Playwright Chromium (tests/e2e) against preview — 22 tests
npm run check          # lint + typecheck + test + build
scripts/ci.sh [--e2e]  # full local pipeline + bundle budget gate
npm run icons          # scripts/generate-icons.js → canonical icon + all platform icons
npm run starters       # scripts/generate-starters.mjs → 3 starter .doodle files
node scripts/capture-assets.mjs  # screenshots/hero/social card (needs preview on :4173)
```

Node 22+ required (Node 26 LTS used locally). No environment variables are needed.

## Architecture map

- `src/engine/` — **platform-independent, no React, no DOM, no runtime deps**
  - `core/` colour (RGB/HSV/OKLab/RYB pigment mixing), geometry, deterministic RNG/noise, emitter, ids
  - `surface/` 256×256 tiles (`Tile`, `TileLayer`), straight-alpha blend modes (`pixels.ts`)
  - `instruments/` catalogue (`catalogue.ts` — 22 definitions), stroke pipeline (`stroke.ts`),
    material families (`dry.ts`, `ink.ts`, `marker.ts`, `wet.ts`, `spray.ts`, `eraser.ts`), registry
    with runtime extension (`index.ts`: `registerInstrument`, `createStrokeSession`)
  - `tools/` flood fill, shapes, smudge, selection/transform, guides (ruler/stencil snapping), eyedropper
  - `document/` `DoodleDocument`, `Layer`, `HistoryManager` (bounded undo), `DocumentController`
    (transactions with tile patches + structural undo)
  - `format/` pure-TS PNG (`png.ts`), ZIP (`zip.ts`), `.doodle` v1 (`doodle.ts`), archive (`archive.ts`)
  - `storage/` `StorageDriver`, `IndexedDbDriver`, `MemoryDriver`, `ArtworkRepository`, `AutosaveScheduler`
  - `content/` papers (procedural textures), palettes, presets, coloring-sheet SVG art
  - `platform/ports.ts` — native adapter contract (see `docs/Platforms.md`)
- `src/ui/` — React web adapter (the only place that touches DOM/Canvas)
  - `app/` router (History API, no router dep), theme (external `/theme-boot.js` avoids inline script under CSP),
    services context, PWA controller (SW registration, update notice, install prompt)
  - `editor/` `EditorController` (state machine + pointer pipeline + selection/clipboard + autosave wiring),
    `CanvasRenderer` (paper + tiles + overlays), `CanvasStage`, viewport math, browser image codec, imports
  - `components/` TopBar, ToolsRail, ToolOptionsBar, InstrumentDock, ZoomControls, PencilCase,
    InstrumentPanel, ColorPanel, SizePanel, PaperPanel, SymmetryPanel, LayersPanel, MorePanel,
    HelpDialog, Sheet, Dialog, Header/Footer, Glyph icon set
  - `pages/` Desk (library), Editor, ColoringSheets, About, Privacy, Terms, NotFound
  - `styles/` `tokens.css` (design tokens), `base.css`, `app.css` (all components + responsive)
- `src/sw/service-worker.js` — template with `/*__VERSION__*/` and `/*__PRECACHE_MANIFEST__*/`
  injected at build by the Vite plugin in `vite.config.ts`.
- `tests/` unit + component (Vitest) and e2e (Playwright). `tests/helpers.ts` has engine stroke helpers.
- `scripts/` icon generator, starter generator (loaded through Vite SSR), bundle budget checker,
  asset capture, shell scripts.
- `platforms/` lightweight native wrapper scaffolding (docs only) — see `docs/Platforms.md`.
- `public/` manifest, robots, sitemap, theme-boot.js, icons, starters, social-preview.png.
- `vercel.json` — SPA rewrites + CSP/security headers + cache headers.

## Gotchas (read before editing)

- **CSP is strict (`script-src 'self'`, no inline scripts).** Theme boot lives in
  `public/theme-boot.js`, not inline in `index.html`. Don't add inline scripts; JSON-LD is fine.
  Preview mirrors production headers via `vite.config.ts` `preview.headers` (kept in sync with
  `vercel.json`).
- **Service worker is generated**, never committed to `dist/`; the Vite plugin writes `dist/sw.js`
  after the build and excludes `/starters/` from precache (runtime-cached on demand). Bump cache
  key by changing any built file — version hash is content-derived.
- **`/draw/:id` reloads depend on the browser image codec.** `browserImageCodec.decode` must read
  `bitmap.width/height` *before* `bitmap.close()`. (Fixed after an E2E catch — don't reintroduce.)
- **Engine has no canvas dependency.** Never import DOM APIs into `src/engine/`; PNG/ZIP use
  `CompressionStream` (available in browsers + Node 18+), tested in `tests/unit/format.test.ts`.
- **`TileLayer` tiles are always 256×256** (even when the doc is smaller). Test helpers write
  directly to tile data with stride `TILE_SIZE` (256), not the doc width.
- **Selection floating model**: lifting a selection opens a `DocumentController` transaction that
  stays open until Place/Escape; autosave is blocked while `floating` is set (`AutosaveScheduler
  isBlocked`) — do not commit/lose that transaction without stamping.
- **Dialog/Sheet `onClose`** must be read through the `onCloseRef` inside effects (deps are
  `[open]`), otherwise focus is stolen on every keystroke.
- **React 19 + ESLint react-hooks v7**: `set-state-in-effect` is disabled in `eslint.config.js`
  (async loading & draft syncing are intentional); `react-hooks/refs` is enforced (no ref writes
  during render).
- **Copy is US English** — "color/coloring", not "colour" (the instrument remains "Colored Pencil").
- **Bundle budget gate** (`scripts/check-bundle.mjs`): Desk route JS must stay ≤150 KB gzip; Editor
  route ≤250 KB. Keep heavy engine code out of the initial route via lazy imports; any new runtime
  dependency needs strong justification.
- **Test helpers**: jsdom has no canvas — component tests stub `getContext` to null; E2E runs
  against real Chromium (`npx playwright install chromium`).
- **Asset regeneration**: after changing the icon script or engine visuals, rerun `npm run icons`,
  `npm run starters`, and `node scripts/capture-assets.mjs` (preview must be running).
- **Git / deploy**: repo is `sparshsam/opendoodle`; pushing `main` triggers Vercel production deploy.
  DNS for `doodle.kovina.org` is a Vercel CNAME in Cloudflare zone kovina.org. See
  `docs/Deployment.md`.
